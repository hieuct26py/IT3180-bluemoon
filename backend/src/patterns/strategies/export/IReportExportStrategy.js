/**
 * Interface (Abstract Base Class) cho Strategy Pattern xuất báo cáo (Excel, CSV...).
 */
class IReportExportStrategy {
  getFormat() {
    throw new Error('IReportExportStrategy.getFormat() must be implemented by subclass');
  }

  getContentType() {
    throw new Error('IReportExportStrategy.getContentType() must be implemented by subclass');
  }

  getFileExtension() {
    throw new Error('IReportExportStrategy.getFileExtension() must be implemented by subclass');
  }

  async export(_reportSpec) {
    throw new Error('IReportExportStrategy.export() must be implemented by subclass');
  }
}

module.exports = { IReportExportStrategy };
