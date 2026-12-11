import { ApiError } from '../utils/ApiError.js'

/**
 * Validate req.body, req.params, and/or req.query against a Zod schema object.
 */
export const validate = (schema) => (req, _res, next) => {
  const result = schema.safeParse({
    body: req.body,
    params: req.params,
    query: req.query
  })

  if (!result.success) {
    const formattedErrors = result.error.issues.map((issue) => ({
      field: issue.path.slice(1).join('.') || issue.path.join('.'),
      message: issue.message
    }))
    return next(new ApiError(400, 'Validation failed', formattedErrors))
  }

  if (result.data.body) req.body = result.data.body
  if (result.data.params) req.params = result.data.params
  if (result.data.query) req.query = result.data.query

  return next()
}

export default validate
