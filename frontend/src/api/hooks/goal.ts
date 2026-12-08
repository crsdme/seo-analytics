import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateGoalPayload,
  EditGoalPayload,
  GetGoalsProgressResponse,
  GetGoalsResponse,
  GoalDTO,
  GoalKind,
  GoalScopeType,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type GoalFilters = {
  projectId?: string
  sitePageId?: string
  kind?: GoalKind
  page?: number
  limit?: number
}

export function useGoals(
  filters: GoalFilters = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['goals', filters],
    enabled: options?.enabled ?? Boolean(filters.projectId || filters.sitePageId),
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetGoalsResponse>>('/api/goals/get', {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 50,
          projectId: filters.projectId,
          sitePageId: filters.sitePageId,
          kind: filters.kind,
        },
      })
      return data.data
    },
  })
}

export function useGoalsProgress(
  filters: {
    projectId?: string
    sitePageId?: string
    kind?: GoalKind
    scopeType?: GoalScopeType
  },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ['goals-progress', filters],
    enabled: options?.enabled ?? Boolean(filters.projectId),
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetGoalsProgressResponse>>('/api/goals/progress', {
        params: {
          projectId: filters.projectId,
          sitePageId: filters.sitePageId,
          kind: filters.kind,
          scopeType: filters.scopeType,
        },
      })
      return data.data
    },
    refetchInterval: 60_000,
  })
}

export function useCreateGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateGoalPayload) => {
      const { data } = await api.post<Envelope<GoalDTO>>('/api/goals/create', payload)
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['goals'] })
      void qc.invalidateQueries({ queryKey: ['goals-progress'] })
    },
  })
}

export function useEditGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditGoalPayload) => {
      const { data } = await api.post<Envelope<GoalDTO>>('/api/goals/edit', payload)
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['goals'] })
      void qc.invalidateQueries({ queryKey: ['goals-progress'] })
    },
  })
}

export function useRemoveGoals() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await api.post<Envelope<GoalDTO[]>>('/api/goals/remove', { ids })
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['goals'] })
      void qc.invalidateQueries({ queryKey: ['goals-progress'] })
    },
  })
}
