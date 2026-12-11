import dotenv from 'dotenv'

dotenv.config()

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 10
}

/**
 * Validate required runtime environment variables and log non-fatal warnings in development.
 */
export const validateEnv = () => {
  const missing = []
  if (!config.databaseUrl) missing.push('DATABASE_URL')
  if (!config.jwtSecret) missing.push('JWT_SECRET')

  if (missing.length > 0) {
    const message = `Missing required environment variables: ${missing.join(', ')}`
    if (config.nodeEnv === 'production') {
      throw new Error(message)
    }
    if (config.nodeEnv !== 'test') {
      console.warn(`[Config Warning] ${message}`)
    }
  }
}
