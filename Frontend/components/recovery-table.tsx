'use client'

import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { StatusBadge } from '@/components/status-badge'
import {
  explainRouting,
  formatINR,
  type RecoveryEvent,
} from '@/lib/recovery-data'
import { cn } from '@/lib/utils'

const COLS = 'grid grid-cols-[1.4fr_1fr_1fr_2.2fr] gap-4'

function Row({ event, index }: { event: RecoveryEvent; index: number }) {
  const [open, setOpen] = useState(false)
  const isPending = event.type === 'PENDING' || event.message === null

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          COLS,
          'w-full items-start px-6 py-4 text-left transition-colors hover:bg-secondary/40',
          open && 'bg-secondary/30',
        )}
      >
        <div className="flex min-w-0 items-start gap-2">
          <ChevronRight
            className={cn(
              'mt-0.5 size-4 shrink-0 text-slate-500 transition-transform',
              open && 'rotate-90',
            )}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {event.name}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-400">
              {formatINR(event.cart_value)}
            </p>
          </div>
        </div>

        <div>
          <code className="rounded-md bg-secondary px-2 py-1 font-mono text-xs text-slate-300 ring-1 ring-inset ring-border">
            {event.error}
          </code>
        </div>

        <div>
          <StatusBadge type={event.type} />
        </div>

        <div className="min-w-0">
          <p
            className={cn(
              'text-pretty text-sm leading-relaxed',
              isPending ? 'italic text-slate-500' : 'text-slate-300',
            )}
          >
            {isPending ? 'Awaiting resolution…' : event.message}
          </p>
        </div>
      </button>

      {open && (
        <div className="border-t border-border/60 bg-background/40 px-6 py-4 pl-12">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-[140px_1fr]">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Error code
            </dt>
            <dd>
              <code className="rounded-md bg-secondary px-2 py-1 font-mono text-xs text-slate-300 ring-1 ring-inset ring-border">
                {event.error}
              </code>
            </dd>

            <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Routing logic
            </dt>
            <dd className="text-sm leading-relaxed text-slate-300">
              {explainRouting(event.error)}
            </dd>

            <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Message
            </dt>
            <dd className="text-pretty text-sm leading-relaxed text-slate-300">
              {event.message ?? (
                <span className="italic text-slate-500">
                  No message yet — event still processing.
                </span>
              )}
            </dd>
          </dl>
        </div>
      )}
    </div>
  )
}

export function RecoveryTable({ events }: { events: RecoveryEvent[] }) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[860px]">
        <div
          className={cn(
            COLS,
            'border-b border-border px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground',
          )}
        >
          <span className="pl-6">Customer Info</span>
          <span>Error Trigger</span>
          <span>Routing Status</span>
          <span>AI / Rule Audit Trail</span>
        </div>

        <div className="divide-y divide-border">
          {events.map((event, i) => (
            <Row key={`${event.name}-${i}`} event={event} index={i} />
          ))}
        </div>
      </div>
    </div>
  )
}

export function RecoveryTableSkeleton() {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[860px]">
        <div
          className={cn(
            COLS,
            'border-b border-border px-6 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground',
          )}
        >
          <span className="pl-6">Customer Info</span>
          <span>Error Trigger</span>
          <span>Routing Status</span>
          <span>AI / Rule Audit Trail</span>
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={cn(COLS, 'items-center px-6 py-4')}>
              <div className="space-y-2 pl-6">
                <div className="h-3.5 w-28 animate-pulse rounded bg-secondary" />
                <div className="h-3 w-20 animate-pulse rounded bg-secondary/60" />
              </div>
              <div className="h-6 w-24 animate-pulse rounded-md bg-secondary" />
              <div className="h-6 w-24 animate-pulse rounded-full bg-secondary" />
              <div className="space-y-2">
                <div className="h-3.5 w-full animate-pulse rounded bg-secondary" />
                <div className="h-3.5 w-3/4 animate-pulse rounded bg-secondary/60" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
