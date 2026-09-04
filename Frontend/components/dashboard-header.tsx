import { Cpu, Sparkles } from 'lucide-react'

export function DashboardHeader() {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/15 ring-1 ring-inset ring-primary/30">
            <Cpu className="size-5 text-primary" aria-hidden="true" />
          </span>
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            RevNiti <span className="text-muted-foreground">//</span> AI Revenue
            Copilot
          </h1>
        </div>
        <p className="pl-12 text-sm text-slate-400">
          Governed by Logic. Powered by AI.
        </p>
      </div>

      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card/50 px-3 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
        <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
        AI Fusion Build
      </span>
    </header>
  )
}
