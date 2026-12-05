import type { Response } from 'express'
import type {
  EditNotificationPrefsPayload,
  GetNotificationsPayload,
  MarkNotificationsReadPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as notificationService from '../services/notification.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await notificationService.getNotifications(
    req.user!.id,
    req.validated as GetNotificationsPayload,
  ))
}

export async function getUnreadCount(req: AuthedRequest, res: Response) {
  res.json(await notificationService.getUnreadCount(req.user!.id))
}

export async function markRead(req: AuthedRequest, res: Response) {
  res.json(await notificationService.markRead(
    req.user!.id,
    req.validated as MarkNotificationsReadPayload,
  ))
}

export async function getPrefs(req: AuthedRequest, res: Response) {
  res.json(await notificationService.getPrefs(req.user!.id))
}

export async function editPrefs(req: AuthedRequest, res: Response) {
  res.json(await notificationService.editPrefs(
    req.user!.id,
    req.validated as EditNotificationPrefsPayload,
  ))
}
