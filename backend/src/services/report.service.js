const { AppError } = require('../middlewares/errorHandler');
const { createDefaultReportExporter } = require('../patterns/strategies/export');
const { PrismaReportRepository } = require('../repositories/prisma/PrismaReportRepository');

const UTILITY_TYPE_LABELS = Object.freeze({
  ELECTRICITY: 'Tiền điện',
  WATER: 'Tiền nước',
  INTERNET: 'Internet',
});

const UTILITY_STATUS_LABELS = Object.freeze({
  IMPORTED: 'Đã import',
  BILLED: 'Đã lên hóa đơn',
  PAID: 'Đã thu hộ',
});

/**
 * Chuẩn hóa thành phần tên file tải xuống an toàn (loại ký tự /, \, :, khoảng trắng...).
 */
function sanitizeFilenameSegment(value) {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'report';
}

/**
 * Tạo tiêu đề cột khoản thu tách bạch theo khóa duy nhất, gắn mã khoản thu nếu bị trùng tên.
 */
function buildDisambiguatedFeeColumns(entries, width = 18) {
  const nameCounts = new Map();
  for (const entry of entries) {
    const name = String(entry.name || '').trim();
    nameCounts.set(name, (nameCounts.get(name) || 0) + 1);
  }

  const seenDuplicateIndex = new Map();
  return entries.map((entry) => {
    const name = String(entry.name || '').trim();
    let header = name;
    if ((nameCounts.get(name) || 0) > 1) {
      if (entry.code) {
        header = `${name} (${entry.code})`;
      } else {
        const nextIdx = (seenDuplicateIndex.get(name) || 0) + 1;
        seenDuplicateIndex.set(name, nextIdx);
        header = `${name} (${nextIdx})`;
      }
    }
    return {
      key: entry.key,
      header,
      width,
      isCurrency: true,
    };
  });
}

/**
 * Nghiệp vụ kết xuất báo cáo tài chính (FR-20) áp dụng Strategy Pattern (`IReportExportStrategy`).
 */
class ReportService {
  constructor({
    reportRepository = new PrismaReportRepository(),
    reportExporter = createDefaultReportExporter(),
  } = {}) {
    this.reportRepository = reportRepository;
    this.reportExporter = reportExporter;
  }

  async exportMonthlyReport({ billingPeriodId, format = 'xlsx' }) {
    const data = await this.reportRepository.findMonthlyReportData(billingPeriodId);
    if (!data) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    const { billingPeriod, invoices = [] } = data;

    // Dùng feeTypeId làm khóa duy nhất để không gộp hai khoản khác mã nhưng trùng tên
    const feeEntryById = new Map();
    for (const invoice of invoices) {
      for (const item of invoice.items || []) {
        const itemKey = item.feeTypeId || `name:${item.feeName}`;
        if (!feeEntryById.has(itemKey)) {
          feeEntryById.set(itemKey, {
            key: `fee_${feeEntryById.size}`,
            name: item.feeName,
            code: item.feeType?.code || null,
          });
        }
      }
    }

    const feeColumns = buildDisambiguatedFeeColumns(Array.from(feeEntryById.values()), 18);

    const columns = [
      { key: 'stt', header: 'STT', width: 6 },
      { key: 'apartmentCode', header: 'Căn hộ', width: 12 },
      { key: 'householdCode', header: 'Mã hộ', width: 14 },
      { key: 'headFullName', header: 'Chủ hộ', width: 24 },
      ...feeColumns,
      { key: 'totalAmount', header: 'Tổng phải thu', width: 16, isCurrency: true },
      { key: 'paidAmount', header: 'Đã thu', width: 16, isCurrency: true },
      { key: 'remainingAmount', header: 'Còn nợ', width: 16, isCurrency: true },
      { key: 'status', header: 'Trạng thái', width: 14 },
    ];

    const summaryTotals = {
      totalAmount: 0,
      paidAmount: 0,
      remainingAmount: 0,
    };
    for (const col of feeColumns) {
      summaryTotals[col.key] = 0;
    }

    const rows = invoices.map((invoice, index) => {
      const feeAmounts = {};
      for (const col of feeColumns) {
        feeAmounts[col.key] = 0;
      }
      for (const item of invoice.items || []) {
        const itemKey = item.feeTypeId || `name:${item.feeName}`;
        const feeEntry = feeEntryById.get(itemKey);
        if (feeEntry) {
          const amt = Number(item.amount || 0);
          feeAmounts[feeEntry.key] += amt;
          summaryTotals[feeEntry.key] += amt;
        }
      }

      const totalAmount = Number(invoice.totalAmount || 0);
      const paidAmount = Number(invoice.paidAmount || 0);
      const remainingAmount = Math.max(0, totalAmount - paidAmount);

      summaryTotals.totalAmount += totalAmount;
      summaryTotals.paidAmount += paidAmount;
      summaryTotals.remainingAmount += remainingAmount;

      return {
        stt: index + 1,
        apartmentCode: invoice.household?.apartment?.code ?? '',
        householdCode: invoice.household?.householdCode ?? '',
        headFullName: invoice.household?.headResident?.fullName ?? '',
        ...feeAmounts,
        totalAmount,
        paidAmount,
        remainingAmount,
        status: invoice.status,
      };
    });

    const summaryRow = {
      stt: '',
      apartmentCode: 'TỔNG CỘNG',
      householdCode: '',
      headFullName: `${rows.length} hộ`,
      ...summaryTotals,
      status: '',
    };

    const safePeriodCode = sanitizeFilenameSegment(billingPeriod.code);
    const reportSpec = {
      title: `BÁO CÁO THU PHÍ CHUNG CƯ BLUEMOON — ${billingPeriod.name || billingPeriod.code}`,
      subtitle: `Mã kỳ thu: ${billingPeriod.code} | Ngày xuất: ${new Date().toISOString().slice(0, 10)}`,
      sheets: [
        {
          name: `Ky ${billingPeriod.code}`,
          columns,
          rows,
          summaryRow,
        },
      ],
    };

    const exported = await this.reportExporter.export(format, reportSpec);
    return {
      buffer: exported.buffer,
      contentType: exported.contentType,
      filename: `bluemoon-${safePeriodCode}.${exported.extension}`,
    };
  }

