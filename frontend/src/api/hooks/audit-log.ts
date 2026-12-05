import { useQuery } from '@tanstack/react-query'
import type { GetAuditLogsResponse } from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type AuditLogListParams = {
  page?: number
  limit?: number
  sort?: string
  search?: string
  resourceType?: string
  action?: string
}

export function useAuditLogs(params: AuditLogListParams = {}) {
  return useQuery({
    queryKey: ['audit-logs', params],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetAuditLogsResponse>>('/api/audit-logs/get', {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 20,
          sort: params.sort,
          search: params.search,
          resourceType: params.resourceType,
          action: params.action,
        },
      })
      return data.data
    },
    placeholderData: previousData => previousData,
  })
}
