const express = require('express');
const { prisma } = require('../lib/prisma');
const { sendSuccess, sendError } = require('../lib/response');

const router = express.Router();

/**
 * Kiểm tra trạng thái sẵn sàng của backend và kết nối PostgreSQL (Render/Supabase health probe).
 */
async function checkHealth(_req, res) {
  const timestamp = new Date().toISOString();
  const uptimeSeconds = Math.floor(process.uptime());

  try {
    await prisma.$queryRaw`SELECT 1`;
    return sendSuccess(res, {
      status: 'ok',
      service: 'bluemoon-backend',
      database: 'up',
      uptimeSeconds,
      timestamp,
    });
  } catch {
    return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Kết nối cơ sở dữ liệu chưa sẵn sàng', {
      status: 'degraded',
      service: 'bluemoon-backend',
      database: 'down',
      uptimeSeconds,
      timestamp,
    });
  }
}

router.get('/', checkHealth);

module.exports = router;
module.exports.checkHealth = checkHealth;
