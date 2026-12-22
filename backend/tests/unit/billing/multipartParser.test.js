const { EventEmitter } = require('events');
const {
  parseMultipartBuffer,
  createMultipartUploadMiddleware,
} = require('../../../src/lib/multipartParser');
const { AppError } = require('../../../src/middlewares/errorHandler');

describe('multipartParser', () => {
  test('throws 400 INVALID_MULTIPART when Content-Type lacks boundary', () => {
    expect(() => parseMultipartBuffer(Buffer.from(''), 'multipart/form-data')).toThrow(AppError);
  });

  test('skips non-multipart requests cleanly', () => {
    const middleware = createMultipartUploadMiddleware();
    const next = jest.fn();
    middleware({ headers: { 'content-type': 'application/json' } }, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test('parses quoted boundary and multiple text fields alongside file upload', () => {
    const boundary = 'BlueMoonQuotedBoundary';
    const raw = [
      `--${boundary}`,
      'Content-Disposition: form-data; name="billingPeriodId"',
      '',
      '11111111-1111-4111-8111-111111111111',
      `--${boundary}`,
      'Content-Disposition: form-data; name="note"',
      '',
      'Tháng 12',
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="dien_nuoc.csv"',
      'Content-Type: text/csv; charset=utf-8',
      '',
      'apartmentCode,utilityType,oldIndex,newIndex,amount\n601,WATER,10,20,120000',
      `--${boundary}--`,
      '',
    ].join('\r\n');

    const parsed = parseMultipartBuffer(
      Buffer.from(raw, 'utf8'),
      `multipart/form-data; boundary="${boundary}"`
    );

    expect(parsed.fields).toEqual({
      billingPeriodId: '11111111-1111-4111-8111-111111111111',
      note: 'Tháng 12',
    });
    expect(parsed.uploadedFile.fileName).toBe('dien_nuoc.csv');
    expect(parsed.uploadedFile.contentType).toBe('text/csv');
  });

  test('middleware rejects oversized uploads with 413 FILE_TOO_LARGE', (done) => {
    const middleware = createMultipartUploadMiddleware(16);
    const req = new EventEmitter();
    req.headers = { 'content-type': 'multipart/form-data; boundary=abc' };

    middleware(req, {}, (err) => {
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(413);
      expect(err.code).toBe('FILE_TOO_LARGE');
      done();
    });

    req.emit('data', Buffer.alloc(32, 'x'));
  });
});
