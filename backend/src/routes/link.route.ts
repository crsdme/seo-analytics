import { Router } from 'express'
import {
  checkLinksBodySchema,
  createLinkBodySchema,
  editLinkBodySchema,
  exportLinksQuerySchema,
  getLinkChecksQuerySchema,
  getLinksQuerySchema,
  getLinksSummaryQuerySchema,
  getSerpInspectionsQuerySchema,
  importLinksBodySchema,
  importLinksSheetBodySchema,
  removeLinkBodySchema,
  serpIndexLinksBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/link.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { importUpload } from '../middleware/upload.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const linkRouter = Router()

linkRouter.use(requireAuth)

linkRouter.get(
  '/get',
  checkPermissions('link.get'),
  validate(getLinksQuerySchema, 'query'),
  (req, res, next) => {
    controller.getList(req, res).catch(next)
  },
)

linkRouter.get(
  '/summary',
  checkPermissions('link.get'),
  validate(getLinksSummaryQuerySchema, 'query'),
  (req, res, next) => {
    controller.getSummary(req, res).catch(next)
  },
)

linkRouter.get(
  '/export',
  checkPermissions('link.get'),
  validate(exportLinksQuerySchema, 'query'),
  (req, res, next) => {
    controller.exportWorkbook(req, res).catch(next)
  },
)

linkRouter.get(
  '/template',
  checkPermissions('link.create'),
  (req, res, next) => {
    controller.downloadTemplate(req, res).catch(next)
  },
)

linkRouter.post(
  '/import',
  checkPermissions('link.create'),
  importUpload.single('file'),
  (req, res, next) => {
    if (req.file) {
      controller.importCsv(req, res).catch(next)
      return
    }
    try {
      ;(req as typeof req & { validated: unknown }).validated = importLinksBodySchema.parse(req.body)
      controller.importCsv(req, res).catch(next)
    }
    catch (err) {
      next(err)
    }
  },
)

linkRouter.post(
  '/import-sheet',
  checkPermissions('link.create'),
  validate(importLinksSheetBodySchema),
  (req, res, next) => {
    controller.importSheet(req, res).catch(next)
  },
)

linkRouter.post(
  '/create',
  checkPermissions('link.create'),
  validate(createLinkBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

linkRouter.post(
  '/edit',
  checkPermissions('link.edit'),
  validate(editLinkBodySchema),
  (req, res, next) => {
    controller.edit(req, res).catch(next)
  },
)

linkRouter.post(
  '/remove',
  checkPermissions('link.remove'),
  validate(removeLinkBodySchema),
  (req, res, next) => {
    controller.remove(req, res).catch(next)
  },
)

linkRouter.post(
  '/check',
  checkPermissions('link.check'),
  validate(checkLinksBodySchema),
  (req, res, next) => {
    controller.check(req, res).catch(next)
  },
)

linkRouter.post(
  '/serp-index',
  checkPermissions('link.check'),
  validate(serpIndexLinksBodySchema),
  (req, res, next) => {
    controller.serpIndex(req, res).catch(next)
  },
)

linkRouter.get(
  '/checks',
  checkPermissions('link.get'),
  validate(getLinkChecksQuerySchema, 'query'),
  (req, res, next) => {
    controller.getChecks(req, res).catch(next)
  },
)

linkRouter.get(
  '/serp-inspections',
  checkPermissions('link.get'),
  validate(getSerpInspectionsQuerySchema, 'query'),
  (req, res, next) => {
    controller.getSerpInspections(req, res).catch(next)
  },
)
