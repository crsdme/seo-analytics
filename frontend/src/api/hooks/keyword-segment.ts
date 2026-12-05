import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateKeywordSegmentPayload,
  EditKeywordSegmentPayload,
  GetKeywordSegmentsResponse,
  KeywordSegmentDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type KeywordSegmentFilters = {
  projectId?: string
  search?: string
  page?: number
  limit?: number
  sort?: string
}

export function useKeywordSegments(
  filters: KeywordSegmentFilters = {},
  options?: { placeholderData?: boolean; enabled?: boolean },
) {
  return useQuery({
    queryKey: ['keyword-segments', filters],
    enabled: options?.enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetKeywordSegmentsResponse>>(
        '/api/keyword-segments/get',
        {
          params: {
            page: filters.page ?? 1,
            limit: filters.limit ?? 20,
            sort: filters.sort,
            projectId: filters.projectId,
            search: filters.search,
          },
        },
      )
      return data.data
    },
    placeholderData: options?.placeholderData === false ? undefined : previousData => previousData,
  })
}

export function useCreateKeywordSegment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateKeywordSegmentPayload) => {
      const { data } = await api.post<Envelope<KeywordSegmentDTO>>(
        '/api/keyword-segments/create',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keyword-segments'] })
    },
  })
}

export function useEditKeywordSegment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditKeywordSegmentPayload) => {
      const { data } = await api.post<Envelope<KeywordSegmentDTO>>(
        '/api/keyword-segments/edit',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keyword-segments'] })
      qc.invalidateQueries({ queryKey: ['keywords'] })
    },
  })
}

export function useRemoveKeywordSegment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/keyword-segments/remove', { ids })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keyword-segments'] })
      qc.invalidateQueries({ queryKey: ['keywords'] })
    },
  })
}
