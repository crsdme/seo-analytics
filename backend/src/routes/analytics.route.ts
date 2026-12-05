import { Router } from 'express'
import {
  getGaOverviewQuerySchema,
  getGaSyncStatusQuerySchema,
  syncGaBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/analytics.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const analyticsRouter = Router()

analyticsRouter.use(requireAuth)

analyticsRouter.get(
  '/overview',
  checkPermissions('link.get'),
  validate(getGaOverviewQuerySchema, 'query'),
  (req, res, next) => {
    controller.getOverview(req, res).catch(next)
  },
)

analyticsRouter.get(
  '/sync-status',
  checkPermissions('link.get'),
  validate(getGaSyncStatusQuerySchema, 'query'),
  (req, res, next) => {
    controller.getSyncStatus(req, res).catch(next)
  },
)

analyticsRouter.post(
  '/sync',
  checkPermissions('link.check'),
  validate(syncGaBodySchema),
  (req, res, next) => {
    controller.sync(req, res).catch(next)
  },
)
