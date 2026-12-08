import { Router } from 'express'
import {
  createGoalBodySchema,
  editGoalBodySchema,
  getGoalsProgressQuerySchema,
  getGoalsQuerySchema,
  removeGoalBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/goal.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const goalRouter = Router()

goalRouter.use(requireAuth)

goalRouter.get(
  '/get',
  checkPermissions('goal.get'),
  validate(getGoalsQuerySchema, 'query'),
  (req, res, next) => {
    controller.getList(req, res).catch(next)
  },
)

goalRouter.get(
  '/progress',
  checkPermissions('goal.get'),
  validate(getGoalsProgressQuerySchema, 'query'),
  (req, res, next) => {
    controller.getProgress(req, res).catch(next)
  },
)

goalRouter.post(
  '/create',
  checkPermissions('goal.create'),
  validate(createGoalBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

goalRouter.post(
  '/edit',
  checkPermissions('goal.edit'),
  validate(editGoalBodySchema),
  (req, res, next) => {
    controller.edit(req, res).catch(next)
  },
)

goalRouter.post(
  '/remove',
  checkPermissions('goal.remove'),
  validate(removeGoalBodySchema),
  (req, res, next) => {
    controller.remove(req, res).catch(next)
  },
)