  /**
   * Xuất Sổ danh sách các hộ góp quỹ tự nguyện bám sát biểu mẫu Hình 1-1:
   * STT | Căn hộ/Chủ hộ | Mã hộ | <từng quỹ đóng góp> | Tổng cộng | Ký nhận
   */
  async exportVoluntaryReport({ feeTypeId, from, to, format = 'xlsx' } = {}) {
    const { feeTypes = [], payments = [] } = await this.reportRepository.findVoluntaryReportData({
      feeTypeId,
      from,
      to,
    });

    const fundKeyById = new Map();
    const fundEntries = feeTypes.map((ft, idx) => {
      const key = `fund_${idx}`;
      fundKeyById.set(ft.id, key);
      return {
        key,
        name: ft.name,
        code: ft.code || null,
      };
    });
    const fundColumns = buildDisambiguatedFeeColumns(fundEntries, 20);

    // Gom theo từng hộ đã có ít nhất 1 giao dịch COMPLETED
    const householdMap = new Map();
    for (const payment of payments) {
      const key = fundKeyById.get(payment.feeTypeId);
      if (!key) {
        continue;
      }

      const hId = payment.householdId;
      if (!householdMap.has(hId)) {
        const aptCode = payment.household?.apartment?.code ?? '';
        const headName = payment.household?.headResident?.fullName ?? '';
        const entry = {
          apartmentCode: aptCode,
          householdCode: payment.household?.householdCode ?? '',
          apartmentAndHead: headName ? `${aptCode} - ${headName}` : aptCode,
          totalAmount: 0,
          signature: '',
        };
        for (const col of fundColumns) {
          entry[col.key] = 0;
        }
        householdMap.set(hId, entry);
      }

      const amount = Number(payment.amount || 0);
      const entry = householdMap.get(hId);
      entry[key] += amount;
      entry.totalAmount += amount;
    }

    const sortedEntries = Array.from(householdMap.values()).sort((a, b) =>
      String(a.apartmentCode || a.householdCode).localeCompare(
        String(b.apartmentCode || b.householdCode)
      )
    );

    const summaryTotals = { totalAmount: 0 };
    for (const col of fundColumns) {
      summaryTotals[col.key] = 0;
    }

    const rows = sortedEntries.map((entry, idx) => {
      for (const col of fundColumns) {
        summaryTotals[col.key] += entry[col.key];
      }
      summaryTotals.totalAmount += entry.totalAmount;

      return {
        stt: idx + 1,
        apartmentAndHead: entry.apartmentAndHead,
        householdCode: entry.householdCode,
        ...Object.fromEntries(fundColumns.map((col) => [col.key, entry[col.key]])),
        totalAmount: entry.totalAmount,
        signature: '',
      };
    });

    const columns = [
      { key: 'stt', header: 'STT', width: 6 },
      { key: 'apartmentAndHead', header: 'Căn hộ / Chủ hộ', width: 28 },
      { key: 'householdCode', header: 'Mã hộ', width: 14 },
      ...fundColumns,
      { key: 'totalAmount', header: 'Tổng cộng', width: 16, isCurrency: true },
      { key: 'signature', header: 'Ký nhận', width: 18 },
    ];

    const summaryRow = {
      stt: '',
      apartmentAndHead: 'TỔNG CỘNG',
      householdCode: `${rows.length} hộ`,
      ...summaryTotals,
      signature: '',
    };

    const reportSpec = {
      title: 'DANH SÁCH CÁC HỘ GÓP QUỸ TỰ NGUYỆN — CHUNG CƯ BLUEMOON',
      subtitle: `Ngày xuất: ${new Date().toISOString().slice(0, 10)} | Chỉ thống kê phiếu thu đã hoàn thành (COMPLETED)`,
      sheets: [
        {
          name: 'So Quy Tu Nguyen',
          columns,
          rows,
          summaryRow,
        },
      ],
    };

    const exported = await this.reportExporter.export(format, reportSpec);
    return {
      buffer: exported.buffer,
      contentType: exported.contentType,
      filename: `bluemoon-voluntary-fund.${exported.extension}`,
    };
  }

