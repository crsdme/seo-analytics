import { Router } from 'express'
import {
  createReportBodySchema,
  getReportOneQuerySchema,
  getReportsQuerySchema,
  publishReportBodySchema,
  refreshReportBodySchema,
  removeReportBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/report.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const reportRouter = Router()

reportRouter.use(requireAuth)

reportRouter.get(
  '/get',
  checkPermissions('report.get'),
  validate(getReportsQuerySchema, 'query'),
  (req, res, next) => {
    controller.getList(req, res).catch(next)
  },
)

reportRouter.get(
  '/one',
  checkPermissions('report.get'),
  validate(getReportOneQuerySchema, 'query'),
  (req, res, next) => {
    controller.getOne(req, res).catch(next)
  },
)

reportRouter.post(
  '/create',
  checkPermissions('report.create'),
  validate(createReportBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

reportRouter.post(
  '/refresh',
  checkPermissions('report.create'),
  validate(refreshReportBodySchema),
  (req, res, next) => {
    controller.refresh(req, res).catch(next)
  },
)

reportRouter.post(
  '/publish',
  checkPermissions('report.create'),
  validate(publishReportBodySchema),
  (req, res, next) => {
    controller.publish(req, res).catch(next)
  },
)

reportRouter.post(
  '/remove',
  checkPermissions('report.remove'),
  validate(removeReportBodySchema),
  (req, res, next) => {
    controller.remove(req, res).catch(next)
  },
)
