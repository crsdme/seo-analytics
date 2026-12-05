import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  EditNotificationPrefsPayload,
  GetNotificationPrefsResponse,
  GetNotificationsResponse,
  GetUnreadCountResponse,
  MarkNotificationsReadPayload,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export type NotificationListParams = {
  page?: number
  limit?: number
  unreadOnly?: boolean
}

export function useNotifications(params: NotificationListParams = {}, enabled = true) {
  return useQuery({
    queryKey: ['notifications', params],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetNotificationsResponse>>('/api/notifications/get', {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 20,
          unreadOnly: params.unreadOnly ? 'true' : undefined,
        },
      })
      return data.data
    },
    enabled,
    refetchInterval: 30_000,
  })
}

export function useUnreadNotificationCount(enabled = true) {
  return useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetUnreadCountResponse>>(
        '/api/notifications/unread-count',
      )
      return data.data
    },
    enabled,
    refetchInterval: 30_000,
  })
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: MarkNotificationsReadPayload) => {
      const { data } = await api.post<Envelope<{ updated: number }>>(
        '/api/notifications/mark-read',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useNotificationPrefs(enabled = true) {
  return useQuery({
    queryKey: ['notifications', 'prefs'],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GetNotificationPrefsResponse>>(
        '/api/notifications/prefs',
      )
      return data.data
    },
    enabled,
  })
}

export function useEditNotificationPrefs() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: EditNotificationPrefsPayload) => {
      const { data } = await api.post<Envelope<GetNotificationPrefsResponse>>(
        '/api/notifications/prefs/edit',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notifications', 'prefs'] })
    },
  })
}
