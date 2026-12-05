import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  AttachDriveAttachmentPayload,
  BindDrivePayload,
  BindDriveResponse,
  DetachDriveAttachmentsPayload,
  DriveAttachmentDTO,
  EnsureDriveTreePayload,
  EnsureDriveTreeResponse,
  GenerateDriveTemplatesQuery,
  GenerateDriveTemplatesResponse,
  GetDriveAttachmentsQuery,
  GetDriveAttachmentsResponse,
  GetDriveListResponse,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export function useDriveList(projectId: string | undefined, parentId?: string) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['drive-list', projectId, parentId ?? null],
    enabled: Boolean(projectId),
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetDriveListResponse>>('/api/drive/list', {
        params: {
          projectId,
          parentId: parentId || undefined,
        },
      })
      const result = data.data
      if (result.autoProvisioned) {
        void qc.invalidateQueries({ queryKey: ['projects'] })
      }
      return result
    },
  })
}

export function useBindDrive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: BindDrivePayload) => {
      const { data } = await api.post<Envelope<BindDriveResponse>>('/api/drive/bind', payload)
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['projects'] })
      void qc.invalidateQueries({ queryKey: ['drive-list'] })
    },
  })
}

export function useEnsureDriveTree() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EnsureDriveTreePayload) => {
      const { data } = await api.post<Envelope<EnsureDriveTreeResponse>>(
        '/api/drive/ensure-tree',
        payload,
      )
      return data.data
    },
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['drive-list'] })
      if (result.autoProvisioned) {
        void qc.invalidateQueries({ queryKey: ['projects'] })
      }
    },
  })
}

export function useDriveAttachments(
  query: GetDriveAttachmentsQuery | undefined,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [
      'drive-attachments',
      query?.projectId,
      query?.entityType ?? null,
      query?.entityId ?? null,
      query?.role ?? null,
    ],
    enabled: Boolean(query?.projectId) && (options?.enabled ?? true),
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetDriveAttachmentsResponse>>(
        '/api/drive/attachments/get',
        { params: query },
      )
      return data.data
    },
  })
}

export function useAttachDriveAttachment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: AttachDriveAttachmentPayload) => {
      const { data } = await api.post<Envelope<DriveAttachmentDTO>>(
        '/api/drive/attachments/attach',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['drive-attachments'] })
    },
  })
}

export function useDetachDriveAttachments() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: DetachDriveAttachmentsPayload) => {
      const { data } = await api.post<Envelope<DriveAttachmentDTO[]>>(
        '/api/drive/attachments/detach',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['drive-attachments'] })
    },
  })
}

export function useGenerateDriveTemplates() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: GenerateDriveTemplatesQuery) => {
      const { data } = await api.post<Envelope<GenerateDriveTemplatesResponse>>(
        '/api/drive/generate-templates',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['drive-list'] })
      void qc.invalidateQueries({ queryKey: ['drive-attachments'] })
      void qc.invalidateQueries({ queryKey: ['site-page'] })
    },
  })
}
