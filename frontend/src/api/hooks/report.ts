import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateReportPayload,
  GetReportsResponse,
  ReportDTO,
  ReportPeriod,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export function useReports(
  filters: { projectId?: string; page?: number; limit?: number },
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  return useQuery({
    queryKey: ['reports', filters],
    enabled: options?.enabled ?? Boolean(filters.projectId),
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetReportsResponse>>('/api/reports/get', {
        params: {
          projectId: filters.projectId,
          page: filters.page ?? 1,
          limit: filters.limit ?? 20,
        },
      })
      return data.data
    },
    refetchInterval: options?.refetchInterval,
  })
}

export function useReport(
  id: string | undefined,
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  return useQuery({
    queryKey: ['report', id],
    enabled: (options?.enabled ?? true) && Boolean(id),
    queryFn: async () => {
      const { data } = await api.get<Envelope<ReportDTO>>('/api/reports/one', {
        params: { id },
      })
      return data.data
    },
    refetchInterval: options?.refetchInterval,
  })
}

export function useCreateReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateReportPayload) => {
      const { data } = await api.post<Envelope<ReportDTO>>('/api/reports/create', payload)
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reports'] })
    },
  })
}

export function useRemoveReports() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await api.post<Envelope<ReportDTO[]>>('/api/reports/remove', { ids })
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reports'] })
      void qc.invalidateQueries({ queryKey: ['report'] })
    },
  })
}

export function usePublishReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post<Envelope<ReportDTO>>('/api/reports/publish', { id })
      return data.data
    },
    onSuccess: (row) => {
      void qc.invalidateQueries({ queryKey: ['reports'] })
      void qc.invalidateQueries({ queryKey: ['report', row.id] })
    },
  })
}

export function useRefreshReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post<Envelope<ReportDTO>>('/api/reports/refresh', { id })
      return data.data
    },
    onSuccess: (row) => {
      void qc.invalidateQueries({ queryKey: ['reports'] })
      void qc.invalidateQueries({ queryKey: ['report', row.id] })
    },
  })
}

export type { ReportPeriod }
