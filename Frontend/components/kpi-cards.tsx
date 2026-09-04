import { IndianRupee, Sparkles, ShieldCheck, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  formatINR,
  type DashboardMetrics,
  type RecoveryEvent,
} from '@/lib/recovery-data'

type Kpi = {
  label: string
  value: string
  sub: string
  Icon: LucideIcon
  accent: string
}

export function KpiCards({
  metrics,
  events,
}: {
  metrics: DashboardMetrics
  events: RecoveryEvent[]
}) {
  const empty = metrics.total_count === 0
  const aiCount = events.filter((e) => e.type === 'AI_RESOLVED').length
  const ruleCount = events.filter((e) => e.type === 'RULE_BASED').length

  const kpis: Kpi[] = [
    {
      label: 'Total Processed Value',
      value: formatINR(metrics.total_processed_value),
      sub: empty
        ? 'No transactions yet'
        : `${metrics.total_count} transactions in this batch`,
      Icon: IndianRupee,
      accent: 'text-primary',
    },
    {
      label: 'AI Recovery Rate',
      value: `${metrics.ai_recovery_rate}%`,
      sub: empty
        ? 'No transactions yet'
        : `${aiCount} of ${metrics.total_count} routed to AI`,
      Icon: Sparkles,
      accent: 'text-emerald-400',
    },
    {
      label: 'Rule Engine Deflection Rate',
      value: `${metrics.rule_deflection_rate}%`,
      sub: empty
        ? 'No transactions yet'
        : `${ruleCount} of ${metrics.total_count} resolved without an LLM call`,
      Icon: ShieldCheck,
      accent: 'text-blue-400',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {kpis.map(({ label, value, sub, Icon, accent }) => (
        <div
          key={label}
          className="glass relative overflow-hidden rounded-xl border border-border p-5"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">
              {label}
            </span>
            <Icon className={cn('size-4', accent)} aria-hidden="true" />
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-foreground">
            {value}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">{sub}</p>
        </div>
      ))}
    </div>
  )
}
