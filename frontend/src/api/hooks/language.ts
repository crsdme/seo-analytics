import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateLanguagePayload,
  EditLanguagePayload,
  GetLanguagesResponse,
  LanguageDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type LanguageListParams = {
  page?: number
  limit?: number
  sort?: string
  search?: string
}

export function useLanguages(params: LanguageListParams = {}) {
  return useQuery({
    queryKey: ['languages', params],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetLanguagesResponse>>('/api/languages/get', {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 20,
          sort: params.sort,
          search: params.search,
        },
      })
      return data.data
    },
    placeholderData: previousData => previousData,
  })
}

export function useCreateLanguage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateLanguagePayload) => {
      const { data } = await api.post<Envelope<LanguageDTO>>('/api/languages/create', payload)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['languages'] }),
  })
}

export function useEditLanguage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditLanguagePayload) => {
      const { data } = await api.post<Envelope<LanguageDTO>>('/api/languages/edit', payload)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['languages'] }),
  })
}

export function useRemoveLanguage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/languages/remove', { ids })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['languages'] }),
  })
}
