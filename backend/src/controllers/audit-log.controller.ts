import type { Response } from 'express'
import type { GetAuditLogsPayload } from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as auditLogService from '../services/audit-log.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  const payload = req.validated as GetAuditLogsPayload
  res.json(await auditLogService.getAuditLogs(payload))
}
