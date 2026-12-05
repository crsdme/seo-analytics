import { Router } from 'express'
import {
  attachDriveAttachmentBodySchema,
  bindDriveBodySchema,
  detachDriveAttachmentsBodySchema,
  ensureDriveTreeBodySchema,
  generateDriveTemplatesBodySchema,
  getDriveAttachmentsQuerySchema,
  getDriveListQuerySchema,
} from '@seo/shared'
import * as attachmentController from '../controllers/drive-attachment.controller.js'
import * as controller from '../controllers/drive.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const driveRouter = Router()

driveRouter.use(requireAuth)

driveRouter.post(
  '/bind',
  checkPermissions('project.edit'),
  validate(bindDriveBodySchema),
  (req, res, next) => {
    controller.bind(req, res).catch(next)
  },
)

driveRouter.get(
  '/list',
  checkPermissions('project.get'),
  validate(getDriveListQuerySchema, 'query'),
  (req, res, next) => {
    controller.list(req, res).catch(next)
  },
)

driveRouter.post(
  '/ensure-tree',
  checkPermissions('project.edit'),
  validate(ensureDriveTreeBodySchema),
  (req, res, next) => {
    controller.ensureTree(req, res).catch(next)
  },
)

driveRouter.post(
  '/generate-templates',
  checkPermissions('project.edit'),
  validate(generateDriveTemplatesBodySchema),
  (req, res, next) => {
    controller.generateTemplates(req, res).catch(next)
  },
)

driveRouter.get(
  '/attachments/get',
  checkPermissions('project.get'),
  validate(getDriveAttachmentsQuerySchema, 'query'),
  (req, res, next) => {
    attachmentController.getList(req, res).catch(next)
  },
)

driveRouter.post(
  '/attachments/attach',
  checkPermissions('project.edit'),
  validate(attachDriveAttachmentBodySchema),
  (req, res, next) => {
    attachmentController.attach(req, res).catch(next)
  },
)

driveRouter.post(
  '/attachments/detach',
  checkPermissions('project.edit'),
  validate(detachDriveAttachmentsBodySchema),
  (req, res, next) => {
    attachmentController.detach(req, res).catch(next)
  },
)
