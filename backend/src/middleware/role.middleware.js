import { ApiError } from '../utils/ApiError.js'

/**
 * Restrict route access to authenticated users holding one of the permitted roles.
 */
export const requireRole = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'))
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'Forbidden: Insufficient permissions for this action.'))
    }

    return next()
  }
}

export default requireRole
