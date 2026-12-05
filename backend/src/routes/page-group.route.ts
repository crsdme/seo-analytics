import { Router } from 'express'
import {
  createPageGroupBodySchema,
  editPageGroupBodySchema,
  getPageGroupsQuerySchema,
  removePageGroupBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/page-group.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const pageGroupRouter = Router()

pageGroupRouter.use(requireAuth)

pageGroupRouter.get(
  '/get',
  checkPermissions('page-group.get'),
  validate(getPageGroupsQuerySchema, 'query'),
  (req, res, next) => {
    controller.getList(req, res).catch(next)
  },
)

pageGroupRouter.post(
  '/create',
  checkPermissions('page-group.create'),
  validate(createPageGroupBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

pageGroupRouter.post(
  '/edit',
  checkPermissions('page-group.edit'),
  validate(editPageGroupBodySchema),
  (req, res, next) => {
    controller.edit(req, res).catch(next)
  },
)

pageGroupRouter.post(
  '/remove',
  checkPermissions('page-group.remove'),
  validate(removePageGroupBodySchema),
  (req, res, next) => {
    controller.remove(req, res).catch(next)
  },
)
