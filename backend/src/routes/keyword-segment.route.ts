import { Router } from 'express'
import {
  createKeywordSegmentBodySchema,
  editKeywordSegmentBodySchema,
  getKeywordSegmentsQuerySchema,
  removeKeywordSegmentBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/keyword-segment.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const keywordSegmentRouter = Router()

keywordSegmentRouter.use(requireAuth)

keywordSegmentRouter.get(
  '/get',
  checkPermissions('keyword-segment.get'),
  validate(getKeywordSegmentsQuerySchema, 'query'),
  (req, res, next) => {
    controller.getList(req, res).catch(next)
  },
)

keywordSegmentRouter.post(
  '/create',
  checkPermissions('keyword-segment.create'),
  validate(createKeywordSegmentBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

keywordSegmentRouter.post(
  '/edit',
  checkPermissions('keyword-segment.edit'),
  validate(editKeywordSegmentBodySchema),
  (req, res, next) => {
    controller.edit(req, res).catch(next)
  },
)

keywordSegmentRouter.post(
  '/remove',
  checkPermissions('keyword-segment.remove'),
  validate(removeKeywordSegmentBodySchema),
  (req, res, next) => {
    controller.remove(req, res).catch(next)
  },
)
