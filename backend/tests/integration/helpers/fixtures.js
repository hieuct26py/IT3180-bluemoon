const bcrypt = require('bcryptjs');
const { prisma } = require('./db');

/** Mật khẩu chung của các tài khoản trong prisma/seed.js. */
const SEED_PASSWORD = 'BlueMoon@2026';

/** Tài khoản seed theo vai trò. */
const SEED_USERNAMES = Object.freeze({
  ADMIN: 'admin',
  ACCOUNTANT: 'accountant',
  STAFF: 'staff',
});

const ROLES = Object.freeze(['ADMIN', 'ACCOUNTANT', 'STAFF']);

/** UUID hợp lệ nhưng không tồn tại trong CSDL, dùng cho ca 404. */
const MISSING_ID = '00000000-0000-4000-8000-000000000000';

async function findUser(username) {
  return prisma.user.findUniqueOrThrow({ where: { username } });
}

async function seedUsersByRole() {
  const entries = await Promise.all(
    ROLES.map(async (role) => [role, await findUser(SEED_USERNAMES[role])])
  );
  return Object.fromEntries(entries);
}

/**
 * Tạo nhanh tài khoản phụ trực tiếp trong CSDL (bỏ qua API) để chuẩn bị dữ liệu.
 */
async function createUser({
  username,
  role = 'STAFF',
  status = 'ACTIVE',
  password = SEED_PASSWORD,
  email = null,
} = {}) {
  return prisma.user.create({
    data: {
      username,
      passwordHash: await bcrypt.hash(password, 4),
      fullName: `Tài khoản thử ${username}`,
      email,
      role,
      status,
    },
  });
}

async function findAuditLogs(where) {
  return prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' } });
}

module.exports = {
  SEED_PASSWORD,
  SEED_USERNAMES,
  ROLES,
  MISSING_ID,
  findUser,
  seedUsersByRole,
  createUser,
  findAuditLogs,
};
