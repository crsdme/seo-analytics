import type { Response } from 'express'
import type {
  CreateReportPayload,
  GetReportOnePayload,
  GetReportsPayload,
  PublishReportPayload,
  RefreshReportPayload,
  RemoveReportPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/report.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getReports(req.user!.id, req.validated as GetReportsPayload))
}

export async function getOne(req: AuthedRequest, res: Response) {
  res.json(await service.getReportOne(req.user!.id, req.validated as GetReportOnePayload))
}

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createReport(req.user!.id, req.validated as CreateReportPayload)
  res.status(result.code).json(result)
}

export async function refresh(req: AuthedRequest, res: Response) {
  res.json(await service.refreshReport(req.user!.id, req.validated as RefreshReportPayload))
}

export async function publish(req: AuthedRequest, res: Response) {
  res.json(await service.publishReport(req.user!.id, req.validated as PublishReportPayload))
}

export async function remove(req: AuthedRequest, res: Response) {
  res.json(await service.removeReport(req.user!.id, req.validated as RemoveReportPayload))
}
