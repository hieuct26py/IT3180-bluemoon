const ExcelJS = require('exceljs');
const { AppError } = require('../middlewares/errorHandler');
const { DomainEventBus } = require('../events/DomainEventBus');
const { DOMAIN_EVENTS } = require('../events/eventTypes');
const {
  PrismaBillingPeriodRepository,
} = require('../repositories/prisma/PrismaBillingPeriodRepository');
const { PrismaFeeRepository } = require('../repositories/prisma/PrismaFeeRepository');
const {
  PrismaUtilityBillRepository,
} = require('../repositories/prisma/PrismaUtilityBillRepository');
const {
  UtilityImportFeeStrategy,
  UTILITY_TYPES,
  UTILITY_FEE_CODES,
} = require('../patterns/strategies/fee/UtilityImportFeeStrategy');

const TEMPLATE_HEADERS = ['apartmentCode', 'utilityType', 'oldIndex', 'newIndex', 'amount'];

const HEADER_ALIASES = Object.freeze({
  apartmentcode: 'apartmentCode',
  macanho: 'apartmentCode',
  apartment_code: 'apartmentCode',
  utilitytype: 'utilityType',
  loaidichvu: 'utilityType',
  utility_type: 'utilityType',
  oldindex: 'oldIndex',
  chisocu: 'oldIndex',
  old_index: 'oldIndex',
  newindex: 'newIndex',
  chisomoi: 'newIndex',
  new_index: 'newIndex',
  amount: 'amount',
  sotien: 'amount',
  thanhtien: 'amount',
});

function normalizeHeaderKey(header) {
  const cleaned = String(header || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  return HEADER_ALIASES[cleaned] || cleaned;
}

function parseOptionalNumber(raw) {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : Number.NaN;
}

function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function parseCsvRows(csvText) {
  const normalized = String(csvText || '').replace(/^\uFEFF/, '');
  const lines = normalized
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    throw new AppError(400, 'EMPTY_IMPORT_FILE', 'File CSV không có dữ liệu.');
  }

  const headers = splitCsvLine(lines[0]).map(normalizeHeaderKey);
  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const row = { rowNumber: i + 1 };
    if (cells.length !== headers.length) {
      row._columnCountError = `Sai số cột ở dòng ${i + 1}: có ${cells.length} cột, yêu cầu ${headers.length} cột.`;
    }
    headers.forEach((key, idx) => {
      if (key) {
        row[key] = cells[idx] !== undefined ? cells[idx].trim() : '';
      }
    });
    rows.push(row);
  }

  return rows;
}

async function parseExcelBufferRows(buffer) {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new AppError(400, 'INVALID_EXCEL_FILE', 'File Excel (.xlsx) không hợp lệ hoặc bị hỏng.');
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet || worksheet.rowCount === 0) {
    throw new AppError(400, 'EMPTY_IMPORT_FILE', 'File Excel không có dữ liệu.');
  }

  const headerRow = worksheet.getRow(1);
  const headers = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = normalizeHeaderKey(cell.text ?? cell.value);
  });

  const rows = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const item = { rowNumber };
    let hasValue = false;

    for (let col = 1; col < headers.length; col += 1) {
      const key = headers[col];
      if (!key) continue;
      const cell = row.getCell(col);
      const rawValue =
        cell.value && typeof cell.value === 'object' && 'result' in cell.value
          ? cell.value.result
          : (cell.value ?? '');
      if (String(rawValue).trim() !== '') {
        hasValue = true;
      }
      item[key] = rawValue;
    }

    if (hasValue) {
      rows.push(item);
    }
  });

  return rows;
}

/**
 * Nghiệp vụ Import bảng kê thu hộ Điện - Nước - Internet (v2.0 - FR-23):
 * Tải file mẫu (.xlsx/.csv), Preview kiểm tra lỗi từng dòng, và Commit trong transaction.
 */
