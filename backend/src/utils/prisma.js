const { PrismaClient } = require('@prisma/client');

const globalForPrisma = globalThis;

/**
 * Shared PrismaClient singleton to avoid connection-pool exhaustion across modules.
 */
const prisma =
  globalForPrisma.__lunchmatePrisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__lunchmatePrisma = prisma;
}

/**
 * Maps Prisma connectivity/initialization failures into a clean 503 status check.
 */
function isDatabaseUnavailableError(err) {
  const code = err?.code || '';
  const name = err?.name || '';
  const msg = String(err?.message || '');
  return (
    name === 'PrismaClientInitializationError' ||
    code === 'P1001' ||
    code === 'P1002' ||
    code === 'P1003' ||
    code === 'P1017' ||
    /can't reach database server|connection refused|ECONNREFUSED|ETIMEDOUT/i.test(msg)
  );
}

module.exports = { prisma, isDatabaseUnavailableError };
