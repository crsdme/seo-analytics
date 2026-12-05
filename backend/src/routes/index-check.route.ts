import { Router } from 'express'
import {
  createIndexCheckBodySchema,
  getIndexCheckQuerySchema,
  pauseIndexCheckBodySchema,
  resumeIndexCheckBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/index-check.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const indexCheckRouter = Router()

indexCheckRouter.use(requireAuth)

indexCheckRouter.post(
  '/create',
  checkPermissions('link.create'),
  validate(createIndexCheckBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

indexCheckRouter.get(
  '/get',
  checkPermissions('link.get'),
  validate(getIndexCheckQuerySchema, 'query'),
  (req, res, next) => {
    controller.get(req, res).catch(next)
  },
)

indexCheckRouter.post(
  '/pause',
  checkPermissions('link.create'),
  validate(pauseIndexCheckBodySchema),
  (req, res, next) => {
    controller.pause(req, res).catch(next)
  },
)

indexCheckRouter.post(
  '/resume',
  checkPermissions('link.create'),
  validate(resumeIndexCheckBodySchema),
  (req, res, next) => {
    controller.resume(req, res).catch(next)
  },
)
