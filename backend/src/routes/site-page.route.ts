import { Router } from 'express'
import {
  archiveSitePagesBodySchema,
  assignSitePageGroupsBodySchema,
  auditSitePagesBodySchema,
  createSitePageBodySchema,
  createSitePageKeywordBodySchema,
  editSitePageBodySchema,
  editSitePageKeywordBodySchema,
  getSitePageCockpitQuerySchema,
  getSitePageQuerySchema,
  getSitePageSnapshotsQuerySchema,
  getSitePagesQuerySchema,
  getSitemapImportJobQuerySchema,
  importSitemapBodySchema,
  importSitePageUrlsBodySchema,
  removeSitePageBodySchema,
  removeSitePageKeywordBodySchema,
  restoreSitePagesBodySchema,
  syncSitePageReferencesBodySchema,
} from '@seo/shared'
import * as controller from '../controllers/site-page.controller.js'
import { checkPermissions, requireAuth } from '../middleware/auth.middleware.js'
import { validate } from '../middleware/validate.middleware.js'

export const sitePageRouter = Router()

sitePageRouter.use(requireAuth)

sitePageRouter.get(
  '/get',
  checkPermissions('site-page.get'),
  validate(getSitePagesQuerySchema, 'query'),
  (req, res, next) => {
    controller.getList(req, res).catch(next)
  },
)

sitePageRouter.get(
  '/one',
  checkPermissions('site-page.get'),
  validate(getSitePageQuerySchema, 'query'),
  (req, res, next) => {
    controller.getOne(req, res).catch(next)
  },
)

sitePageRouter.get(
  '/cockpit',
  checkPermissions('site-page.get'),
  validate(getSitePageCockpitQuerySchema, 'query'),
  (req, res, next) => {
    controller.getCockpit(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/create',
  checkPermissions('site-page.create'),
  validate(createSitePageBodySchema),
  (req, res, next) => {
    controller.create(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/edit',
  checkPermissions('site-page.edit'),
  validate(editSitePageBodySchema),
  (req, res, next) => {
    controller.edit(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/remove',
  checkPermissions('site-page.remove'),
  validate(removeSitePageBodySchema),
  (req, res, next) => {
    controller.remove(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/assign-groups',
  checkPermissions('site-page.edit'),
  validate(assignSitePageGroupsBodySchema),
  (req, res, next) => {
    controller.assignGroups(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/archive',
  checkPermissions('site-page.edit'),
  validate(archiveSitePagesBodySchema),
  (req, res, next) => {
    controller.archive(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/restore',
  checkPermissions('site-page.edit'),
  validate(restoreSitePagesBodySchema),
  (req, res, next) => {
    controller.restore(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/import-sitemap',
  checkPermissions('site-page.create'),
  validate(importSitemapBodySchema),
  (req, res, next) => {
    controller.importSitemap(req, res).catch(next)
  },
)

sitePageRouter.get(
  '/import-job',
  checkPermissions('site-page.get'),
  validate(getSitemapImportJobQuerySchema, 'query'),
  (req, res, next) => {
    controller.getImportJob(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/import-urls',
  checkPermissions('site-page.create'),
  validate(importSitePageUrlsBodySchema),
  (req, res, next) => {
    controller.importUrls(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/audit',
  checkPermissions('site-page.audit'),
  validate(auditSitePagesBodySchema),
  (req, res, next) => {
    controller.audit(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/sync-reference',
  checkPermissions('site-page.audit'),
  validate(syncSitePageReferencesBodySchema),
  (req, res, next) => {
    controller.syncReferences(req, res).catch(next)
  },
)

sitePageRouter.get(
  '/snapshots',
  checkPermissions('site-page.get'),
  validate(getSitePageSnapshotsQuerySchema, 'query'),
  (req, res, next) => {
    controller.getSnapshots(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/keywords/create',
  checkPermissions('site-page.edit'),
  validate(createSitePageKeywordBodySchema),
  (req, res, next) => {
    controller.createKeyword(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/keywords/edit',
  checkPermissions('site-page.edit'),
  validate(editSitePageKeywordBodySchema),
  (req, res, next) => {
    controller.editKeyword(req, res).catch(next)
  },
)

sitePageRouter.post(
  '/keywords/remove',
  checkPermissions('site-page.edit'),
  validate(removeSitePageKeywordBodySchema),
  (req, res, next) => {
    controller.removeKeywords(req, res).catch(next)
  },
)
