import type { GaOverviewResponse } from '@seo/shared'
import { FileSearch } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { SetupCallout } from '@/components'

export function TopPagesChart({ pages }: { pages: GaOverviewResponse['pages'] }) {
  const { t } = useTranslation()
  const top = pages.slice(0, 10).map(p => ({
    ...p,
    label: shortenPath(p.pagePath),
  }))

  if (top.length === 0) {
    return (
      <SetupCallout
        title={t('page.analytics.emptyPages')}
        icon={<FileSearch className="size-5" />}
      />
    )
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={top}
          layout="vertical"
          margin={{ top: 8, right: 12, left: 8, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11 }} />
          <YAxis
            type="category"
            dataKey="label"
            width={140}
            tick={{ fontSize: 10 }}
          />
          <Tooltip
            contentStyle={{ fontSize: 12 }}
            formatter={(value) => [value, t('page.analytics.kpi.sessions')]}
            labelFormatter={(_, payload) => {
              const row = payload?.[0]?.payload as { pagePath?: string } | undefined
              return row?.pagePath ?? ''
            }}
          />
          <Bar dataKey="sessions" fill="var(--chart-1)" radius={[0, 2, 2, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function shortenPath(path: string) {
  if (path.length <= 28) return path
  return `${path.slice(0, 26)}…`
}
