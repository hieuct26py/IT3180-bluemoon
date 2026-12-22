const ExcelJS = require('exceljs');
const {
  IReportExportStrategy,
  ExcelExportStrategy,
  sanitizeExcelSheetName,
  CsvExportStrategy,
  ReportExporter,
  createDefaultReportExporter,
} = require('../../../src/patterns/strategies/export');

describe('IReportExportStrategy & ReportExporter (Strategy Pattern)', () => {
  const sampleSpec = {
    title: 'BÁO CÁO MẪU',
    subtitle: 'Kỳ 2026-12',
    sheets: [
      {
        name: 'Bao Cao',
        columns: [
          { key: 'stt', header: 'STT', width: 6 },
          { key: 'name', header: 'Hộ gia đình', width: 24 },
          { key: 'amount', header: 'Số tiền', width: 16, isCurrency: true },
        ],
        rows: [
          { stt: 1, name: '601 - Nguyễn "An"', amount: 500000 },
          { stt: 2, name: '602 - Trần Thị Bình', amount: 750000 },
        ],
        summaryRow: { stt: '', name: 'TỔNG CỘNG', amount: 1250000 },
      },
    ],
  };

  test('IReportExportStrategy base class throws on unimplemented methods', async () => {
    const base = new IReportExportStrategy();
    expect(() => base.getFormat()).toThrow();
    expect(() => base.getContentType()).toThrow();
    expect(() => base.getFileExtension()).toThrow();
    await expect(base.export(sampleSpec)).rejects.toThrow();
  });

  test('ExcelExportStrategy generates a readable .xlsx workbook with title, header, rows and total row', async () => {
    const strategy = new ExcelExportStrategy();
    const buffer = await strategy.export(sampleSpec);

    expect(strategy.getFormat()).toBe('xlsx');
    expect(Buffer.isBuffer(buffer)).toBe(true);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.getWorksheet('Bao Cao');
    expect(sheet).toBeDefined();
    expect(sheet.getRow(1).getCell(1).value).toBe('BÁO CÁO MẪU');
    expect(sheet.getRow(4).getCell(2).value).toBe('Hộ gia đình');
    expect(sheet.getRow(5).getCell(3).value).toBe(500000);
    expect(sheet.getRow(7).getCell(2).value).toBe('TỔNG CỘNG');
    expect(sheet.getRow(7).getCell(3).value).toBe(1250000);
  });

  test('CsvExportStrategy produces UTF-8 BOM CSV with escaped quotes and summary row', async () => {
    const strategy = new CsvExportStrategy();
    const buffer = await strategy.export(sampleSpec);
    const text = buffer.toString('utf8');

    expect(strategy.getFormat()).toBe('csv');
    expect(text.startsWith('\uFEFF')).toBe(true);
    expect(text).toContain('"STT","Hộ gia đình","Số tiền"');
    expect(text).toContain('"1","601 - Nguyễn ""An""","500000"');
    expect(text).toContain('"","TỔNG CỘNG","1250000"');
  });

  test('ReportExporter resolves strategy case-insensitively and rejects unsupported formats', async () => {
    const exporter = createDefaultReportExporter();
    const csvRes = await exporter.export('CSV', sampleSpec);
    expect(csvRes.format).toBe('csv');
    expect(csvRes.extension).toBe('csv');
    expect(csvRes.contentType).toBe('text/csv; charset=utf-8');

    await expect(exporter.export('pdf', sampleSpec)).rejects.toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });

    expect(() => new ReportExporter([{}])).toThrow(TypeError);
  });

  test('ExcelExportStrategy sanitizes forbidden sheet name characters like slash and colon', async () => {
    expect(sanitizeExcelSheetName('Ky 12/2026')).toBe('Ky 12-2026');
    expect(sanitizeExcelSheetName(" 'Bao:Cao*2026?[test]\\/ ")).toBe('Bao-Cao-2026-test');

    const strategy = new ExcelExportStrategy();
    const buffer = await strategy.export({
      ...sampleSpec,
      sheets: [{ ...sampleSpec.sheets[0], name: 'Ky 12/2026' }],
    });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    expect(workbook.getWorksheet('Ky 12-2026')).toBeDefined();
  });
});
