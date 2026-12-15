const crypto = require('crypto');
const { prisma } = require('./prisma');

const ROLE_PREFIXES = {
  PARENT: 'PA',
  DRIVER: 'DR',
  ADMIN: 'AD',
};

/**
 * Generates a collision-resistant custom ID (e.g. PA001 or PA1000) for a valid role.
 * Supports arbitrary Prisma client/transaction handle and handles >999 IDs cleanly.
 * @param {'PARENT' | 'DRIVER' | 'ADMIN'} role
 * @param {object} [db=prisma]
 * @returns {Promise<string>}
 */
async function generateCustomId(role, db = prisma) {
  const normalizedRole = String(role || '').toUpperCase().trim();
  const prefix = ROLE_PREFIXES[normalizedRole];
  if (!prefix) {
    throw new Error(`Invalid role "${role}" for custom ID generation.`);
  }

  let users = [];
  if (typeof db.user?.findMany === 'function') {
    users = await db.user.findMany({
      where: { role: normalizedRole },
      select: { id: true },
    });
  } else if (typeof db.user?.findFirst === 'function') {
    const lastUser = await db.user.findFirst({
      where: { role: normalizedRole },
      orderBy: { id: 'desc' },
    });
    if (lastUser) users = [lastUser];
  }

  let maxNum = 0;
  for (const u of users) {
    if (!u?.id || !u.id.startsWith(prefix)) continue;
    const suffix = u.id.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const parsed = parseInt(suffix, 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }

  if (maxNum === 0 && users.length > 0) {
    return `${prefix}${crypto.randomInt(100, 999)}`;
  }

  const nextNumber = maxNum + 1;
  const nextNumberStr = nextNumber < 1000 ? nextNumber.toString().padStart(3, '0') : nextNumber.toString();
  return `${prefix}${nextNumberStr}`;
}

module.exports = { generateCustomId, ROLE_PREFIXES };
