import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateUserRolePayload,
  EditUserRolePayload,
  GetUserRolesResponse,
  UserRoleDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type UserRoleListParams = {
  page?: number
  limit?: number
  sort?: string
  search?: string
}

export function useUserRoles(params: UserRoleListParams = {}) {
  return useQuery({
    queryKey: ['user-roles', params],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetUserRolesResponse>>('/api/user-roles/get', {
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

export function useCreateUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateUserRolePayload) => {
      const { data } = await api.post<Envelope<UserRoleDTO>>('/api/user-roles/create', payload)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['user-roles'] }),
  })
}

export function useEditUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditUserRolePayload) => {
      const { data } = await api.post<Envelope<UserRoleDTO>>('/api/user-roles/edit', payload)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['user-roles'] }),
  })
}

export function useRemoveUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/user-roles/remove', { ids })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['user-roles'] }),
  })
}
