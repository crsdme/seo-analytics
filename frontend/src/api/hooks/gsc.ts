import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  GscOverviewResponse,
  GscPeriod,
  GscSyncStatusResponse,
} from '@seo/shared'
import { dismissGoogleAuthExpiredToast } from '@/utils/google-auth-toast'
import { api } from '../client'

type Envelope<T> = { data: T }

export type GscOverviewFilters = {
  projectId: string | undefined
  period: GscPeriod
  comparePeriod?: GscPeriod
  page?: number
  limit?: number
  search?: string
  sort?: string
}

export function useGscOverview(filters: GscOverviewFilters) {
  const {
    projectId,
    period,
    comparePeriod,
    page = 1,
    limit = 20,
    search,
    sort,
  } = filters

  return useQuery({
    queryKey: ['gsc-overview', projectId, period, comparePeriod, page, limit, search, sort],
    enabled: Boolean(projectId),
    refetchOnWindowFocus: false,
    placeholderData: prev => prev,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GscOverviewResponse>>('/api/gsc/overview', {
        params: {
          projectId,
          period,
          comparePeriod,
          page,
          limit,
          search: search || undefined,
          sort: sort || undefined,
        },
      })
      return data.data
    },
  })
}

export function useGscSyncStatus(
  projectId: string | undefined,
  period: GscPeriod,
  watching: boolean,
) {
  return useQuery({
    queryKey: ['gsc-sync-status', projectId, period],
    enabled: Boolean(projectId) && watching,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'waiting' || status === 'active' ? 2000 : false
    },
    queryFn: async () => {
      const { data } = await api.get<Envelope<GscSyncStatusResponse>>('/api/gsc/sync-status', {
        params: { projectId, period },
      })
      return data.data
    },
  })
}

export function useSyncGsc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { projectId: string; period: GscPeriod }) => {
      const { data } = await api.post('/api/gsc/sync', payload)
      return data.data as { enqueued: boolean; projectId: string; period: GscPeriod }
    },
    onSuccess: (_data, vars) => {
      dismissGoogleAuthExpiredToast()
      // Clear previous failedReason so auth-expired banner/toast cannot stick on stale cache.
      qc.setQueryData<GscSyncStatusResponse>(
        ['gsc-sync-status', vars.projectId, vars.period],
        {
          projectId: vars.projectId,
          period: vars.period,
          status: 'waiting',
          finishedAt: null,
          error: null,
        },
      )
      qc.invalidateQueries({ queryKey: ['gsc-sync-status', vars.projectId, vars.period] })
      qc.invalidateQueries({ queryKey: ['gsc-overview', vars.projectId] })
      qc.invalidateQueries({ queryKey: ['site-page-cockpit'] })
    },
  })
}
