import { useMutation, useQuery } from '@tanstack/react-query'
import type { CreateLinkDiscoverPayload, LinkDiscoverJobDTO } from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export function useCreateLinkDiscover() {
  return useMutation({
    mutationFn: async (payload: CreateLinkDiscoverPayload) => {
      const { data } = await api.post<Envelope<LinkDiscoverJobDTO>>(
        '/api/link-discovers/create',
        payload,
      )
      return data.data
    },
  })
}

export function useLinkDiscover(jobId: string | undefined) {
  return useQuery({
    queryKey: ['link-discover', jobId],
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'done' ? false : 2000
    },
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data } = await api.get<Envelope<LinkDiscoverJobDTO>>('/api/link-discovers/get', {
        params: { id: jobId },
      })
      return data.data
    },
  })
}
