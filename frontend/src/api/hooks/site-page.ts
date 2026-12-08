import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type {
  CreateSitePageKeywordPayload,
  CreateSitePagePayload,
  EditSitePagePayload,
  GetSitePageSnapshotsResponse,
  GetSitePagesResponse,
  GscPeriod,
  SitePageCockpitResponse,
  SitePageDetailDTO,
  SitePageDTO,
  SitePageKeywordDTO,
  SitemapImportJobDTO,
} from '@seo/shared'
import { toast } from 'sonner'
import i18n from '@/locales/i18n'
import { api } from '../client'

type Envelope<T> = { data: T }

const AUDIT_PENDING_KEY = ['site-page-audit-pending'] as const
const AUDIT_TIMEOUT_MS = 180_000
const AUDIT_POLL_MS = 2500

export type SitePageAuditPending = Record<string, { startedAt: number }>

export function useSitePageAuditPending(): SitePageAuditPending {
  const { data } = useQuery({
    queryKey: AUDIT_PENDING_KEY,
    queryFn: async (): Promise<SitePageAuditPending> => ({}),
    staleTime: Infinity,
    gcTime: Infinity,
    initialData: {},
  })
  return data
}

export function useIsSitePageAuditing(id: string | undefined): boolean {
  const pending = useSitePageAuditPending()
  return Boolean(id && pending[id])
}

/** Polls pending audit ids even if they are off the current list page. */
export function useSitePageAuditWatcher() {
  const qc = useQueryClient()
  const pending = useSitePageAuditPending()
  const ids = Object.keys(pending).sort()

  useQuery({
    queryKey: ['site-page-audit-watch', ids],
    enabled: ids.length > 0,
    refetchInterval: AUDIT_POLL_MS,
    queryFn: async () => {
      const pages: SitePageDetailDTO[] = []
      for (const id of ids) {
        const { data } = await api.get<Envelope<SitePageDetailDTO>>('/api/site-pages/one', {
          params: { id },
        })
        pages.push(data.data)
        qc.setQueryData(['site-page', id], data.data)
      }
      reconcileSitePageAudits(qc, pages)
      void qc.invalidateQueries({ queryKey: ['site-pages'] })
      return pages
    },
  })
}

function markSitePagesAuditing(qc: QueryClient, ids: string[]) {
  const prev = qc.getQueryData<SitePageAuditPending>(AUDIT_PENDING_KEY) ?? {}
  const next = { ...prev }
  const startedAt = Date.now()
  for (const id of ids) next[id] = { startedAt }
  qc.setQueryData(AUDIT_PENDING_KEY, next)
  toast.loading(i18n.t('page.sitePages.auditRunning', { count: Object.keys(next).length }), {
    id: 'site-page-audit',
  })
}

function clearSitePageAuditing(qc: QueryClient, ids: string[]) {
  const prev = qc.getQueryData<SitePageAuditPending>(AUDIT_PENDING_KEY) ?? {}
  const next = { ...prev }
  for (const id of ids) delete next[id]
  qc.setQueryData(AUDIT_PENDING_KEY, next)
  const remaining = Object.keys(next).length
  if (remaining === 0) toast.dismiss('site-page-audit')
  else {
    toast.loading(i18n.t('page.sitePages.auditRunning', { count: remaining }), {
      id: 'site-page-audit',
    })
  }
}

function reconcileSitePageAudits(
  qc: QueryClient,
  pages: Array<{ id: string; lastAuditedAt: string | null }>,
) {
  const pending = qc.getQueryData<SitePageAuditPending>(AUDIT_PENDING_KEY) ?? {}
  const pendingIds = Object.keys(pending)
  if (pendingIds.length === 0) return

  const byId = new Map(pages.map(page => [page.id, page]))
  const next = { ...pending }
  const now = Date.now()

  for (const id of pendingIds) {
    const meta = pending[id]!
    const page = byId.get(id)
    if (!page) {
      if (now - meta.startedAt > AUDIT_TIMEOUT_MS) delete next[id]
      continue
    }
    const auditedAt = page.lastAuditedAt ? new Date(page.lastAuditedAt).getTime() : 0
    const done = auditedAt >= meta.startedAt - 2000
    const timedOut = now - meta.startedAt > AUDIT_TIMEOUT_MS
    if (done || timedOut) {
      delete next[id]
      void qc.invalidateQueries({ queryKey: ['site-page-snapshots', id] })
    }
  }

  if (Object.keys(next).length === pendingIds.length) return

  qc.setQueryData(AUDIT_PENDING_KEY, next)
  const remaining = Object.keys(next).length
  if (remaining === 0) {
    toast.success(i18n.t('page.sitePages.auditDone'), { id: 'site-page-audit' })
    void qc.invalidateQueries({ queryKey: ['site-pages'] })
  }
  else {
    toast.loading(i18n.t('page.sitePages.auditRunning', { count: remaining }), {
      id: 'site-page-audit',
    })
  }
}

