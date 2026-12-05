import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AttachKeywordPagesPayload,
  CreateKeywordPayload,
  DetachKeywordPagesPayload,
  EditKeywordPayload,
  GetKeywordsResponse,
  ImportKeywordsResponse,
  KeywordDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type KeywordFilters = {
  projectId?: string
  search?: string
  segmentId?: string
  withoutSegment?: boolean
  locale?: string
  unattached?: boolean
  page?: number
  limit?: number
  sort?: string
}

export function useKeywords(
  filters: KeywordFilters = {},
  options?: { placeholderData?: boolean; enabled?: boolean },
) {
  return useQuery({
    queryKey: ['keywords', filters],
    enabled: options?.enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetKeywordsResponse>>('/api/keywords/get', {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 20,
          sort: filters.sort,
          projectId: filters.projectId,
          search: filters.search,
          segmentId: filters.segmentId,
          withoutSegment: filters.withoutSegment === undefined ? undefined : String(filters.withoutSegment),
          locale: filters.locale,
          unattached: filters.unattached === undefined ? undefined : String(filters.unattached),
        },
      })
      return data.data
    },
    placeholderData: options?.placeholderData === false ? undefined : previousData => previousData,
  })
}

export function useCreateKeyword() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateKeywordPayload) => {
      const { data } = await api.post<Envelope<KeywordDTO>>('/api/keywords/create', payload)
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keywords'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useEditKeyword() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditKeywordPayload) => {
      const { data } = await api.post<Envelope<KeywordDTO>>('/api/keywords/edit', payload)
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keywords'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useRemoveKeywords() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/keywords/remove', { ids })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keywords'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useAttachKeywordPages() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: AttachKeywordPagesPayload) => {
      const { data } = await api.post<Envelope<{ attached: number }>>('/api/keywords/attach', payload)
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keywords'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useDetachKeywordPages() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: DetachKeywordPagesPayload) => {
      const { data } = await api.post<Envelope<{ detached: number }>>('/api/keywords/detach', payload)
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keywords'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useImportKeywords() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { projectId?: string; csv?: string; file?: File }) => {
      if (payload.file) {
        const form = new FormData()
        form.append('file', payload.file)
        if (payload.projectId) form.append('projectId', payload.projectId)
        const { data } = await api.post<Envelope<ImportKeywordsResponse>>('/api/keywords/import', form)
        return data.data
      }
      const { data } = await api.post<Envelope<ImportKeywordsResponse>>('/api/keywords/import', {
        projectId: payload.projectId,
        csv: payload.csv,
      })
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keywords'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}

export function useImportKeywordsSheet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { projectId?: string; spreadsheetUrl: string; range?: string }) => {
      const { data } = await api.post<Envelope<ImportKeywordsResponse>>('/api/keywords/import-sheet', {
        projectId: payload.projectId,
        spreadsheetUrl: payload.spreadsheetUrl,
        range: payload.range || undefined,
      })
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keywords'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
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

export async function downloadKeywordsWorkbook(filters: KeywordFilters & { ids?: string[] } = {}) {
  const { data } = await api.get<ArrayBuffer>('/api/keywords/export', {
    params: {
      projectId: filters.projectId,
      search: filters.search,
      segmentId: filters.segmentId,
      withoutSegment: filters.withoutSegment === undefined ? undefined : String(filters.withoutSegment),
      locale: filters.locale,
      unattached: filters.unattached === undefined ? undefined : String(filters.unattached),
      sort: filters.sort,
      ids: filters.ids?.join(','),
      limit: 20000,
    },
    responseType: 'arraybuffer',
  })
  triggerBlobDownload(
    data,
    'keywords.xlsx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
}

export async function downloadKeywordsTemplate() {
  const { data } = await api.get<ArrayBuffer>('/api/keywords/template', {
    responseType: 'arraybuffer',
  })
  triggerBlobDownload(
    data,
    'keywords-template.xlsx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
}
