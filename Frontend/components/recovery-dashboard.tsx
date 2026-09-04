'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, Play, Radio, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  computeMetrics,
  DASHBOARD_ENDPOINT,
  fallbackEvents,
  type DashboardMetrics,
  type DashboardResponse,
  type RecoveryEvent,
} from '@/lib/recovery-data'
import { KpiCards } from '@/components/kpi-cards'
import { RoutingDistribution } from '@/components/routing-distribution'
import {
  RecoveryTable,
  RecoveryTableSkeleton,
} from '@/components/recovery-table'

const POLL_MS = 4000

function timeString(d: Date): string {
  return d.toLocaleTimeString('en-GB', { hour12: false })
}

export function RecoveryDashboard() {
  const [events, setEvents] = useState<RecoveryEvent[]>(fallbackEvents)
  const [metrics, setMetrics] = useState<DashboardMetrics>(() =>
    computeMetrics(fallbackEvents),
  )
  const [batchRunning, setBatchRunning] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [live, setLive] = useState(false)
  const [source, setSource] = useState<'live' | 'simulated'>('simulated')
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const inFlight = useRef(false)

  const load = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    setRefreshing(true)
    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 3000)
      const res = await fetch(DASHBOARD_ENDPOINT, {
        signal: controller.signal,
        cache: 'no-store',
      })
      clearTimeout(timeout)
      if (!res.ok) throw new Error(`Bad status ${res.status}`)
      const data = (await res.json()) as DashboardResponse
      setEvents(data.events)
      setMetrics(data.metrics)
      setSource('live')
      setLastUpdated(timeString(new Date()))
    } catch {
      // Local backend unreachable (e.g. hosted preview) — simulate a fetch.
      setEvents(fallbackEvents)
      setMetrics(computeMetrics(fallbackEvents))
      setSource('simulated')
      setLastUpdated(timeString(new Date()))
    } finally {
      inFlight.current = false
      setRefreshing(false)
    }
  }, [])

  // Initial load + poll every 4s while the tab is visible.
  useEffect(() => {
    load()
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, POLL_MS)
    return () => clearInterval(id)
  }, [load])

  async function runBatch() {
    setBatchRunning(true)
    // Give the skeleton a beat, then pull the freshest audit trail.
    await new Promise((r) => setTimeout(r, 1400))
    await load()
    setBatchRunning(false)
  }

  return (
    <div className="flex flex-col gap-6">
      <KpiCards metrics={metrics} events={events} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
        <RoutingDistribution events={events} />

        <section className="rounded-xl border border-border bg-card/40">
          {/* Action bar */}
          <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Button
                onClick={runBatch}
                disabled={batchRunning}
                className="glow-indigo h-10 gap-2 bg-primary font-medium text-primary-foreground hover:bg-primary"
              >
                {batchRunning ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    Processing RevNiti Matrix...
                  </>
                ) : (
                  <>
                    <Play className="size-4" aria-hidden="true" />
                    Run Recovery Batch
                  </>
                )}
              </Button>

              {/* Visual-only Live Webhook toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={live}
                aria-label="Live Webhook Mode"
                onClick={() => setLive((v) => !v)}
                className="flex items-center gap-2.5 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm transition-colors hover:bg-secondary"
              >
                <Radio
                  className={cn(
                    'size-4 transition-colors',
                    live ? 'text-emerald-400' : 'text-muted-foreground',
                  )}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">Live Webhook Mode</span>
                <span
                  className={cn(
                    'relative h-5 w-9 rounded-full transition-colors',
                    live ? 'bg-emerald-500/80' : 'bg-secondary',
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-0.5 size-4 rounded-full bg-white transition-transform',
                      live ? 'translate-x-4' : 'translate-x-0.5',
                    )}
                  />
                </span>
              </button>
            </div>

            {/* Derived status */}
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    source === 'live' ? 'bg-emerald-400' : 'bg-blue-400',
                  )}
                />
                {metrics.total_count} records loaded
              </span>
              {lastUpdated && (
                <span className="flex items-center gap-1.5 font-mono">
                  {refreshing && (
                    <RefreshCw
                      className="size-3 animate-spin text-slate-500"
                      aria-hidden="true"
                    />
                  )}
                  Last updated {lastUpdated}
                </span>
              )}
            </div>
          </div>

          {batchRunning ? (
            <RecoveryTableSkeleton />
          ) : (
            <RecoveryTable events={events} />
          )}
        </section>
      </div>
    </div>
  )
}
