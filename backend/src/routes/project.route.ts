import { Router } from 'express'
import {
  createProjectBodySchema,
  editProjectBodySchema,
  getProjectBodySchema,
  getProjectsQuerySchema,
  removeProjectBodySchema,
} from '@seo/shared'
import * as projectController from '../controllers/project.controller.js'
import { hasPermission } from '@seo/shared'
import { checkPermissions, requireAuth, type AuthedRequest } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js'

export const projectRouter = Router()

projectRouter.use(requireAuth)

projectRouter.get(
  '/get',
  checkPermissions('project.get'),
  validate(getProjectsQuerySchema, 'query'),
  (req, res, next) => {
    projectController.getList(req, res).catch(next)
  },
)

projectRouter.get(
  '/assignable',
  (req: AuthedRequest, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError())
      return
    }
    if (
      !hasPermission(req.user.permissions, 'user.create')
      && !hasPermission(req.user.permissions, 'user.edit')
    ) {
      next(new ForbiddenError())
      return
    }
    next()
  },
  (req, res, next) => {
    projectController.getAssignable(req, res).catch(next)
  },
)

projectRouter.post(
  '/get-one',
  checkPermissions('project.get'),
  validate(getProjectBodySchema),
  (req, res, next) => {
    projectController.getOne(req, res).catch(next)
  },
)

projectRouter.post(
  '/create',
  checkPermissions('project.create'),
  validate(createProjectBodySchema),
  (req, res, next) => {
    projectController.create(req, res).catch(next)
  },
)

projectRouter.post(
  '/edit',
  checkPermissions('project.edit'),
  validate(editProjectBodySchema),
  (req, res, next) => {
    projectController.edit(req, res).catch(next)
  },
)

projectRouter.post(
  '/remove',
  checkPermissions('project.remove'),
  validate(removeProjectBodySchema),
  (req, res, next) => {
    projectController.remove(req, res).catch(next)
  },
)
