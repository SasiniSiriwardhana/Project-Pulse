import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { config } from '../config/env.js'

/**
 * Map Prisma, Zod, JWT, and custom ApiError instances into standardized HTTP responses.
 */
export const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500
  let message = err.message || 'Internal Server Error'
  let errors = Array.isArray(err.errors) ? err.errors : []

  if (err instanceof ZodError) {
    statusCode = 400
    message = 'Validation failed'
    errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message
    }))
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      statusCode = 409
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field'
      message = `A record with this ${target} already exists.`
    } else if (err.code === 'P2025') {
      statusCode = 404
      message = 'Requested resource was not found.'
    } else if (err.code === 'P2003') {
      statusCode = 400
      message = 'Invalid relational reference provided.'
    } else {
      statusCode = 400
      message = 'Database request error.'
    }
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400
    message = 'Invalid database query parameters.'
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401
    message = 'Invalid or expired authentication token.'
  } else if (statusCode === 500 && config.nodeEnv === 'production') {
    message = 'Internal Server Error'
  }

  if (config.nodeEnv !== 'test') {
    console.error(`[Error] ${req.method} ${req.originalUrl} (${statusCode}):`, err.message)
  }

  return res.status(statusCode).json({
    success: false,
    message,
    errors
  })
}

export const notFoundHandler = (req, res) => {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    errors: []
  })
}