export type SitePageFilters = {
  projectId?: string
  groupId?: string
  withoutGroup?: boolean
  neverAudited?: boolean
  archived?: 'active' | 'archived' | 'all'
  source?: 'sitemap' | 'manual'
  search?: string
  page?: number
  limit?: number
  sort?: string
}

export function useSitePages(
  filters: SitePageFilters = {},
  options?: { placeholderData?: boolean; enabled?: boolean },
) {
  return useQuery({
    queryKey: ['site-pages', filters],
    enabled: options?.enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetSitePagesResponse>>('/api/site-pages/get', {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 20,
          sort: filters.sort,
          projectId: filters.projectId,
          groupId: filters.groupId,
          withoutGroup: filters.withoutGroup === undefined ? undefined : String(filters.withoutGroup),
          neverAudited: filters.neverAudited === undefined ? undefined : String(filters.neverAudited),
          archived: filters.archived,
          source: filters.source,
          search: filters.search,
        },
      })
      return data.data
    },
    placeholderData: options?.placeholderData === false ? undefined : previousData => previousData,
  })
}

export function useSitePage(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['site-page', id],
    enabled: Boolean(id) && enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<SitePageDetailDTO>>('/api/site-pages/one', {
        params: { id },
      })
      return data.data
    },
  })
}

export function useSitePageCockpit(
  sitePageId: string | undefined,
  period: GscPeriod,
  comparePeriod?: GscPeriod,
  enabled = true,
) {
  return useQuery({
    queryKey: ['site-page-cockpit', sitePageId, period, comparePeriod],
    enabled: Boolean(sitePageId) && enabled,
    refetchOnWindowFocus: false,
    placeholderData: prev => prev,
    queryFn: async () => {
      const { data } = await api.get<Envelope<SitePageCockpitResponse>>('/api/site-pages/cockpit', {
        params: {
          sitePageId,
          period,
          comparePeriod,
        },
      })
      return data.data
    },
  })
}

export function useSitePageSnapshots(sitePageId: string | undefined, open = true) {
  return useQuery({
    queryKey: ['site-page-snapshots', sitePageId],
    enabled: Boolean(sitePageId) && open,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetSitePageSnapshotsResponse>>(
        '/api/site-pages/snapshots',
        { params: { sitePageId, page: 1, limit: 50 } },
      )
      return data.data
    },
  })
}

export function useCreateSitePage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateSitePagePayload) => {
      const { data } = await api.post<Envelope<SitePageDTO>>('/api/site-pages/create', payload)
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useEditSitePage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditSitePagePayload) => {
      const { data } = await api.post<Envelope<SitePageDTO>>('/api/site-pages/edit', payload)
      return data.data
    },
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ['site-pages'] })
      qc.invalidateQueries({ queryKey: ['site-page', row.id] })
    },
  })
}

export function useRemoveSitePages() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/site-pages/remove', { ids })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useImportSitemap() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      projectId: string
      sitemapUrl?: string
      groupIds?: string[]
    }) => {
      const { data } = await api.post<Envelope<SitemapImportJobDTO>>(
        '/api/site-pages/import-sitemap',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useSitemapImportJob(id: string | undefined, enabled = false) {
  return useQuery({
    queryKey: ['sitemap-import-job', id],
    enabled: Boolean(id) && enabled,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'pending' || status === 'running' ? 2000 : false
    },
    queryFn: async () => {
      const { data } = await api.get<Envelope<SitemapImportJobDTO>>('/api/site-pages/import-job', {
        params: { id },
      })
      return data.data
    },
  })
}

export function useImportSitePageUrls() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      projectId: string
      urls: string[]
      groupIds?: string[]
    }) => {
      const { data } = await api.post<Envelope<{ imported: number; skipped: number }>>(
        '/api/site-pages/import-urls',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useAuditSitePages() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await api.post<Envelope<{ queued: number }>>('/api/site-pages/audit', { ids })
      return data.data
    },
    onMutate: (ids) => {
      markSitePagesAuditing(qc, ids)
    },
    onError: (_err, ids) => {
      clearSitePageAuditing(qc, ids)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['site-pages'] })
      void qc.invalidateQueries({ queryKey: ['site-page'] })
    },
  })
}

const REF_SYNC_PENDING_KEY = ['site-page-ref-sync-pending'] as const
const REF_SYNC_TIMEOUT_MS = 180_000
const REF_SYNC_POLL_MS = 2500

export type SitePageRefSyncPending = Record<string, { startedAt: number }>

export function useSitePageRefSyncPending(): SitePageRefSyncPending {
  const { data } = useQuery({
    queryKey: REF_SYNC_PENDING_KEY,
    queryFn: async (): Promise<SitePageRefSyncPending> => ({}),
    staleTime: Infinity,
    gcTime: Infinity,
    initialData: {},
  })
  return data
}

