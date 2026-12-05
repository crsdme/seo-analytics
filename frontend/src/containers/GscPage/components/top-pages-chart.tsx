import type { GscOverviewResponse } from '@seo/shared'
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

export function TopPagesChart({ pages }: { pages: GscOverviewResponse['pages'] }) {
  const { t } = useTranslation()
  const top = pages.slice(0, 10).map(p => ({
    ...p,
    label: shortenUrl(p.pageUrl),
  }))

  if (top.length === 0) {
    return (
      <SetupCallout
        title={t('page.gsc.emptyPages')}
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
            formatter={(value) => [value, t('page.gsc.kpi.clicks')]}
            labelFormatter={(_, payload) => {
              const row = payload?.[0]?.payload as { pageUrl?: string } | undefined
              return row?.pageUrl ?? ''
            }}
          />
          <Bar dataKey="clicks" fill="var(--chart-1)" radius={[0, 2, 2, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function shortenUrl(url: string) {
  try {
    const u = new URL(url)
    const path = u.pathname === '/' ? '' : u.pathname
    const s = `${u.hostname.replace(/^www\./, '')}${path}`
    return s.length > 28 ? `${s.slice(0, 26)}…` : s
  }
  catch {
    return url.length > 28 ? `${url.slice(0, 26)}…` : url
  }
}
