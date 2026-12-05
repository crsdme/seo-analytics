import { useMutation, useQuery } from '@tanstack/react-query'
import type { CreateIndexCheckPayload, IndexCheckJobDTO } from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export function useCreateIndexCheck() {
  return useMutation({
    mutationFn: async (payload: CreateIndexCheckPayload) => {
      const { data } = await api.post<Envelope<IndexCheckJobDTO>>(
        '/api/index-checks/create',
        payload,
      )
      return data.data
    },
  })
}

export function useIndexCheck(jobId: string | undefined) {
  return useQuery({
    queryKey: ['index-check', jobId],
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'running' ? 2000 : false
    },
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data } = await api.get<Envelope<IndexCheckJobDTO>>('/api/index-checks/get', {
        params: { id: jobId },
      })
      return data.data
    },
  })
}

export function usePauseIndexCheck() {
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post<Envelope<IndexCheckJobDTO>>('/api/index-checks/pause', { id })
      return data.data
    },
  })
}

export function useResumeIndexCheck() {
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post<Envelope<IndexCheckJobDTO>>('/api/index-checks/resume', { id })
      return data.data
    },
  })
}
