import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateTextDocumentPayload,
  EnsureTextDocumentPayload,
  ImportTextUrlPayload,
  InternalLinkSuggestion,
  PushTextDocumentDrivePayload,
  PushTextDrivePayload,
  PushTextDriveResponse,
  RestoreTextRevisionPayload,
  SaveTextDocumentPayload,
  SaveTextDraftPayload,
  SuggestInternalLinksPayload,
  TextCheckPayload,
  TextCheckReport,
  TextDocumentDTO,
  TextDocumentListItem,
  TextDocumentRevisionDTO,
  TextDraftDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export function useTextCheck() {
  return useMutation({
    mutationFn: async (payload: TextCheckPayload) => {
      const { data } = await api.post<Envelope<TextCheckReport>>('/api/text/check', payload)
      return data.data
    },
  })
}

export function useTextDraft(sitePageId: string | undefined) {
  return useQuery({
    queryKey: ['text-draft', sitePageId],
    enabled: Boolean(sitePageId),
    queryFn: async () => {
      const { data } = await api.get<Envelope<TextDraftDTO>>('/api/text/draft', {
        params: { sitePageId },
      })
      return data.data
    },
  })
}

export function useSaveTextDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: SaveTextDraftPayload) => {
      const { data } = await api.post<Envelope<TextDraftDTO>>('/api/text/draft', payload)
      return data.data
    },
    onSuccess: (dto) => {
      qc.setQueryData(['text-draft', dto.sitePageId], dto)
    },
  })
}

export function usePushTextDrive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: PushTextDrivePayload) => {
      const { data } = await api.post<Envelope<PushTextDriveResponse>>(
        '/api/text/push-drive',
        payload,
      )
      return data.data
    },
    onSuccess: (_res, vars) => {
      void qc.invalidateQueries({ queryKey: ['text-draft', vars.sitePageId] })
      void qc.invalidateQueries({ queryKey: ['site-page', vars.sitePageId] })
      void qc.invalidateQueries({ queryKey: ['drive'] })
    },
  })
}

export function useTextDocuments(projectId: string | undefined) {
  return useQuery({
    queryKey: ['text-documents', projectId],
    enabled: Boolean(projectId),
    queryFn: async () => {
      const { data } = await api.get<Envelope<{ items: TextDocumentListItem[] }>>(
        '/api/text/documents',
        { params: { projectId } },
      )
      return data.data.items
    },
  })
}

export function useTextDocument(id: string | undefined) {
  return useQuery({
    queryKey: ['text-document', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data } = await api.get<Envelope<TextDocumentDTO>>('/api/text/document', {
        params: { id },
      })
      return data.data
    },
  })
}

export function useCreateTextDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateTextDocumentPayload) => {
      const { data } = await api.post<Envelope<TextDocumentDTO>>(
        '/api/text/documents/create',
        payload,
      )
      return data.data
    },
    onSuccess: (doc) => {
      void qc.invalidateQueries({ queryKey: ['text-documents', doc.projectId] })
      qc.setQueryData(['text-document', doc.id], doc)
    },
  })
}

export function useEnsureTextDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EnsureTextDocumentPayload) => {
      const { data } = await api.post<Envelope<TextDocumentDTO>>(
        '/api/text/documents/ensure',
        payload,
      )
      return data.data
    },
    onSuccess: (doc) => {
      void qc.invalidateQueries({ queryKey: ['text-documents', doc.projectId] })
      qc.setQueryData(['text-document', doc.id], doc)
    },
  })
}

export function useSaveTextDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: SaveTextDocumentPayload) => {
      const { data } = await api.post<Envelope<TextDocumentDTO>>(
        '/api/text/documents/save',
        payload,
      )
      return data.data
    },
    onSuccess: (doc) => {
      qc.setQueryData(['text-document', doc.id], doc)
      void qc.invalidateQueries({ queryKey: ['text-documents', doc.projectId] })
      void qc.invalidateQueries({ queryKey: ['text-revisions', doc.id] })
    },
  })
}

export function useTextRevisions(documentId: string | undefined) {
  return useQuery({
    queryKey: ['text-revisions', documentId],
    enabled: Boolean(documentId),
    queryFn: async () => {
      const { data } = await api.get<Envelope<{ items: TextDocumentRevisionDTO[] }>>(
        '/api/text/revisions',
        { params: { documentId } },
      )
      return data.data.items
    },
  })
}

export function useRestoreTextRevision() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: RestoreTextRevisionPayload) => {
      const { data } = await api.post<Envelope<TextDocumentDTO>>(
        '/api/text/revisions/restore',
        payload,
      )
      return data.data
    },
    onSuccess: (doc) => {
      qc.setQueryData(['text-document', doc.id], doc)
      void qc.invalidateQueries({ queryKey: ['text-revisions', doc.id] })
    },
  })
}

export function useImportTextUrl() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: ImportTextUrlPayload) => {
      const { data } = await api.post<
        Envelope<{ document: TextDocumentDTO; sourceId: string; status: string }>
      >('/api/text/import-url', payload)
      return data.data
    },
    onSuccess: (res) => {
      qc.setQueryData(['text-document', res.document.id], res.document)
    },
  })
}

export function useSuggestInternalLinks() {
  return useMutation({
    mutationFn: async (payload: SuggestInternalLinksPayload) => {
      const { data } = await api.post<Envelope<{ items: InternalLinkSuggestion[] }>>(
        '/api/text/suggest-links',
        payload,
      )
      return data.data.items
    },
  })
}

export function usePushTextDocumentDrive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: PushTextDocumentDrivePayload) => {
      const { data } = await api.post<
        Envelope<{
          documentId: string
          driveFileId: string
          url: string | null
          created: boolean
          document: TextDocumentDTO
        }>
      >('/api/text/documents/push-drive', payload)
      return data.data
    },
    onSuccess: (res) => {
      qc.setQueryData(['text-document', res.document.id], res.document)
    },
  })
}
