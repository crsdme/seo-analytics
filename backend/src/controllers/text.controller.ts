import type { Response } from 'express'
import type {
  CreateTextDocumentPayload,
  EnsureTextDocumentPayload,
  GetTextDocumentPayload,
  GetTextDraftPayload,
  ImportTextUrlPayload,
  ListTextDocumentsPayload,
  ListTextRevisionsPayload,
  PushTextDocumentDrivePayload,
  PushTextDrivePayload,
  RestoreTextRevisionPayload,
  SaveTextDocumentPayload,
  SaveTextDraftPayload,
  SuggestInternalLinksPayload,
  TextCheckPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/text.service.js'

export async function check(req: AuthedRequest, res: Response) {
  res.json(await service.checkText(req.user!.id, req.validated as TextCheckPayload))
}

export async function getDraft(req: AuthedRequest, res: Response) {
  res.json(await service.getTextDraft(req.user!.id, req.validated as GetTextDraftPayload))
}

export async function saveDraft(req: AuthedRequest, res: Response) {
  res.json(await service.saveTextDraft(req.user!.id, req.validated as SaveTextDraftPayload))
}

export async function pushDrive(req: AuthedRequest, res: Response) {
  res.json(await service.pushTextToDrive(req.user!.id, req.validated as PushTextDrivePayload))
}

export async function listDocuments(req: AuthedRequest, res: Response) {
  res.json(await service.listTextDocuments(req.user!.id, req.validated as ListTextDocumentsPayload))
}

export async function getDocument(req: AuthedRequest, res: Response) {
  res.json(await service.getTextDocument(req.user!.id, req.validated as GetTextDocumentPayload))
}

export async function createDocument(req: AuthedRequest, res: Response) {
  const result = await service.createTextDocument(
    req.user!.id,
    req.validated as CreateTextDocumentPayload,
  )
  res.status(result.code === 201 ? 201 : 200).json(result)
}

export async function ensureDocument(req: AuthedRequest, res: Response) {
  const result = await service.ensureTextDocument(
    req.user!.id,
    req.validated as EnsureTextDocumentPayload,
  )
  res.status(result.code === 201 ? 201 : 200).json(result)
}

export async function saveDocument(req: AuthedRequest, res: Response) {
  res.json(await service.saveTextDocument(req.user!.id, req.validated as SaveTextDocumentPayload))
}

export async function listRevisions(req: AuthedRequest, res: Response) {
  res.json(await service.listTextRevisions(req.user!.id, req.validated as ListTextRevisionsPayload))
}

export async function restoreRevision(req: AuthedRequest, res: Response) {
  res.json(
    await service.restoreTextRevision(req.user!.id, req.validated as RestoreTextRevisionPayload),
  )
}

export async function importUrl(req: AuthedRequest, res: Response) {
  res.json(await service.importTextUrl(req.user!.id, req.validated as ImportTextUrlPayload))
}

export async function suggestLinks(req: AuthedRequest, res: Response) {
  res.json(
    await service.suggestInternalLinks(req.user!.id, req.validated as SuggestInternalLinksPayload),
  )
}

export async function pushDocumentDrive(req: AuthedRequest, res: Response) {
  res.json(
    await service.pushTextDocumentDrive(req.user!.id, req.validated as PushTextDocumentDrivePayload),
  )
}
