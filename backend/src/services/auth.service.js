import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import prisma from '../config/db.js'
import { config } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatar: true,
  createdAt: true,
  updatedAt: true
}

/**
 * Register a new user account with bcrypt hashing and safe default role.
 */
export const registerUser = async ({ name, email, password, role }) => {
  if (role && role.toUpperCase() === 'ADMIN') {
    throw new ApiError(403, 'Public registration cannot assign ADMIN role')
  }

  const existingUser = await prisma.user.findUnique({
    where: { email }
  })

  if (existingUser) {
    throw new ApiError(409, 'Email is already registered')
  }

  const hashedPassword = await bcrypt.hash(password, config.bcryptSaltRounds)

  // Always enforce TEAM_MEMBER as the safe default role for public registration
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: 'TEAM_MEMBER'
    },
    select: SAFE_USER_SELECT
  })

  return user
}

/**
 * Authenticate a user by email/password and return user details plus signed JWT.
 */
export const loginUser = async ({ email, password }) => {
  if (!config.jwtSecret) {
    throw new ApiError(500, 'Authentication service is not configured (missing JWT_SECRET)')
  }

  const user = await prisma.user.findUnique({
    where: { email }
  })

  if (!user) {
    throw new ApiError(401, 'Invalid email or password')
  }

  const isPasswordValid = await bcrypt.compare(password, user.password)
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password')
  }

  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  )

  const { password: _password, ...safeUser } = user

  return {
    user: safeUser,
    token
  }
}

/**
 * Retrieve the currently authenticated user profile by ID.
 */
export const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: SAFE_USER_SELECT
  })

  if (!user) {
    throw new ApiError(404, 'Authenticated user not found')
  }

  return user
}

/**
 * Stateless JWT logout handler.
 * Note: In stateless JWT mode without a server-side token blacklist/revocation store,
 * clients must discard their stored token. Short token TTLs or a Redis denylist can be added later.
 */
export const logoutUser = async () => {
  return {
    loggedOut: true,
    strategy: 'stateless-jwt'
  }
}
