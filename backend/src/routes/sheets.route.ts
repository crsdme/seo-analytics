import { Router } from 'express'
import {
  publishDomainSheetBodySchema,
  refreshMasterSheetBodySchema,
  syncSheetsBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/sheets.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const sheetsRouter = Router()

sheetsRouter.use(requireAuth)

sheetsRouter.post(
  '/sync',
  checkPermissions('project.edit'),
  validate(syncSheetsBodySchema),
  (req, res, next) => {
    controller.sync(req, res).catch(next)
  },
)

sheetsRouter.post(
  '/publish-domain',
  checkPermissions('project.edit'),
  validate(publishDomainSheetBodySchema),
  (req, res, next) => {
    controller.publishDomain(req, res).catch(next)
  },
)

sheetsRouter.post(
  '/refresh-master',
  checkPermissions('project.edit'),
  validate(refreshMasterSheetBodySchema),
  (req, res, next) => {
    controller.refreshMaster(req, res).catch(next)
  },
)
