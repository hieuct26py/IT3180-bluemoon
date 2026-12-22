const { IReportExportStrategy } = require('./IReportExportStrategy');
const { ExcelExportStrategy, sanitizeExcelSheetName } = require('./ExcelExportStrategy');
const { CsvExportStrategy } = require('./CsvExportStrategy');
const { ReportExporter } = require('./ReportExporter');

function createDefaultReportExporter() {
  return new ReportExporter([new ExcelExportStrategy(), new CsvExportStrategy()]);
}

module.exports = {
  IReportExportStrategy,
  ExcelExportStrategy,
  sanitizeExcelSheetName,
  CsvExportStrategy,
  ReportExporter,
  createDefaultReportExporter,
};
