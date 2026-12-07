import { Router } from 'express'
import {
  createTextDocumentBodySchema,
  ensureTextDocumentBodySchema,
  getTextDocumentQuerySchema,
  getTextDraftQuerySchema,
  importTextUrlBodySchema,
  listTextDocumentsQuerySchema,
  listTextRevisionsQuerySchema,
  pushTextDocumentDriveBodySchema,
  pushTextDriveBodySchema,
  restoreTextRevisionBodySchema,
  saveTextDocumentBodySchema,
  saveTextDraftBodySchema,
  suggestInternalLinksBodySchema,
  textCheckBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/text.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const textRouter = Router()

textRouter.use(requireAuth)

textRouter.post(
  '/check',
  checkPermissions('text.check'),
  validate(textCheckBodySchema),
  (req, res, next) => {
    controller.check(req, res).catch(next)
  },
)

textRouter.get(
  '/draft',
  checkPermissions('text.check'),
  validate(getTextDraftQuerySchema, 'query'),
  (req, res, next) => {
    controller.getDraft(req, res).catch(next)
  },
)

textRouter.post(
  '/draft',
  checkPermissions('text.edit'),
  validate(saveTextDraftBodySchema),
  (req, res, next) => {
    controller.saveDraft(req, res).catch(next)
  },
)

textRouter.post(
  '/push-drive',
  checkPermissions('text.edit'),
  validate(pushTextDriveBodySchema),
  (req, res, next) => {
    controller.pushDrive(req, res).catch(next)
  },
)

textRouter.get(
  '/documents',
  checkPermissions('text.check'),
  validate(listTextDocumentsQuerySchema, 'query'),
  (req, res, next) => {
    controller.listDocuments(req, res).catch(next)
  },
)

textRouter.get(
  '/document',
  checkPermissions('text.check'),
  validate(getTextDocumentQuerySchema, 'query'),
  (req, res, next) => {
    controller.getDocument(req, res).catch(next)
  },
)

textRouter.post(
  '/documents/create',
  checkPermissions('text.edit'),
  validate(createTextDocumentBodySchema),
  (req, res, next) => {
    controller.createDocument(req, res).catch(next)
  },
)

textRouter.post(
  '/documents/ensure',
  checkPermissions('text.edit'),
  validate(ensureTextDocumentBodySchema),
  (req, res, next) => {
    controller.ensureDocument(req, res).catch(next)
  },
)

textRouter.post(
  '/documents/save',
  checkPermissions('text.edit'),
  validate(saveTextDocumentBodySchema),
  (req, res, next) => {
    controller.saveDocument(req, res).catch(next)
  },
)

textRouter.get(
  '/revisions',
  checkPermissions('text.check'),
  validate(listTextRevisionsQuerySchema, 'query'),
  (req, res, next) => {
    controller.listRevisions(req, res).catch(next)
  },
)

textRouter.post(
  '/revisions/restore',
  checkPermissions('text.edit'),
  validate(restoreTextRevisionBodySchema),
  (req, res, next) => {
    controller.restoreRevision(req, res).catch(next)
  },
)

textRouter.post(
  '/import-url',
  checkPermissions('text.edit'),
  validate(importTextUrlBodySchema),
  (req, res, next) => {
    controller.importUrl(req, res).catch(next)
  },
)

textRouter.post(
  '/suggest-links',
  checkPermissions('text.check'),
  validate(suggestInternalLinksBodySchema),
  (req, res, next) => {
    controller.suggestLinks(req, res).catch(next)
  },
)

textRouter.post(
  '/documents/push-drive',
  checkPermissions('text.edit'),
  validate(pushTextDocumentDriveBodySchema),
  (req, res, next) => {
    controller.pushDocumentDrive(req, res).catch(next)
  },
)
