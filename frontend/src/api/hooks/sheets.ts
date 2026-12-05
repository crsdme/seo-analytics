import { useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  SyncSheetsQuery,
  SyncSheetsResponse,
} from '@seo/shared'
import { api } from '../client'

type Envelope<T> = { data: T }

/** Publish all domain Sheets + refresh Master (Documents one-click sync). */
export function useSyncSheets() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: SyncSheetsQuery) => {
      const { data } = await api.post<Envelope<SyncSheetsResponse>>(
        '/api/sheets/sync',
        payload,
      )
      return data.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['drive-list'] })
      void qc.invalidateQueries({ queryKey: ['drive-attachments'] })
      void qc.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}
