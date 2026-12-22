const { AppError } = require('../middlewares/errorHandler');

const DEFAULT_MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * Parser multipart/form-data gọn nhẹ không phụ thuộc thư viện ngoài (tránh sửa package-lock.json).
 * Đọc các trường text vào req.body và file đầu tiên vào req.uploadedFile ({ fieldName, fileName, contentType, buffer }).
 */
function parseMultipartBuffer(rawBuffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!match) {
    throw new AppError(400, 'INVALID_MULTIPART', 'Thiếu boundary trong Content-Type multipart.');
  }

  const boundary = match[1] || match[2].trim();
  const delimiter = Buffer.from(`--${boundary}`);
  const headerSeparator = Buffer.from('\r\n\r\n');
  const fields = {};
  let uploadedFile = null;

  let cursor = rawBuffer.indexOf(delimiter);
  while (cursor !== -1) {
    cursor += delimiter.length;

    // End boundary "--boundary--"
    if (rawBuffer[cursor] === 0x2d && rawBuffer[cursor + 1] === 0x2d) {
      break;
    }

    // Skip CRLF after boundary
    if (rawBuffer[cursor] === 0x0d && rawBuffer[cursor + 1] === 0x0a) {
      cursor += 2;
    }

    const nextBoundary = rawBuffer.indexOf(delimiter, cursor);
    if (nextBoundary === -1) {
      break;
    }

    const part = rawBuffer.subarray(cursor, nextBoundary);
    const sepIndex = part.indexOf(headerSeparator);
    if (sepIndex !== -1) {
      const headerText = part.subarray(0, sepIndex).toString('utf8');
      let bodyBuffer = part.subarray(sepIndex + headerSeparator.length);

      // Trim trailing CRLF before the next boundary
      if (
        bodyBuffer.length >= 2 &&
        bodyBuffer[bodyBuffer.length - 2] === 0x0d &&
        bodyBuffer[bodyBuffer.length - 1] === 0x0a
      ) {
        bodyBuffer = bodyBuffer.subarray(0, bodyBuffer.length - 2);
      }

      const dispMatch = /content-disposition:[^\r\n]*name="([^"]+)"/i.exec(headerText);
      const fileMatch = /filename="([^"]*)"/i.exec(headerText);
      const typeMatch = /content-type:\s*([^\r\n;]+)/i.exec(headerText);

      if (dispMatch) {
        const fieldName = dispMatch[1];
        if (fileMatch && fileMatch[1]) {
          uploadedFile = {
            fieldName,
            fileName: fileMatch[1],
            contentType: typeMatch ? typeMatch[1].trim().toLowerCase() : 'application/octet-stream',
            buffer: Buffer.from(bodyBuffer),
          };
        } else {
          fields[fieldName] = bodyBuffer.toString('utf8');
        }
      }
    }

    cursor = nextBoundary;
  }

  return { fields, uploadedFile };
}

function createMultipartUploadMiddleware(maxBytes = DEFAULT_MAX_UPLOAD_BYTES) {
  return (req, _res, next) => {
    const contentType = req.headers?.['content-type'] || '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
      return next();
    }

    const chunks = [];
    let totalSize = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      totalSize += chunk.length;
      if (totalSize > maxBytes) {
        aborted = true;
        return next(
          new AppError(413, 'FILE_TOO_LARGE', 'Kích thước file tải lên vượt quá giới hạn 5MB.')
        );
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      try {
        const rawBuffer = Buffer.concat(chunks);
        const { fields, uploadedFile } = parseMultipartBuffer(rawBuffer, contentType);
        req.body = { ...(req.body && typeof req.body === 'object' ? req.body : {}), ...fields };
        req.uploadedFile = uploadedFile;
        return next();
      } catch (err) {
        return next(err);
      }
    });

    req.on('error', (err) => {
      if (!aborted) {
        aborted = true;
        next(err);
      }
    });
  };
}

module.exports = {
  DEFAULT_MAX_UPLOAD_BYTES,
  parseMultipartBuffer,
  createMultipartUploadMiddleware,
};