class UtilityService {
  constructor({
    billingPeriodRepository = new PrismaBillingPeriodRepository(),
    feeRepository = new PrismaFeeRepository(),
    utilityBillRepository = new PrismaUtilityBillRepository(),
    utilityStrategy = new UtilityImportFeeStrategy(),
    eventBus = DomainEventBus.getInstance(),
  } = {}) {
    this.billingPeriodRepository = billingPeriodRepository;
    this.feeRepository = feeRepository;
    this.utilityBillRepository = utilityBillRepository;
    this.utilityStrategy = utilityStrategy;
    this.eventBus = eventBus;
  }

  async generateTemplate(format = 'xlsx') {
    const normalizedFormat = String(format || 'xlsx').toLowerCase();
    const sampleRows = [
      ['601', 'ELECTRICITY', 1200, 1350, 385000],
      ['601', 'WATER', 45, 58, 130000],
      ['K101', 'INTERNET', '', '', 220000],
    ];

    if (normalizedFormat === 'csv') {
      const lines = [TEMPLATE_HEADERS.join(','), ...sampleRows.map((row) => row.join(','))];
      return {
        format: 'csv',
        fileName: 'bluemoon-utility-template.csv',
        contentType: 'text/csv; charset=utf-8',
        buffer: Buffer.from(`\uFEFF${lines.join('\r\n')}`, 'utf8'),
      };
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('UtilityImport');
    sheet.addRow(TEMPLATE_HEADERS);
    sheet.getRow(1).font = { bold: true };
    sampleRows.forEach((row) => sheet.addRow(row));
    sheet.columns = [
      { key: 'apartmentCode', width: 18 },
      { key: 'utilityType', width: 18 },
      { key: 'oldIndex', width: 14 },
      { key: 'newIndex', width: 14 },
      { key: 'amount', width: 16 },
    ];

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return {
      format: 'xlsx',
      fileName: 'bluemoon-utility-template.xlsx',
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(arrayBuffer),
    };
  }

  async _extractRowsFromInput({ rows, csvContent, fileBase64, fileName, uploadedFile }) {
    if (Array.isArray(rows)) {
      return rows.map((row, idx) => ({
        rowNumber: row?.rowNumber ?? idx + 2,
        ...row,
      }));
    }

    if (typeof csvContent === 'string' && csvContent.trim()) {
      return parseCsvRows(csvContent);
    }

    const fileBuffer =
      uploadedFile?.buffer || (fileBase64 ? Buffer.from(String(fileBase64), 'base64') : null);
    const effectiveName = String(uploadedFile?.fileName || fileName || '').toLowerCase();
    const effectiveContentType = String(uploadedFile?.contentType || '').toLowerCase();

    if (!fileBuffer || fileBuffer.length === 0) {
      throw new AppError(
        400,
        'MISSING_IMPORT_DATA',
        'Vui lòng tải lên file Excel/CSV hoặc truyền danh sách rows để xem trước.'
      );
    }

    if (effectiveName.endsWith('.csv') || effectiveContentType.includes('csv')) {
      return parseCsvRows(fileBuffer.toString('utf8'));
    }

    return parseExcelBufferRows(fileBuffer);
  }

  async _validateRows(billingPeriodId, rawRows) {
    if (!rawRows || rawRows.length === 0) {
      throw new AppError(400, 'EMPTY_IMPORT_FILE', 'Không tìm thấy dòng dữ liệu nào để kiểm tra.');
    }

    const apartmentCodes = Array.from(
      new Set(
        rawRows
          .map((row) =>
            String(row?.apartmentCode ?? '')
              .trim()
              .toUpperCase()
          )
          .filter(Boolean)
      )
    );

    const [apartments, existingKeys] = await Promise.all([
      this.utilityBillRepository.findApartmentsByCodes(apartmentCodes),
      this.utilityBillRepository.findExistingKeysByPeriod(billingPeriodId),
    ]);

    const apartmentByCode = new Map(apartments.map((apt) => [apt.code.toUpperCase(), apt]));
    const existingKeySet = new Set(existingKeys);
    const seenInFile = new Set();

    const validRows = [];
    const errors = [];
    const allRows = [];

    for (let idx = 0; idx < rawRows.length; idx += 1) {
      const raw = rawRows[idx] || {};
      const rowNumber = Number(raw.rowNumber) || idx + 2;
      const apartmentCode = String(raw.apartmentCode ?? '')
        .trim()
        .toUpperCase();
      const utilityType = String(raw.utilityType ?? '')
        .trim()
        .toUpperCase();
      const oldIndex = parseOptionalNumber(raw.oldIndex);
      const newIndex = parseOptionalNumber(raw.newIndex);
      const rawAmount = parseOptionalNumber(raw.amount);

      const rowErrors = [];

      if (raw._columnCountError) {
        rowErrors.push(raw._columnCountError);
      }

      if (!apartmentCode) {
        rowErrors.push('Thiếu mã căn hộ (apartmentCode).');
      }
      const apartment = apartmentCode ? apartmentByCode.get(apartmentCode) : null;
      if (apartmentCode && !apartment) {
        rowErrors.push(`Không tìm thấy căn hộ '${apartmentCode}'.`);
      }

      if (!UTILITY_TYPES.includes(utilityType)) {
        rowErrors.push(
          `Loại dịch vụ '${utilityType || '(trống)'}' không hợp lệ (ELECTRICITY | WATER | INTERNET).`
        );
      }

      if (Number.isNaN(oldIndex)) {
        rowErrors.push('Chỉ số cũ (oldIndex) phải là số.');
      }
      if (Number.isNaN(newIndex)) {
        rowErrors.push('Chỉ số mới (newIndex) phải là số.');
      }
      if (rawAmount === null || Number.isNaN(rawAmount)) {
        rowErrors.push('Số tiền thu hộ (amount) phải là số >= 0.');
      }

      let normalizedAmount = rawAmount;
      if (
        !Number.isNaN(oldIndex) &&
        !Number.isNaN(newIndex) &&
        rawAmount !== null &&
        !Number.isNaN(rawAmount) &&
        UTILITY_TYPES.includes(utilityType)
      ) {
        try {
          normalizedAmount = this.utilityStrategy.calculate({
            utilityType,
            oldIndex,
            newIndex,
            amount: rawAmount,
          });
        } catch (strategyErr) {
          rowErrors.push(strategyErr.message);
        }
      }

      let duplicate = false;
      if (apartment && UTILITY_TYPES.includes(utilityType)) {
        const key = `${apartment.id}:${utilityType}`;
        if (seenInFile.has(key)) {
          duplicate = true;
          rowErrors.push(`Trùng bản ghi (${apartmentCode}, ${utilityType}) trong cùng file.`);
        } else {
          seenInFile.add(key);
        }

        if (existingKeySet.has(key)) {
          duplicate = true;
          rowErrors.push(`Bảng kê (${apartmentCode}, ${utilityType}) đã tồn tại trong kỳ thu này.`);
        }
      }

      const activeHousehold = apartment?.households?.[0] ?? null;
      const evaluatedRow = {
        rowNumber,
        apartmentCode,
        apartmentId: apartment?.id ?? null,
        household: activeHousehold
          ? { id: activeHousehold.id, householdCode: activeHousehold.householdCode }
          : null,
        utilityType,
        oldIndex: Number.isNaN(oldIndex) ? null : oldIndex,
        newIndex: Number.isNaN(newIndex) ? null : newIndex,
        amount:
          normalizedAmount !== null && !Number.isNaN(normalizedAmount) ? normalizedAmount : null,
        duplicate,
        isValid: rowErrors.length === 0,
        errors: rowErrors,
      };

      allRows.push(evaluatedRow);
      if (evaluatedRow.isValid) {
        validRows.push(evaluatedRow);
      } else {
        errors.push({
          rowNumber,
          apartmentCode,
          utilityType,
          messages: rowErrors,
        });
      }
    }

    return {
      totalRows: allRows.length,
      validCount: validRows.length,
      errorCount: errors.length,
      validRows,
      errors,
      rows: allRows,
    };
  }

  async previewImport(input = {}) {
    const { billingPeriodId } = input;
    const billingPeriod = await this.billingPeriodRepository.findById(billingPeriodId);
    if (!billingPeriod) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    const rawRows = await this._extractRowsFromInput(input);
    const validation = await this._validateRows(billingPeriodId, rawRows);

    return {
      billingPeriod,
      ...validation,
    };
  }

  async commitImport({ billingPeriodId, rows, skipDuplicates = false }, actorUserId = null) {
    const billingPeriod = await this.billingPeriodRepository.findById(billingPeriodId);
    if (!billingPeriod) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    if (billingPeriod.status === 'CLOSED') {
      throw new AppError(
        409,
        'BILLING_PERIOD_CLOSED',
        'Kỳ thu đã chốt sổ, không thể phát hành khoản thu hộ.'
      );
    }

    const validation = await this._validateRows(billingPeriodId, rows);
    const nonDuplicateErrors = validation.rows.filter(
      (row) => !row.isValid && !(skipDuplicates && row.duplicate)
    );

    if (nonDuplicateErrors.length > 0) {
      const hasDuplicateConflict = nonDuplicateErrors.some((row) => row.duplicate);
      throw new AppError(
        hasDuplicateConflict ? 409 : 400,
        hasDuplicateConflict ? 'DUPLICATE_UTILITY_BILL' : 'UTILITY_VALIDATION_FAILED',
        'Dữ liệu bảng kê thu hộ còn dòng lỗi hoặc bị trùng, vui lòng kiểm tra lại trước khi phát hành.',
        {
          errors: nonDuplicateErrors.map((row) => ({
            rowNumber: row.rowNumber,
            apartmentCode: row.apartmentCode,
            utilityType: row.utilityType,
            messages: row.errors,
          })),
        }
      );
    }

    const recordsToCommit = validation.validRows;
    if (recordsToCommit.length === 0) {
      throw new AppError(
        409,
        'NO_NEW_UTILITY_BILLS',
        'Không có bản ghi thu hộ mới nào để phát hành (toàn bộ đã tồn tại).'
      );
    }

    const utilityFeeTypes = await this.feeRepository.findActiveByCategory('UTILITY');
    const feeTypesByCode = {};
    for (const ft of utilityFeeTypes) {
      feeTypesByCode[ft.code] = ft;
    }

    const missingCodes = Array.from(
      new Set(
        recordsToCommit
          .map((row) => UTILITY_FEE_CODES[row.utilityType])
          .filter((code) => code && !feeTypesByCode[code])
      )
    );
    if (missingCodes.length > 0) {
      throw new AppError(
        400,
        'MISSING_UTILITY_FEE_TYPES',
        `Thiếu cấu hình khoản thu hộ đang hoạt động: ${missingCodes.join(', ')}.`
      );
    }

    const { utilityBills, invoices } =
      await this.utilityBillRepository.commitUtilityBillsTransaction(
        billingPeriod,
        recordsToCommit,
        feeTypesByCode
      );

    const totalUtilityAmount = utilityBills.reduce((sum, bill) => sum + bill.amount, 0);

    await this.eventBus.publish(
      DOMAIN_EVENTS.BILLING_PERIOD_PUBLISHED,
      'BillingPeriod',
      {
        action: 'UTILITY_BILLS_COMMITTED',
        code: billingPeriod.code,
        committedCount: utilityBills.length,
        affectedInvoices: invoices.length,
        totalUtilityAmount,
        skippedDuplicates: validation.rows.filter((row) => row.duplicate).length,
      },
      { entityId: billingPeriod.id, actorUserId }
    );

    return {
      billingPeriod,
      committedCount: utilityBills.length,
      skippedDuplicates: validation.rows.filter((row) => row.duplicate).length,
      affectedInvoices: invoices.length,
      totalUtilityAmount,
      utilityBills,
      invoices,
    };
  }
}

module.exports = {
  UtilityService,
  TEMPLATE_HEADERS,
  parseCsvRows,
  parseExcelBufferRows,
};
