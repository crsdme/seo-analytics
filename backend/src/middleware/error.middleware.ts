import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'
import { errorResponse } from '@seo/shared'
import { AppError } from '../utils/errors.js'

export const errorMiddleware: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json(errorResponse('Validation error', 400, err.flatten()))
    return
  }
  if (err instanceof AppError) {
    res.status(err.code).json(errorResponse(err.message, err.code, err.data))
    return
  }
  console.error(err)
  res.status(500).json(errorResponse('Internal server error', 500))
}