  /**
   * Xuất bảng kê đối soát thu hộ Điện - Nước - Internet (v2.0 - FR-24).
   */
  async exportUtilityReport({ billingPeriodId, utilityType, status, format = 'xlsx' } = {}) {
    const data = await this.reportRepository.findUtilityReportData({
      billingPeriodId,
      utilityType,
      status,
    });

    if (billingPeriodId && !data) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    const { billingPeriod = null, utilityBills = [] } = data || {};

    let totalAmount = 0;
    const rows = utilityBills.map((bill, idx) => {
      const amount = Number(bill.amount || 0);
      totalAmount += amount;

      const hasBothIndexes =
        bill.oldIndex !== null &&
        bill.oldIndex !== undefined &&
        bill.newIndex !== null &&
        bill.newIndex !== undefined;
      const consumption = hasBothIndexes
        ? Number((Number(bill.newIndex) - Number(bill.oldIndex)).toFixed(2))
        : '';

      return {
        stt: idx + 1,
        periodCode: bill.billingPeriod?.code ?? billingPeriod?.code ?? '',
        apartmentCode: bill.apartment?.code ?? '',
        floor: bill.apartment?.floor ?? '',
        utilityTypeLabel: UTILITY_TYPE_LABELS[bill.utilityType] || bill.utilityType || '',
        oldIndex: bill.oldIndex ?? '',
        newIndex: bill.newIndex ?? '',
        consumption,
        amount,
        statusLabel: UTILITY_STATUS_LABELS[bill.status] || bill.status || '',
      };
    });

    const columns = [
      { key: 'stt', header: 'STT', width: 6 },
      { key: 'periodCode', header: 'Kỳ thu', width: 12 },
      { key: 'apartmentCode', header: 'Căn hộ', width: 12 },
      { key: 'floor', header: 'Tầng', width: 8 },
      { key: 'utilityTypeLabel', header: 'Loại dịch vụ', width: 16 },
      { key: 'oldIndex', header: 'Chỉ số cũ', width: 12 },
      { key: 'newIndex', header: 'Chỉ số mới', width: 12 },
      { key: 'consumption', header: 'Tiêu thụ', width: 12 },
      { key: 'amount', header: 'Số tiền (VND)', width: 16, isCurrency: true },
      { key: 'statusLabel', header: 'Trạng thái', width: 18 },
    ];

    const summaryRow = {
      stt: '',
      periodCode: 'TỔNG CỘNG',
      apartmentCode: `${rows.length} dòng`,
      floor: '',
      utilityTypeLabel: '',
      oldIndex: '',
      newIndex: '',
      consumption: '',
      amount: totalAmount,
      statusLabel: '',
    };

    const periodTitle = billingPeriod ? billingPeriod.name || billingPeriod.code : 'Tất cả kỳ thu';
    const sheetName = billingPeriod ? `Thu ho ${billingPeriod.code}` : 'Doi soat thu ho';
    const fileSuffix = billingPeriod ? sanitizeFilenameSegment(billingPeriod.code) : 'all';

    const reportSpec = {
      title: `BẢNG KÊ ĐỐI SOÁT THU HỘ ĐIỆN - NƯỚC - INTERNET — ${periodTitle}`,
      subtitle: `Ngày xuất: ${new Date().toISOString().slice(0, 10)} | Số liệu tách bạch với doanh thu vận hành BQT`,
      sheets: [
        {
          name: sheetName,
          columns,
          rows,
          summaryRow,
        },
      ],
    };

    const exported = await this.reportExporter.export(format, reportSpec);
    return {
      buffer: exported.buffer,
      contentType: exported.contentType,
      filename: `bluemoon-utilities-${fileSuffix}.${exported.extension}`,
    };
  }
}

module.exports = { ReportService, sanitizeFilenameSegment, buildDisambiguatedFeeColumns };
