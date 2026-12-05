import { Router } from 'express'
import {
  getGscOverviewQuerySchema,
  getGscSyncStatusQuerySchema,
  syncGscBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/gsc.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const gscRouter = Router()

gscRouter.use(requireAuth)

gscRouter.get(
  '/overview',
  checkPermissions('link.get'),
  validate(getGscOverviewQuerySchema, 'query'),
  (req, res, next) => {
    controller.getOverview(req, res).catch(next)
  },
)

gscRouter.get(
  '/sync-status',
  checkPermissions('link.get'),
  validate(getGscSyncStatusQuerySchema, 'query'),
  (req, res, next) => {
    controller.getSyncStatus(req, res).catch(next)
  },
)

gscRouter.post(
  '/sync',
  checkPermissions('link.check'),
  validate(syncGscBodySchema),
  (req, res, next) => {
    controller.sync(req, res).catch(next)
  },
)
