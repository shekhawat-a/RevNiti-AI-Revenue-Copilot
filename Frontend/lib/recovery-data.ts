export type RecoveryType =
  | 'AI_RESOLVED'
  | 'RULE_BASED'
  | 'HUMAN_REVIEW'
  | 'ERROR'
  | 'PENDING'

export type RecoveryEvent = {
  name: string
  cart_value: number
  error: string
  type: RecoveryType
  message: string | null
}

export type DashboardMetrics = {
  total_processed_value: number
  total_count: number
  ai_recovery_rate: number
  rule_deflection_rate: number
}

export type DashboardResponse = {
  events: RecoveryEvent[]
  metrics: DashboardMetrics
}

export const DASHBOARD_ENDPOINT = 'http://127.0.0.1:5000/api/dashboard'

/**
 * Static routing-explanation map. Used verbatim — never paraphrased or
 * extended. Any error code absent from this map falls back to the human
 * review string in `explainRouting`.
 */
export const ROUTING_EXPLANATIONS: Record<string, string> = {
  aml_flagged:
    'Compliance override — blocked before any customer contact',
  suspected_fraud_or_blocked:
    'Compliance override — blocked before any customer contact',
  incorrect_pin:
    'Deterministic rule match — technical retry, zero LLM cost',
  incorrect_cvv:
    'Deterministic rule match — technical retry, zero LLM cost',
  insufficient_funds:
    'Deterministic rule match — technical retry, zero LLM cost',
  expired_card:
    'Deterministic rule match — technical retry, zero LLM cost',
  invalid_vpa:
    'Deterministic rule match — technical retry, zero LLM cost',
  transaction_limit_exceeded:
    'Deterministic rule match — technical retry, zero LLM cost',
  partner_bank_downtime:
    'Deterministic rule match — technical retry, zero LLM cost',
  session_timeout:
    'Ambiguous drop-off — routed to Gemini if cart ≥ ₹2,500, else discount SMS',
  abandoned_after_decline:
    'Ambiguous drop-off — routed to Gemini if cart ≥ ₹2,500, else discount SMS',
  mandate_creation_abandoned:
    'Ambiguous drop-off — routed to Gemini if cart ≥ ₹2,500, else discount SMS',
  payment_cancelled:
    'Ambiguous drop-off — routed to Gemini if cart ≥ ₹2,500, else discount SMS',
}

export function explainRouting(error: string): string {
  return (
    ROUTING_EXPLANATIONS[error] ??
    'Unrecognized pattern — escalated to human review'
  )
}

/**
 * Derives the metrics block from a set of events so the fallback dataset is
 * internally consistent with what a live backend would compute — no numbers
 * are invented independently of the events actually shown.
 */
export function computeMetrics(events: RecoveryEvent[]): DashboardMetrics {
  const total_count = events.length
  const total_processed_value = events.reduce((s, e) => s + e.cart_value, 0)
  if (total_count === 0) {
    return {
      total_processed_value: 0,
      total_count: 0,
      ai_recovery_rate: 0,
      rule_deflection_rate: 0,
    }
  }
  const aiCount = events.filter((e) => e.type === 'AI_RESOLVED').length
  const ruleCount = events.filter((e) => e.type === 'RULE_BASED').length
  return {
    total_processed_value,
    total_count,
    ai_recovery_rate: Math.round((aiCount / total_count) * 100),
    rule_deflection_rate: Math.round((ruleCount / total_count) * 100),
  }
}

/**
 * Fallback events used only when the local backend
 * (http://127.0.0.1:5000/api/dashboard) is unreachable — e.g. inside the
 * hosted preview. Mirrors the exact `events` contract of the live endpoint;
 * metrics are derived from these via `computeMetrics`, never hardcoded.
 */
export const fallbackEvents: RecoveryEvent[] = [
  {
    name: 'Ananya Sharma',
    cart_value: 85000,
    error: 'payment_cancelled',
    type: 'AI_RESOLVED',
    message:
      'Hi Ananya! Aapka ₹85,000 ka order abhi bhi reserved hai. Payment cancel ho gaya tha — yeh secure link se 10 min me complete karein aur 5% instant cashback payein.',
  },
  {
    name: 'Rohan Mehta',
    cart_value: 142500,
    error: 'insufficient_funds',
    type: 'RULE_BASED',
    message:
      'Auto-retry scheduled via UPI Autopay mandate for T+1 09:00 IST. Soft-decline rule matched (issuer: HDFC).',
  },
  {
    name: 'Priya Nair',
    cart_value: 268900,
    error: 'card_declined',
    type: 'HUMAN_REVIEW',
    message:
      'High-value cart with mismatched billing geo — routed to recovery analyst for manual verification.',
  },
  {
    name: 'Vikram Singh',
    cart_value: 47500,
    error: 'session_timeout',
    type: 'AI_RESOLVED',
    message:
      'Vikram ji, checkout beech me ruk gaya tha. Aapka cart safe hai — ek tap me resume karein. COD bhi available hai agar prefer karein!',
  },
  {
    name: 'Sneha Reddy',
    cart_value: 1204000,
    error: 'aml_flagged',
    type: 'ERROR',
    message:
      'Transaction blocked by AML compliance engine. Manual clearance required before any recovery attempt can be initiated.',
  },
  {
    name: 'Arjun Kapoor',
    cart_value: 329900,
    error: 'mandate_creation_abandoned',
    type: 'PENDING',
    message: null,
  },
  {
    name: 'Meera Iyer',
    cart_value: 76540,
    error: 'invalid_vpa',
    type: 'RULE_BASED',
    message:
      'VPA validation failed at PSP. Deterministic retry queued against verified handle on file.',
  },
  {
    name: 'Karan Malhotra',
    cart_value: 543210,
    error: 'gateway_error',
    type: 'HUMAN_REVIEW',
    message:
      'Repeated gateway failures (3x) on high-value cart — escalated to senior recovery desk.',
  },
  {
    name: 'Divya Menon',
    cart_value: 19800,
    error: 'abandoned_after_decline',
    type: 'AI_RESOLVED',
    message:
      'Divya, aapka payment decline hone ke baad cart chhut gaya. Yeh alternate link se try karein — discount abhi bhi valid hai!',
  },
]

export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}
