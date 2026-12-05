import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  GoogleConnectionStatus,
  GooglePickerSessionResponse,
  ListGaPropertiesResponse,
  ListGscPropertiesResponse,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

export function useGoogleStatus() {
  return useQuery({
    queryKey: ['google-integration'],
    queryFn: async () => {
      const { data } = await api.get<Envelope<GoogleConnectionStatus>>('/api/integrations/google/status')
      return data.data
    },
  })
}

export function useGoogleConnect() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.get<Envelope<{ url: string }>>('/api/integrations/google/connect')
      return data.data
    },
  })
}

export function useGoogleDisconnect() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (connectionId?: string) => {
      await api.post('/api/integrations/google/disconnect', connectionId ? { connectionId } : {})
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['google-integration'] })
      qc.invalidateQueries({ queryKey: ['gsc-properties'] })
      qc.invalidateQueries({ queryKey: ['ga-properties'] })
    },
  })
}

export function useGscProperties(enabled = true) {
  return useQuery({
    queryKey: ['gsc-properties'],
    enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<ListGscPropertiesResponse>>(
        '/api/integrations/google/gsc/properties',
      )
      return data.data
    },
  })
}

export function useGaProperties(enabled = true) {
  return useQuery({
    queryKey: ['ga-properties'],
    enabled,
    queryFn: async () => {
      const { data } = await api.get<Envelope<ListGaPropertiesResponse>>(
        '/api/integrations/google/analytics/properties',
      )
      return data.data
    },
  })
}

export function useGooglePickerSession() {
  return useMutation({
    mutationFn: async (connectionId?: string) => {
      const { data } = await api.get<Envelope<GooglePickerSessionResponse>>(
        '/api/integrations/google/picker-session',
        { params: connectionId ? { connectionId } : undefined },
      )
      return data.data
    },
  })
}
