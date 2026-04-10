const { PrismaClient } = require('../generated/prisma');

// Create a singleton instance of PrismaClient
// SQL `prisma:query` spam (e.g. Session store) — enable only with PRISMA_LOG_QUERIES=1
const prismaLog =
  process.env.PRISMA_LOG_QUERIES === '1' ? ['query', 'error', 'warn'] : ['error'];

const prisma = new PrismaClient({
  log: prismaLog,
});

module.exports = prisma;
