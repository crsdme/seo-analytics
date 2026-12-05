import type { Response } from 'express'
import type {
  CheckLinksPayload,
  CreateLinkPayload,
  EditLinkPayload,
  ExportLinksPayload,
  GetLinkChecksPayload,
  GetLinksPayload,
  GetLinksSummaryPayload,
  GetSerpInspectionsPayload,
  ImportLinksPayload,
  ImportLinksSheetPayload,
  RemoveLinkPayload,
  SerpIndexLinksPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/link.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getLinks(req.user!.id, req.validated as GetLinksPayload))
}

export async function getSummary(req: AuthedRequest, res: Response) {
  res.json(await service.getLinksSummary(req.user!.id, req.validated as GetLinksSummaryPayload))
}

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createLink(req.user!.id, req.validated as CreateLinkPayload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  res.json(await service.editLink(req.user!.id, req.validated as EditLinkPayload))
}

export async function remove(req: AuthedRequest, res: Response) {
  res.json(await service.removeLink(req.user!.id, req.validated as RemoveLinkPayload))
}

export async function check(req: AuthedRequest, res: Response) {
  res.json(await service.checkLinks(req.user!.id, req.validated as CheckLinksPayload))
}

export async function serpIndex(req: AuthedRequest, res: Response) {
  res.json(await service.serpIndexLinks(req.user!.id, req.validated as SerpIndexLinksPayload))
}

export async function getChecks(req: AuthedRequest, res: Response) {
  res.json(await service.getLinkChecks(req.user!.id, req.validated as GetLinkChecksPayload))
}

export async function getSerpInspections(req: AuthedRequest, res: Response) {
  res.json(await service.getSerpInspections(req.user!.id, req.validated as GetSerpInspectionsPayload))
}

export async function exportWorkbook(req: AuthedRequest, res: Response) {
  const buffer = await service.exportLinksWorkbook(req.user!.id, req.validated as ExportLinksPayload)
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  res.setHeader('Content-Disposition', 'attachment; filename="links.xlsx"')
  res.send(buffer)
}

export async function downloadTemplate(req: AuthedRequest, res: Response) {
  const buffer = await service.downloadLinksTemplate(req.user!.id)
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  res.setHeader('Content-Disposition', 'attachment; filename="links-template.xlsx"')
  res.send(buffer)
}

export async function importCsv(req: AuthedRequest, res: Response) {
  const file = req.file
  if (file?.buffer) {
    const projectId
      = typeof req.body?.projectId === 'string' && req.body.projectId
        ? req.body.projectId
        : undefined
    res.json(await service.importLinksFile(req.user!.id, file, projectId))
    return
  }
  res.json(await service.importLinksCsv(req.user!.id, req.validated as ImportLinksPayload))
}

export async function importSheet(req: AuthedRequest, res: Response) {
  res.json(await service.importLinksSheet(req.user!.id, req.validated as ImportLinksSheetPayload))
}
