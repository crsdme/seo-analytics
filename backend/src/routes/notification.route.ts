import { Router } from 'express'
import {
  editNotificationPrefsBodySchema,
  getNotificationsQuerySchema,
  markNotificationsReadBodySchema,
} from '@seo/shared'
import * as notificationController from '../controllers/notification.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const notificationRouter = Router()

notificationRouter.use(requireAuth)

notificationRouter.get(
  '/get',
  checkPermissions('notification.get'),
  validate(getNotificationsQuerySchema, 'query'),
  (req, res, next) => {
    notificationController.getList(req, res).catch(next)
  },
)

notificationRouter.get(
  '/unread-count',
  checkPermissions('notification.get'),
  (req, res, next) => {
    notificationController.getUnreadCount(req, res).catch(next)
  },
)

notificationRouter.post(
  '/mark-read',
  checkPermissions('notification.get'),
  validate(markNotificationsReadBodySchema),
  (req, res, next) => {
    notificationController.markRead(req, res).catch(next)
  },
)

notificationRouter.get(
  '/prefs',
  checkPermissions('notification.get'),
  (req, res, next) => {
    notificationController.getPrefs(req, res).catch(next)
  },
)

notificationRouter.post(
  '/prefs/edit',
  checkPermissions('notification.edit'),
  validate(editNotificationPrefsBodySchema),
  (req, res, next) => {
    notificationController.editPrefs(req, res).catch(next)
  },
)
