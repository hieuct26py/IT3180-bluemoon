const { loadTestEnv } = require('./loadEnv');

// Chạy trong từng file test (setupFiles) để mọi worker dùng đúng CSDL test.
loadTestEnv();
