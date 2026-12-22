const { IReportExportStrategy } = require('./IReportExportStrategy');

function escapeCsvCell(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

/**
 * Concrete Strategy xuất báo cáo định dạng CSV (UTF-8 BOM để Excel tiếng Việt không lỗi dấu).
 */
class CsvExportStrategy extends IReportExportStrategy {
  getFormat() {
    return 'csv';
  }

  getContentType() {
    return 'text/csv; charset=utf-8';
  }

  getFileExtension() {
    return 'csv';
  }

  async export(reportSpec) {
    const primarySheet = reportSpec?.sheets?.[0] || { columns: [], rows: [] };
    const columns = primarySheet.columns || [];

    const lines = [columns.map((col) => col.header)];

    for (const rowData of primarySheet.rows || []) {
      lines.push(columns.map((col) => rowData[col.key] ?? ''));
    }

    if (primarySheet.summaryRow) {
      lines.push(columns.map((col) => primarySheet.summaryRow[col.key] ?? ''));
    }

    const csvString = `\uFEFF${lines.map((line) => line.map(escapeCsvCell).join(',')).join('\r\n')}`;
    return Buffer.from(csvString, 'utf8');
  }
}

module.exports = { CsvExportStrategy, escapeCsvCell };
