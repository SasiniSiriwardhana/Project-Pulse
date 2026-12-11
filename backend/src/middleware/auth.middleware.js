import jwt from 'jsonwebtoken'
import prisma from '../config/db.js'
import { config } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

/**
 * Authenticate incoming requests via Bearer JWT and attach verified user record to req.user.
 */
export const verifyToken = async (req, _res, next) => {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Access denied. No authentication token provided.'))
  }

  if (!config.jwtSecret) {
    return next(new ApiError(500, 'Authentication service is not configured (missing JWT_SECRET).'))
  }

  const token = authHeader.split(' ')[1]?.trim()
  if (!token) {
    return next(new ApiError(401, 'Access denied. Invalid authorization header format.'))
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret)
    const userId = decoded.sub || decoded.id

    if (!userId) {
      return next(new ApiError(401, 'Invalid authentication token payload.'))
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
        updatedAt: true
      }
    })

    if (!user) {
      return next(new ApiError(401, 'Authentication failed. User account no longer exists.'))
    }

    // Never trust client-supplied user IDs or roles; attach DB-verified identity
    req.user = user
    return next()
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error)
    }
    return next(new ApiError(401, 'Invalid or expired authentication token.'))
  }
}

export default verifyToken
