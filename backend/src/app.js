import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { config } from './config/env.js'
import apiRoutes from './routes/index.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'

const app = express()

// Security & Global Middleware
app.use(helmet())
app.use(cors({
  origin: config.clientUrl,
  credentials: true
}))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

// Mount Centralized API Routes
app.use('/api', apiRoutes)

// 404 Route Catch-all
app.use(notFoundHandler)

// Centralized Error Handling Middleware
app.use(errorHandler)

export default app
