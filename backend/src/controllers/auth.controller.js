import { asyncHandler } from '../utils/asyncHandler.js'
import { sendSuccess } from '../utils/responseHandler.js'
import * as authService from '../services/auth.service.js'

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user account
 * @access  Public
 */
export const register = asyncHandler(async (req, res) => {
  const user = await authService.registerUser(req.body)
  return sendSuccess(res, { user }, 'User registered successfully', 201)
})

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user and issue JWT
 * @access  Public
 */
export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body)
  return sendSuccess(res, result, 'Login successful', 200)
})

/**
 * @route   GET /api/auth/me
 * @desc    Get current authenticated user
 * @access  Private
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id)
  return sendSuccess(res, { user }, 'Authenticated user retrieved successfully', 200)
})

/**
 * @route   POST /api/auth/logout
 * @desc    Logout current user (stateless JWT client discard acknowledgement)
 * @access  Private
 */
export const logout = asyncHandler(async (_req, res) => {
  const result = await authService.logoutUser()
  return sendSuccess(res, result, 'Logout successful. Please discard your client token.', 200)
})
