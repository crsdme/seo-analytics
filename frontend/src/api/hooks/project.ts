import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  CreateProjectPayload,
  EditProjectPayload,
  GetAssignableProjectsResponse,
  GetProjectsResponse,
  ProjectDTO,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type ProjectListParams = {
  page?: number
  limit?: number
  sort?: string
  search?: string
}

export function useProjects(params: ProjectListParams = {}, options?: { placeholderData?: boolean }) {
  return useQuery({
    queryKey: ['projects', params],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetProjectsResponse>>('/api/projects/get', {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 20,
          sort: params.sort,
          search: params.search,
        },
      })
      return data.data
    },
    placeholderData: options?.placeholderData === false ? undefined : previousData => previousData,
  })
}

export function useCreateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateProjectPayload) => {
      const { data } = await api.post<Envelope<ProjectDTO>>('/api/projects/create', payload)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
}

export function useEditProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditProjectPayload) => {
      const { data } = await api.post<Envelope<ProjectDTO>>('/api/projects/edit', payload)
      return data.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
}

export function useRemoveProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await api.post('/api/projects/remove', { ids })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects'] }),
  })
}

export function useAssignableProjects(enabled = true) {
  return useQuery({
    queryKey: ['projects', 'assignable'],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetAssignableProjectsResponse>>(
        '/api/projects/assignable',
      )
      return data.data
    },
    enabled,
  })
}