export function useIsSitePageRefSyncing(id: string | undefined): boolean {
  const pending = useSitePageRefSyncPending()
  return Boolean(id && pending[id])
}

function referenceSyncedAtMs(page: SitePageDetailDTO): number {
  const meta = page.reference?.metaSyncedAt ? new Date(page.reference.metaSyncedAt).getTime() : 0
  const text = page.reference?.textSyncedAt ? new Date(page.reference.textSyncedAt).getTime() : 0
  return Math.max(meta, text)
}

/** Polls pending reference-sync ids until syncedAt advances. */
export function useSitePageRefSyncWatcher() {
  const qc = useQueryClient()
  const pending = useSitePageRefSyncPending()
  const ids = Object.keys(pending).sort()

  useQuery({
    queryKey: ['site-page-ref-sync-watch', ids],
    enabled: ids.length > 0,
    refetchInterval: REF_SYNC_POLL_MS,
    queryFn: async () => {
      const pages: SitePageDetailDTO[] = []
      for (const id of ids) {
        const { data } = await api.get<Envelope<SitePageDetailDTO>>('/api/site-pages/one', {
          params: { id },
        })
        pages.push(data.data)
        qc.setQueryData(['site-page', id], data.data)
      }

      const current = qc.getQueryData<SitePageRefSyncPending>(REF_SYNC_PENDING_KEY) ?? {}
      const next = { ...current }
      const now = Date.now()
      for (const id of ids) {
        const meta = current[id]
        if (!meta) continue
        const page = pages.find(p => p.id === id)
        const syncedAt = page ? referenceSyncedAtMs(page) : 0
        const done = syncedAt >= meta.startedAt - 2000
        const timedOut = now - meta.startedAt > REF_SYNC_TIMEOUT_MS
        if (done || timedOut) delete next[id]
      }
      qc.setQueryData(REF_SYNC_PENDING_KEY, next)
      const remaining = Object.keys(next).length
      if (remaining === 0) {
        toast.success(i18n.t('page.sitePageDetail.reference.syncDone'), { id: 'site-page-ref-sync' })
      }
      else {
        toast.loading(i18n.t('page.sitePageDetail.reference.syncRunning', { count: remaining }), {
          id: 'site-page-ref-sync',
        })
      }
      return pages
    },
  })
}

export function useSyncSitePageReferences() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await api.post<Envelope<{ queued: number }>>(
        '/api/site-pages/sync-reference',
        { ids },
      )
      return data.data
    },
    onMutate: (ids) => {
      const prev = qc.getQueryData<SitePageRefSyncPending>(REF_SYNC_PENDING_KEY) ?? {}
      const next = { ...prev }
      const startedAt = Date.now()
      for (const id of ids) next[id] = { startedAt }
      qc.setQueryData(REF_SYNC_PENDING_KEY, next)
      toast.loading(i18n.t('page.sitePageDetail.reference.syncRunning', { count: Object.keys(next).length }), {
        id: 'site-page-ref-sync',
      })
    },
    onError: (_err, ids) => {
      const prev = qc.getQueryData<SitePageRefSyncPending>(REF_SYNC_PENDING_KEY) ?? {}
      const next = { ...prev }
      for (const id of ids) delete next[id]
      qc.setQueryData(REF_SYNC_PENDING_KEY, next)
      if (Object.keys(next).length === 0) toast.dismiss('site-page-ref-sync')
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['site-page'] })
    },
  })
}

export function useAssignSitePageGroups() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      ids: string[]
      groupIds: string[]
      mode: 'add' | 'set' | 'remove'
    }) => {
      const { data } = await api.post<Envelope<{ updated: number }>>(
        '/api/site-pages/assign-groups',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-pages'] })
      qc.invalidateQueries({ queryKey: ['site-page'] })
    },
  })
}

export function useArchiveSitePages() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await api.post<Envelope<{ archived: number }>>('/api/site-pages/archive', { ids })
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-pages'] })
      qc.invalidateQueries({ queryKey: ['site-page'] })
    },
  })
}

export function useRestoreSitePages() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await api.post<Envelope<{ restored: number }>>('/api/site-pages/restore', { ids })
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-pages'] })
      qc.invalidateQueries({ queryKey: ['site-page'] })
    },
  })
}

export function useCreateSitePageKeyword() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateSitePageKeywordPayload) => {
      const { data } = await api.post<Envelope<SitePageKeywordDTO>>(
        '/api/site-pages/keywords/create',
        payload,
      )
      return data.data
    },
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ['site-page', row.sitePageId] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
      qc.invalidateQueries({ queryKey: ['keywords'] })
    },
  })
}

export function useRemoveSitePageKeywords() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/site-pages/keywords/remove', { ids })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-page'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
      qc.invalidateQueries({ queryKey: ['keywords'] })
    },
  })
}
