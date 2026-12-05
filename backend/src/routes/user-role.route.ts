import { Router } from 'express'
import {
  createUserRoleBodySchema,
  editUserRoleBodySchema,
  getUserRolesQuerySchema,
  removeUserRoleBodySchema,
} from '@seo/shared'
import * as userRoleController from '../controllers/user-role.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const userRoleRouter = Router()

userRoleRouter.use(requireAuth)

userRoleRouter.get(
  '/get',
  checkPermissions('user-role.get'),
  validate(getUserRolesQuerySchema, 'query'),
  (req, res, next) => {
    userRoleController.getList(req, res).catch(next)
  },
)

userRoleRouter.post(
  '/create',
  checkPermissions('user-role.create'),
  validate(createUserRoleBodySchema),
  (req, res, next) => {
    userRoleController.create(req, res).catch(next)
  },
)

userRoleRouter.post(
  '/edit',
  checkPermissions('user-role.edit'),
  validate(editUserRoleBodySchema),
  (req, res, next) => {
    userRoleController.edit(req, res).catch(next)
  },
)

userRoleRouter.post(
  '/remove',
  checkPermissions('user-role.remove'),
  validate(removeUserRoleBodySchema),
  (req, res, next) => {
    userRoleController.remove(req, res).catch(next)
  },
)
