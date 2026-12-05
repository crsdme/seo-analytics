import { Router } from 'express'
import {
  createUserBodySchema,
  editUserBodySchema,
  getUsersQuerySchema,
  removeUserBodySchema,
} from '@seo/shared'
import * as userController from '../controllers/user.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const userRouter = Router()

userRouter.use(requireAuth)

userRouter.get(
  '/get',
  checkPermissions('user.get'),
  validate(getUsersQuerySchema, 'query'),
  (req, res, next) => {
    userController.getList(req, res).catch(next)
  },
)

userRouter.post(
  '/create',
  checkPermissions('user.create'),
  validate(createUserBodySchema),
  (req, res, next) => {
    userController.create(req, res).catch(next)
  },
)

userRouter.post(
  '/edit',
  checkPermissions('user.edit'),
  validate(editUserBodySchema),
  (req, res, next) => {
    userController.edit(req, res).catch(next)
  },
)

userRouter.post(
  '/remove',
  checkPermissions('user.remove'),
  validate(removeUserBodySchema),
  (req, res, next) => {
    userController.remove(req, res).catch(next)
  },
)
