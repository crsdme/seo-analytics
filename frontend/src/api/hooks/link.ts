import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateLinkPayload,
  EditLinkPayload,
  GetLinkChecksResponse,
  GetLinksResponse,
  GetSerpInspectionsResponse,
  ImportLinksResponse,
  LinkDTO,
  LinksSummaryResponse,
  LinkStatus,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type LinkFilters = {
  projectId?: string
  categoryId?: string
  status?: LinkStatus
  search?: string
  page?: number
  limit?: number
  sort?: string
}

export function useLinks(filters: LinkFilters = {}, options?: { placeholderData?: boolean }) {
  return useQuery({
    queryKey: ['links', filters],
    // Poll while HTML or donor SERP index checks are in flight
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? []
      const checking = items.some(
        item => item.status === 'checking' || item.serpIndexStatus === 'checking',
      )
      return checking ? 4000 : false
    },
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetLinksResponse>>('/api/links/get', {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 20,
          sort: filters.sort,
          projectId: filters.projectId,
          categoryId: filters.categoryId,
          status: filters.status,
          search: filters.search,
        },
      })
      return data.data
    },
    placeholderData: options?.placeholderData === false ? undefined : previousData => previousData,
  })
}

export function useLinksSummary(filters: { period?: '7d' | '30d'; projectId?: string } = {}) {
  return useQuery({
    queryKey: ['links-summary', filters],
    refetchOnWindowFocus: false,
    // Keep badges in sync with the table while HTML checks are running
    refetchInterval: (query) => {
      const checking = query.state.data?.checking ?? 0
      return checking > 0 ? 4000 : false
    },
    queryFn: async () => {
      const { data } = await api.get<Envelope<LinksSummaryResponse>>('/api/links/summary', {
        params: {
          period: filters.period ?? '7d',
          projectId: filters.projectId,
        },
      })
      return data.data
    },
  })
}

export function useLinkChecks(linkId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['link-checks', linkId],
    enabled: Boolean(linkId) && enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetLinkChecksResponse>>('/api/links/checks', {
        params: { linkId, page: 1, limit: 50 },
      })
      return data.data
    },
  })
}

export function useSerpInspections(linkId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['serp-inspections', linkId],
    enabled: Boolean(linkId) && enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetSerpInspectionsResponse>>('/api/links/serp-inspections', {
        params: { linkId, page: 1, limit: 50 },
      })
      return data.data
    },
  })
}

export function useCreateLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateLinkPayload) => {
      const { data } = await api.post<Envelope<LinkDTO>>('/api/links/create', payload)
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['links'] })
      qc.invalidateQueries({ queryKey: ['links-summary'] })
    },
  })
}

export function useEditLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditLinkPayload) => {
      const { data } = await api.post<Envelope<LinkDTO>>('/api/links/edit', payload)
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['links'] })
      qc.invalidateQueries({ queryKey: ['links-summary'] })
    },
  })
}

export function useRemoveLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/links/remove', { ids })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['links'] })
      qc.invalidateQueries({ queryKey: ['links-summary'] })
    },
  })
}

export function useCheckLinks() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await api.post('/api/links/check', { ids })
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['links'] })
      qc.invalidateQueries({ queryKey: ['links-summary'] })
    },
  })
}

export function useSerpIndexLinks() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await api.post('/api/links/serp-index', { ids })
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['links'] })
      qc.invalidateQueries({ queryKey: ['serp-inspections'] })
    },
  })
}

export function useImportLinks() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { projectId?: string; csv?: string; file?: File }) => {
      if (payload.file) {
        const form = new FormData()
        form.append('file', payload.file)
        if (payload.projectId) form.append('projectId', payload.projectId)
        const { data } = await api.post<Envelope<ImportLinksResponse>>('/api/links/import', form)
        return data.data
      }
      const { data } = await api.post<Envelope<ImportLinksResponse>>('/api/links/import', {
        projectId: payload.projectId,
        csv: payload.csv,
      })
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['links'] })
      qc.invalidateQueries({ queryKey: ['links-summary'] })
    },
  })
}

export function useImportLinksSheet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { projectId?: string; spreadsheetUrl: string; range?: string }) => {
      const { data } = await api.post<Envelope<ImportLinksResponse>>('/api/links/import-sheet', {
        projectId: payload.projectId,
        spreadsheetUrl: payload.spreadsheetUrl,
        range: payload.range || undefined,
      })
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['links'] })
      qc.invalidateQueries({ queryKey: ['links-summary'] })
    },
  })
}

function triggerBlobDownload(data: BlobPart, filename: string, type: string) {
  const blob = new Blob([data], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export async function downloadLinksWorkbook(filters: LinkFilters & { ids?: string[] } = {}) {
  const { data } = await api.get<ArrayBuffer>('/api/links/export', {
    params: {
      projectId: filters.projectId,
      categoryId: filters.categoryId,
      status: filters.status,
      search: filters.search,
      sort: filters.sort,
      ids: filters.ids?.join(','),
      limit: 5000,
    },
    responseType: 'arraybuffer',
  })
  triggerBlobDownload(
    data,
    'links.xlsx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
}

export async function downloadLinksTemplate() {
  const { data } = await api.get<ArrayBuffer>('/api/links/template', {
    responseType: 'arraybuffer',
  })
  triggerBlobDownload(
    data,
    'links-template.xlsx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
}
