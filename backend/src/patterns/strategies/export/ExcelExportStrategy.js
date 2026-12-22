const ExcelJS = require('exceljs');
const { IReportExportStrategy } = require('./IReportExportStrategy');

const HEADER_FILL = Object.freeze({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE2E8F0' },
});

/**
 * Chuẩn hóa tên sheet Excel: loại ký tự cấm (* ? : \ / [ ]), dấu nháy đơn ở đầu/cuối và giới hạn 31 ký tự.
 */
function sanitizeExcelSheetName(rawName) {
  const cleaned = String(rawName || 'Report')
    .replace(/[*?:\\/[\]]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/-+/g, '-')
    .replace(/^['\s-]+|['\s-]+$/g, '')
    .slice(0, 31)
    .replace(/^['\s-]+|['\s-]+$/g, '');
  return cleaned || 'Report';
}

/**
 * Concrete Strategy xuất báo cáo định dạng Excel (.xlsx) sử dụng ExcelJS.
 */
class ExcelExportStrategy extends IReportExportStrategy {
  getFormat() {
    return 'xlsx';
  }

  getContentType() {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }

  getFileExtension() {
    return 'xlsx';
  }

  async export(reportSpec) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'BlueMoon Apartment Management';
    workbook.created = new Date();

    const sheets = reportSpec?.sheets || [];
    for (const sheetSpec of sheets) {
      const sheetName = sanitizeExcelSheetName(sheetSpec.name);
      const worksheet = workbook.addWorksheet(sheetName);
      const columns = sheetSpec.columns || [];

      if (columns.length > 0) {
        worksheet.columns = columns.map((col) => ({
          key: col.key,
          width: col.width || 16,
        }));
      }

      if (sheetSpec.title || reportSpec.title) {
        const titleRow = worksheet.addRow([sheetSpec.title || reportSpec.title]);
        titleRow.font = { bold: true, size: 13 };
      }
      if (sheetSpec.subtitle || reportSpec.subtitle) {
        const subtitleRow = worksheet.addRow([sheetSpec.subtitle || reportSpec.subtitle]);
        subtitleRow.font = { italic: true, size: 10 };
      }
      if (sheetSpec.title || reportSpec.title || sheetSpec.subtitle || reportSpec.subtitle) {
        worksheet.addRow([]);
      }

      const headerValues = columns.map((col) => col.header);
      const headerRow = worksheet.addRow(headerValues);
      headerRow.font = { bold: true };
      headerRow.eachCell((cell) => {
        cell.fill = HEADER_FILL;
      });

      for (const rowData of sheetSpec.rows || []) {
        const addedRow = worksheet.addRow(columns.map((col) => rowData[col.key] ?? ''));
        columns.forEach((col, index) => {
          if (col.isCurrency) {
            addedRow.getCell(index + 1).numFmt = '#,##0';
          }
        });
      }

      if (sheetSpec.summaryRow) {
        const totalRow = worksheet.addRow(
          columns.map((col) => sheetSpec.summaryRow[col.key] ?? '')
        );
        totalRow.font = { bold: true };
        columns.forEach((col, index) => {
          if (col.isCurrency) {
            totalRow.getCell(index + 1).numFmt = '#,##0';
          }
        });
      }
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}

module.exports = { ExcelExportStrategy, sanitizeExcelSheetName };
