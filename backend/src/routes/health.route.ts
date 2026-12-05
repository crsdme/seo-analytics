import { Router } from 'express'
import { successResponse } from '@seo/shared'

export const healthRouter = Router()

healthRouter.get('/', (_req, res) => {
  res.json(successResponse({ ok: true }, 'healthy'))
})
