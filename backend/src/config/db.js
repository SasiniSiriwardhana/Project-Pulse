import { PrismaClient } from '@prisma/client'
import { config } from './env.js'

const prisma = new PrismaClient({
  log: config.nodeEnv === 'development' ? ['warn', 'error'] : ['error']
})

/**
 * Verify PostgreSQL connectivity through Prisma ORM.
 */
export const connectDatabase = async () => {
  if (!config.databaseUrl) {
    console.warn('[Database] DATABASE_URL is not configured. Skipping initial DB connection check.')
    return false
  }

  try {
    await prisma.$connect()
    console.log('[Database] Connected to PostgreSQL via Prisma ORM')
    return true
  } catch (error) {
    console.error('[Database] PostgreSQL connection failed:', error.message)
    return false
  }
}

/**
 * Gracefully close the Prisma database connection pool.
 */
export const disconnectDatabase = async () => {
  await prisma.$disconnect()
}

export default prisma
