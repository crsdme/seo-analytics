import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  GaOverviewResponse,
  GaPeriod,
  GaSyncStatusResponse,
} from '@seo/shared'
import { dismissGoogleAuthExpiredToast } from '@/utils/google-auth-toast'
import { api } from '../client'

type Envelope<T> = { data: T }

export type GaOverviewFilters = {
  projectId: string | undefined
  period: GaPeriod
  comparePeriod?: GaPeriod
  page?: number
  limit?: number
  search?: string
  sort?: string
}

export function useGaOverview(filters: GaOverviewFilters) {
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
    queryKey: ['ga-overview', projectId, period, comparePeriod, page, limit, search, sort],
    enabled: Boolean(projectId),
    refetchOnWindowFocus: false,
    placeholderData: prev => prev,
    queryFn: async () => {
      const { data } = await api.get<Envelope<GaOverviewResponse>>('/api/analytics/overview', {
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

export function useGaSyncStatus(
  projectId: string | undefined,
  period: GaPeriod,
  watching: boolean,
) {
  return useQuery({
    queryKey: ['ga-sync-status', projectId, period],
    enabled: Boolean(projectId) && watching,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'waiting' || status === 'active' ? 2000 : false
    },
    queryFn: async () => {
      const { data } = await api.get<Envelope<GaSyncStatusResponse>>('/api/analytics/sync-status', {
        params: { projectId, period },
      })
      return data.data
    },
  })
}

export function useSyncGa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { projectId: string; period: GaPeriod }) => {
      const { data } = await api.post('/api/analytics/sync', payload)
      return data.data as { enqueued: boolean; projectId: string; period: GaPeriod }
    },
    onSuccess: (_data, vars) => {
      dismissGoogleAuthExpiredToast()
      // Clear previous failedReason so auth-expired banner/toast cannot stick on stale cache.
      qc.setQueryData<GaSyncStatusResponse>(
        ['ga-sync-status', vars.projectId, vars.period],
        {
          projectId: vars.projectId,
          period: vars.period,
          status: 'waiting',
          finishedAt: null,
          error: null,
        },
      )
      qc.invalidateQueries({ queryKey: ['ga-sync-status', vars.projectId, vars.period] })
      qc.invalidateQueries({ queryKey: ['ga-overview', vars.projectId] })
      qc.invalidateQueries({ queryKey: ['site-page-cockpit'] })
    },
  })
}
