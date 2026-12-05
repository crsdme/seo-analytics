import { Router } from 'express'
import {
  createLinkCategoryBodySchema,
  editLinkCategoryBodySchema,
  getLinkCategoriesQuerySchema,
  removeLinkCategoryBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/link-category.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const linkCategoryRouter = Router()

linkCategoryRouter.use(requireAuth)

linkCategoryRouter.get(
  '/get',
  checkPermissions('link-category.get'),
  validate(getLinkCategoriesQuerySchema, 'query'),
  (req, res, next) => {
    controller.getList(req, res).catch(next)
  },
)

linkCategoryRouter.post(
  '/create',
  checkPermissions('link-category.create'),
  validate(createLinkCategoryBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

linkCategoryRouter.post(
  '/edit',
  checkPermissions('link-category.edit'),
  validate(editLinkCategoryBodySchema),
  (req, res, next) => {
    controller.edit(req, res).catch(next)
  },
)

linkCategoryRouter.post(
  '/remove',
  checkPermissions('link-category.remove'),
  validate(removeLinkCategoryBodySchema),
  (req, res, next) => {
    controller.remove(req, res).catch(next)
  },
)
