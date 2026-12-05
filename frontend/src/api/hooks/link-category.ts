import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateLinkCategoryPayload,
  EditLinkCategoryPayload,
  GetLinkCategoriesResponse,
  LinkCategoryDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type LinkCategoryFilters = {
  projectId?: string
  search?: string
  page?: number
  limit?: number
  sort?: string
}

export function useLinkCategories(
  filters: LinkCategoryFilters = {},
  options?: { placeholderData?: boolean },
) {
  return useQuery({
    queryKey: ['link-categories', filters],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetLinkCategoriesResponse>>(
        '/api/link-categories/get',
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

export function useCreateLinkCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateLinkCategoryPayload) => {
      const { data } = await api.post<Envelope<LinkCategoryDTO>>(
        '/api/link-categories/create',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['link-categories'] })
    },
  })
}

export function useEditLinkCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditLinkCategoryPayload) => {
      const { data } = await api.post<Envelope<LinkCategoryDTO>>(
        '/api/link-categories/edit',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['link-categories'] })
    },
  })
}

export function useRemoveLinkCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/link-categories/remove', { ids })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['link-categories'] }),
  })
}
