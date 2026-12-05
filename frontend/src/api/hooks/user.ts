import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateUserPayload,
  EditUserPayload,
  GetUsersResponse,
  UserDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type UserListParams = {
  page?: number
  limit?: number
  sort?: string
  search?: string
  roleId?: string
}

export function useUsers(params: UserListParams = {}) {
  return useQuery({
    queryKey: ['users', params],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetUsersResponse>>('/api/users/get', {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 20,
          sort: params.sort,
          search: params.search,
          roleId: params.roleId,
        },
      })
      return data.data
    },
    placeholderData: previousData => previousData,
  })
}

export function useCreateUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateUserPayload) => {
      const { data } = await api.post<Envelope<UserDTO>>('/api/users/create', payload)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useEditUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditUserPayload) => {
      const { data } = await api.post<Envelope<UserDTO>>('/api/users/edit', payload)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useRemoveUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/users/remove', { ids })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })
}
