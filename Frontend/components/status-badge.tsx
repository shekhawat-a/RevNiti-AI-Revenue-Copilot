import { cn } from '@/lib/utils'
import type { RecoveryType } from '@/lib/recovery-data'
import {
  Sparkles,
  ShieldCheck,
  UserCog,
  TriangleAlert,
  Loader2,
} from 'lucide-react'

const CONFIG: Record<
  RecoveryType,
  { label: string; className: string; Icon: typeof Sparkles; spin?: boolean }
> = {
  AI_RESOLVED: {
    label: 'AI Resolved',
    className: 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/20',
    Icon: Sparkles,
  },
  RULE_BASED: {
    label: 'Rule Based',
    className: 'bg-blue-500/10 text-blue-400 ring-blue-500/20',
    Icon: ShieldCheck,
  },
  HUMAN_REVIEW: {
    label: 'Human Review',
    className: 'bg-amber-500/10 text-amber-400 ring-amber-500/20',
    Icon: UserCog,
  },
  ERROR: {
    label: 'Error',
    className: 'bg-red-500/10 text-red-400 ring-red-500/20',
    Icon: TriangleAlert,
  },
  PENDING: {
    label: 'Processing...',
    className: 'bg-slate-500/10 text-slate-400 ring-slate-500/20',
    Icon: Loader2,
    spin: true,
  },
}

export function StatusBadge({ type }: { type: RecoveryType }) {
  const { label, className, Icon, spin } = CONFIG[type]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset',
        className,
      )}
    >
      <Icon
        className={cn('size-3.5', spin && 'animate-spin')}
        aria-hidden="true"
      />
      {label}
    </span>
  )
}
