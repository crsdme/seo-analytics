import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AuthUserDTO, LoginPayload } from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { status: string; code: number; message: string; data: T }

export function useMe(enabled = true) {
  return useQuery({
    queryKey: ['auth', 'me'],
    enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<{ user: AuthUserDTO }>>('/api/auth/me')
      return data.data.user
    },
    retry: false,
  })
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: LoginPayload) => {
      const { data } = await api.post<Envelope<{ user: AuthUserDTO }>>('/api/auth/login', payload)
      return data.data.user
    },
    onSuccess: (user) => {
      qc.setQueryData(['auth', 'me'], user)
    },
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await api.post('/api/auth/logout')
    },
    onSuccess: () => {
      qc.setQueryData(['auth', 'me'], null)
      qc.clear()
    },
  })
}
