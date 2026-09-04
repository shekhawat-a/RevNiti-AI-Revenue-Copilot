import { cn } from '@/lib/utils'
import type { RecoveryEvent, RecoveryType } from '@/lib/recovery-data'

const ORDER: { type: RecoveryType; label: string; bar: string; dot: string }[] =
  [
    {
      type: 'AI_RESOLVED',
      label: 'AI Resolved',
      bar: 'bg-emerald-400',
      dot: 'bg-emerald-400',
    },
    {
      type: 'RULE_BASED',
      label: 'Rule Based',
      bar: 'bg-blue-400',
      dot: 'bg-blue-400',
    },
    {
      type: 'HUMAN_REVIEW',
      label: 'Human Review',
      bar: 'bg-amber-400',
      dot: 'bg-amber-400',
    },
    { type: 'ERROR', label: 'Error', bar: 'bg-red-400', dot: 'bg-red-400' },
    {
      type: 'PENDING',
      label: 'Processing',
      bar: 'bg-slate-400',
      dot: 'bg-slate-400',
    },
  ]

export function RoutingDistribution({
  events,
}: {
  events: RecoveryEvent[]
}) {
  const total = events.length
  const counts = ORDER.map((o) => ({
    ...o,
    count: events.filter((e) => e.type === o.type).length,
  }))

  return (
    <div className="glass rounded-xl border border-border p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-foreground">
          Routing Distribution
        </h2>
        <span className="font-mono text-xs text-slate-400">
          {total} events
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {counts.map(({ type, label, bar, dot, count }) => {
          const pct = total === 0 ? 0 : Math.round((count / total) * 100)
          return (
            <div key={type} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className={cn('size-1.5 rounded-full', dot)} />
                  {label}
                </span>
                <span className="font-mono text-slate-400">
                  {count}
                  <span className="ml-1 text-slate-500">({pct}%)</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn('h-full rounded-full transition-all', bar)}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
