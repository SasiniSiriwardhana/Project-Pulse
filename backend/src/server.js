import app from './app.js'
import { config, validateEnv } from './config/env.js'
import { connectDatabase, disconnectDatabase } from './config/db.js'

validateEnv()
connectDatabase()

const server = app.listen(config.port, () => {
  console.log(`[ProjectPulse API] Server listening on port ${config.port} in ${config.nodeEnv} mode`)
})

const shutdown = async () => {
  await disconnectDatabase()
  server.close(() => {
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

export default server
