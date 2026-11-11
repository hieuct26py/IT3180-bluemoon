require('dotenv/config');
const { createApp } = require('./app');
const { PrismaService } = require('./lib/prisma');

const PORT = Number(process.env.PORT) || 4000;
const app = createApp();

const server = app.listen(PORT, () => {
  console.log(`BlueMoon Backend API listening on http://localhost:${PORT}`);
});

async function shutdown() {
  server.close(async () => {
    await PrismaService.disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
