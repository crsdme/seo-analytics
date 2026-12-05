import { Router } from 'express'
import {
  attachKeywordPagesBodySchema,
  createKeywordBodySchema,
  detachKeywordPagesBodySchema,
  editKeywordBodySchema,
  exportKeywordsQuerySchema,
  getKeywordsQuerySchema,
  importKeywordsBodySchema,
  importKeywordsSheetBodySchema,
  removeKeywordBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/keyword.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { importUpload } from '../middleware/upload.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const keywordRouter = Router()

keywordRouter.use(requireAuth)

keywordRouter.get(
  '/get',
  checkPermissions('keyword.get'),
  validate(getKeywordsQuerySchema, 'query'),
  (req, res, next) => {
    controller.getList(req, res).catch(next)
  },
)

keywordRouter.get(
  '/export',
  checkPermissions('keyword.get'),
  validate(exportKeywordsQuerySchema, 'query'),
  (req, res, next) => {
    controller.exportWorkbook(req, res).catch(next)
  },
)

keywordRouter.get(
  '/template',
  checkPermissions('keyword.create'),
  (req, res, next) => {
    controller.downloadTemplate(req, res).catch(next)
  },
)

keywordRouter.post(
  '/import',
  checkPermissions('keyword.create'),
  importUpload.single('file'),
  (req, res, next) => {
    if (req.file) {
      controller.importCsv(req, res).catch(next)
      return
    }
    try {
      ;(req as typeof req & { validated: unknown }).validated = importKeywordsBodySchema.parse(req.body)
      controller.importCsv(req, res).catch(next)
    }
    catch (err) {
      next(err)
    }
  },
)

keywordRouter.post(
  '/import-sheet',
  checkPermissions('keyword.create'),
  validate(importKeywordsSheetBodySchema),
  (req, res, next) => {
    controller.importSheet(req, res).catch(next)
  },
)

keywordRouter.post(
  '/create',
  checkPermissions('keyword.create'),
  validate(createKeywordBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

keywordRouter.post(
  '/edit',
  checkPermissions('keyword.edit'),
  validate(editKeywordBodySchema),
  (req, res, next) => {
    controller.edit(req, res).catch(next)
  },
)

keywordRouter.post(
  '/remove',
  checkPermissions('keyword.remove'),
  validate(removeKeywordBodySchema),
  (req, res, next) => {
    controller.remove(req, res).catch(next)
  },
)

keywordRouter.post(
  '/attach',
  checkPermissions('keyword.edit'),
  validate(attachKeywordPagesBodySchema),
  (req, res, next) => {
    controller.attach(req, res).catch(next)
  },
)

keywordRouter.post(
  '/detach',
  checkPermissions('keyword.edit'),
  validate(detachKeywordPagesBodySchema),
  (req, res, next) => {
    controller.detach(req, res).catch(next)
  },
)
