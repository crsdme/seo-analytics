import { Router } from 'express'
import { createLinkDiscoverBodySchema, getLinkDiscoverQuerySchema } from '@seo/shared'
import * as controller from '../controllers/link-discover.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const linkDiscoverRouter = Router()

linkDiscoverRouter.use(requireAuth)

linkDiscoverRouter.post(
  '/create',
  checkPermissions('link.create'),
  validate(createLinkDiscoverBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

linkDiscoverRouter.get(
  '/get',
  checkPermissions('link.get'),
  validate(getLinkDiscoverQuerySchema, 'query'),
  (req, res, next) => {
    controller.get(req, res).catch(next)
  },
)
