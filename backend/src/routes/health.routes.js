const express = require('express');
const { sendSuccess } = require('../lib/response');

const router = express.Router();

router.get('/', (_req, res) => {
  return sendSuccess(res, {
    status: 'ok',
    service: 'bluemoon-backend',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
