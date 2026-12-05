import type { Response } from 'express'
import type {
  ArchiveSitePagesPayload,
  AssignSitePageGroupsPayload,
  AuditSitePagesPayload,
  CreateSitePageKeywordPayload,
  CreateSitePagePayload,
  EditSitePageKeywordPayload,
  EditSitePagePayload,
  GetSitePageCockpitPayload,
  GetSitePagePayload,
  GetSitePageSnapshotsPayload,
  GetSitePagesPayload,
  GetSitemapImportJobPayload,
  ImportSitemapPayload,
  ImportSitePageUrlsPayload,
  RemoveSitePageKeywordPayload,
  RemoveSitePagePayload,
  RestoreSitePagesPayload,
  SyncSitePageReferencesPayload,
} from '@seo/shared'
import type { AuthedRequest } from '../middleware/auth.middleware.js'
import * as service from '../services/site-page.service.js'

export async function getList(req: AuthedRequest, res: Response) {
  res.json(await service.getSitePages(req.user!.id, req.validated as GetSitePagesPayload))
}

export async function getOne(req: AuthedRequest, res: Response) {
  res.json(await service.getSitePage(req.user!.id, req.validated as GetSitePagePayload))
}

export async function getCockpit(req: AuthedRequest, res: Response) {
  res.json(await service.getCockpit(req.user!.id, req.validated as GetSitePageCockpitPayload))
}

export async function create(req: AuthedRequest, res: Response) {
  const result = await service.createSitePage(req.user!.id, req.validated as CreateSitePagePayload)
  res.status(201).json(result)
}

export async function edit(req: AuthedRequest, res: Response) {
  res.json(await service.editSitePage(req.user!.id, req.validated as EditSitePagePayload))
}

export async function remove(req: AuthedRequest, res: Response) {
  res.json(await service.removeSitePages(req.user!.id, req.validated as RemoveSitePagePayload))
}

export async function assignGroups(req: AuthedRequest, res: Response) {
  res.json(await service.assignGroups(req.user!.id, req.validated as AssignSitePageGroupsPayload))
}

export async function archive(req: AuthedRequest, res: Response) {
  res.json(await service.archiveSitePages(req.user!.id, req.validated as ArchiveSitePagesPayload))
}

export async function restore(req: AuthedRequest, res: Response) {
  res.json(await service.restoreSitePages(req.user!.id, req.validated as RestoreSitePagesPayload))
}

export async function importSitemap(req: AuthedRequest, res: Response) {
  const result = await service.importSitemap(req.user!.id, req.validated as ImportSitemapPayload)
  res.status(202).json(result)
}

export async function getImportJob(req: AuthedRequest, res: Response) {
  res.json(await service.getSitemapImportJob(req.user!.id, req.validated as GetSitemapImportJobPayload))
}

export async function importUrls(req: AuthedRequest, res: Response) {
  res.json(await service.importUrls(req.user!.id, req.validated as ImportSitePageUrlsPayload))
}

export async function audit(req: AuthedRequest, res: Response) {
  const result = await service.auditSitePages(req.user!.id, req.validated as AuditSitePagesPayload)
  res.status(202).json(result)
}

export async function syncReferences(req: AuthedRequest, res: Response) {
  const result = await service.syncSitePageReferences(
    req.user!.id,
    req.validated as SyncSitePageReferencesPayload,
  )
  res.status(202).json(result)
}

export async function getSnapshots(req: AuthedRequest, res: Response) {
  res.json(await service.getSnapshots(req.user!.id, req.validated as GetSitePageSnapshotsPayload))
}

export async function createKeyword(req: AuthedRequest, res: Response) {
  const result = await service.createKeyword(req.user!.id, req.validated as CreateSitePageKeywordPayload)
  res.status(201).json(result)
}

export async function editKeyword(req: AuthedRequest, res: Response) {
  res.json(await service.editKeyword(req.user!.id, req.validated as EditSitePageKeywordPayload))
}

export async function removeKeywords(req: AuthedRequest, res: Response) {
  res.json(await service.removeKeywords(req.user!.id, req.validated as RemoveSitePageKeywordPayload))
}
