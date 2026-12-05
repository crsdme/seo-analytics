import { Router } from 'express'
import { getAuditLogsQuerySchema } from '@seo/shared'
import * as auditLogController from '../controllers/audit-log.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const auditLogRouter = Router()

auditLogRouter.use(requireAuth)

auditLogRouter.get(
  '/get',
  checkPermissions('audit-log.get'),
  validate(getAuditLogsQuerySchema, 'query'),
  (req, res, next) => {
    auditLogController.getList(req, res).catch(next)
  },
)
