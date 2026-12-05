import type { Response } from 'express'
import type {
  AttachKeywordPagesPayload,
  CreateKeywordPayload,
  DetachKeywordPagesPayload,
  EditKeywordPayload,
  ExportKeywordsPayload,
  GetKeywordsPayload,
  ImportKeywordsPayload,
  ImportKeywordsSheetPayload,
  RemoveKeywordPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/keyword.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getKeywords(req.user!.id, req.validated as GetKeywordsPayload))
}

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createKeyword(req.user!.id, req.validated as CreateKeywordPayload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  res.json(await service.editKeyword(req.user!.id, req.validated as EditKeywordPayload))
}

export async function remove(req: AuthedRequest, res: Response) {
  res.json(await service.removeKeywords(req.user!.id, req.validated as RemoveKeywordPayload))
}

export async function attach(req: AuthedRequest, res: Response) {
  res.json(await service.attachPages(req.user!.id, req.validated as AttachKeywordPagesPayload))
}

export async function detach(req: AuthedRequest, res: Response) {
  res.json(await service.detachPages(req.user!.id, req.validated as DetachKeywordPagesPayload))
}

export async function exportWorkbook(req: AuthedRequest, res: Response) {
  const buffer = await service.exportKeywordsWorkbook(
    req.user!.id,
    req.validated as ExportKeywordsPayload,
  )
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  res.setHeader('Content-Disposition', 'attachment; filename="keywords.xlsx"')
  res.send(buffer)
}

export async function downloadTemplate(req: AuthedRequest, res: Response) {
  const buffer = await service.downloadKeywordsTemplate(req.user!.id)
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  res.setHeader('Content-Disposition', 'attachment; filename="keywords-template.xlsx"')
  res.send(buffer)
}

export async function importCsv(req: AuthedRequest, res: Response) {
  const file = req.file
  if (file?.buffer) {
    const projectId
      = typeof req.body?.projectId === 'string' && req.body.projectId
        ? req.body.projectId
        : undefined
    res.json(await service.importKeywordsFile(req.user!.id, file, projectId))
    return
  }
  res.json(await service.importKeywordsCsv(req.user!.id, req.validated as ImportKeywordsPayload))
}

export async function importSheet(req: AuthedRequest, res: Response) {
  res.json(
    await service.importKeywordsSheet(req.user!.id, req.validated as ImportKeywordsSheetPayload),
  )
}
