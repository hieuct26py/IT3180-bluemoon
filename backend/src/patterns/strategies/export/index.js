const { IReportExportStrategy } = require('./IReportExportStrategy');
const { ExcelExportStrategy } = require('./ExcelExportStrategy');
const { CsvExportStrategy } = require('./CsvExportStrategy');
const { ReportExporter } = require('./ReportExporter');

function createDefaultReportExporter() {
  return new ReportExporter([new ExcelExportStrategy(), new CsvExportStrategy()]);
}

module.exports = {
  IReportExportStrategy,
  ExcelExportStrategy,
  CsvExportStrategy,
  ReportExporter,
  createDefaultReportExporter,
};
