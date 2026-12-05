import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreatePageGroupPayload,
  EditPageGroupPayload,
  GetPageGroupsResponse,
  PageGroupDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type PageGroupFilters = {
  projectId?: string
  search?: string
  page?: number
  limit?: number
  sort?: string
}

export function usePageGroups(
  filters: PageGroupFilters = {},
  options?: { placeholderData?: boolean; enabled?: boolean },
) {
  return useQuery({
    queryKey: ['page-groups', filters],
    enabled: options?.enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetPageGroupsResponse>>(
        '/api/page-groups/get',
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

export function useCreatePageGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreatePageGroupPayload) => {
      const { data } = await api.post<Envelope<PageGroupDTO>>(
        '/api/page-groups/create',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['page-groups'] })
    },
  })
}

export function useEditPageGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditPageGroupPayload) => {
      const { data } = await api.post<Envelope<PageGroupDTO>>(
        '/api/page-groups/edit',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['page-groups'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
      qc.invalidateQueries({ queryKey: ['site-page'] })
    },
  })
}

export function useRemovePageGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/page-groups/remove', { ids })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['page-groups'] })
      qc.invalidateQueries({ queryKey: ['site-pages'] })
    },
  })
}
