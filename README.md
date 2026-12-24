# RevNiti — AI Revenue Recovery Copilot

An AI revenue-recovery copilot built for a Razorpay buildathon: a Flask
backend that ingests failed-payment webhooks and routes each event through a
5-tier decision engine — compliance checks and deterministic rules first,
an LLM only for the ambiguous, high-value cases — plus a dashboard API
serving routing outcomes and live-computed metrics.

**At a glance:** **87% recovery rate across 718 synthetic transactions** in
buildathon evaluation · **71% of LLM calls deflected** by deterministic
tiers (**2.4M tokens saved**) · structured-JSON Gemini output with safety
guardrails · optional HMAC-SHA256 webhook signature verification ·
**28 tests, green in CI**

The core idea is token economics: most payment failures (wrong PIN, expired
card, bank downtime) don't need an LLM at all. RevNiti spends AI calls only
where a contextual message can plausibly change the outcome, and puts
deterministic guardrails around whatever the LLM generates.

> **Evaluation note:** recovery-rate and token-saving figures above come
> from the buildathon evaluation on **simulated/synthetic transactions** —
> the routing engine, guardrails, and metrics pipeline they exercise are the
> real system in this repo.

## How routing works

Every `payment.failed` event is stored, acknowledged with `202`, and
processed asynchronously through five tiers (`src/reasoning_engine.py`):

| Tier | Trigger | Outcome | LLM cost |
|---|---|---|---|
| 1. Compliance override | `aml_flagged`, `suspected_fraud_or_blocked` | `ERROR`, internal log only, no customer contact | 0 |
| 2. Deterministic rules | `incorrect_pin/cvv`, `insufficient_funds`, `expired_card`, `invalid_vpa`, `transaction_limit_exceeded`, `partner_bank_downtime` | `RULE_BASED` template message | 0 |
| 3. Token-economics filter | Complex drop-off but cart < ₹2,500 | `RULE_BASED` discount template (`RECOVER10`) | 0 |
| 4. Contextual AI | `session_timeout`, `abandoned_after_decline`, `payment_cancelled`, `mandate_creation_abandoned` with cart ≥ ₹2,500 | Gemini generates a Hinglish SMS as structured JSON | 1 call |
| 5. Safety guardrails | AI message for cart > ₹2,00,000, empty message, or banned phrases (`guarantee`, `100%`, `free money`, `scam`) | `HUMAN_REVIEW` | — |

Unknown error codes fall back to `HUMAN_REVIEW`. LLM failures return
`ERROR` instead of crashing the pipeline.

## Architecture

```mermaid
flowchart LR
    GW[Payment gateway webhook] -->|POST /webhook/payment.failed| API[Flask API]
    API -->|validate + store| DB[(SQLite via SQLAlchemy)]
    API -->|202 Accepted| GW
    API -->|background thread| RE[Reasoning engine]
    RE -->|tiers 1-3, 5| DB
    RE -->|tier 4| GEM[Gemini structured JSON]
    GEM -->|guardrails| DB
    DASH[Next.js dashboard] -->|GET /api/dashboard| API
```

## Tech stack

- **Backend (my work):** Python, Flask, Flask-CORS, Flask-SQLAlchemy (SQLite)
- **AI:** Google Gemini via the `google-genai` SDK, JSON response mode
  (`response_mime_type="application/json"`) — no regex/string parsing
- **Dashboard client:** Next.js / React / Tailwind (demo surface for the API)
- **Tests/CI:** pytest (Gemini mocked), GitHub Actions

## Setup

### Backend

```bash
git clone https://github.com/shekhawat-a/RevNiti-AI-Revenue-Copilot.git
cd RevNiti-AI-Revenue-Copilot

python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env            # set GEMINI_API_KEY for the AI tier
python src/app.py               # http://127.0.0.1:5000
```

The deterministic tiers, dashboard, and tests work without a Gemini key;
only Tier 4 needs `GEMINI_API_KEY`. Optional environment variables
(`CORS_ORIGINS`, `FLASK_DEBUG`, `DATABASE_URL`, `RAZORPAY_WEBHOOK_SECRET`)
are documented in `.env.example`. If `RAZORPAY_WEBHOOK_SECRET` is set, the
webhook endpoint verifies the Razorpay-style HMAC-SHA256 signature in the
`X-Razorpay-Signature` header and rejects unsigned requests with `401`.

Seed demo data (13 sample events across all tiers) against a running backend:

```bash
python src/seed_demo.py
```

### Frontend

```bash
cd Frontend
npm install
npm run dev                     # http://localhost:3000
```

The dashboard reads `http://127.0.0.1:5000/api/dashboard`; if the backend is
unreachable it falls back to a small built-in sample dataset so the UI still
renders.

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Liveness check → `{"status": "ok"}` |
| `POST` | `/webhook/payment.failed` | Ingest a failed-payment event → `202` + `event_id`; `400` on invalid payload, `401` on bad signature (when secret configured) |
| `GET` | `/api/dashboard` | All events plus metrics computed live from stored events |

Webhook payload:

```json
{
  "customer_name": "Priya Nair",
  "cart_value_inr": 12000,
  "payment_method": "Card",
  "error_code": "incorrect_cvv"
}
```

`customer_name`, `error_code`, and a non-negative numeric `cart_value_inr`
are required; `payment_method` is optional.

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest -q
```

28 tests cover every routing tier, the safety guardrails, webhook
validation/signature checks, and dashboard metrics. Gemini is mocked — no
API key or network needed.

## Production path

- Live payment-gateway and SMS provider integration behind the existing
  webhook contract.
- Durable job queue (Celery/Kafka) replacing thread-based async processing.
- PostgreSQL with migrations, API auth, and rate limiting.
- Resolution tracking wired from payment-success webhooks back into the
  recovery metrics.

## My role

I'm a B.Tech CSE (AI/ML) student focused on backend and applied AI. I built
the Flask backend end to end: webhook ingestion with payload validation and
HMAC signature checks, the 5-tier routing engine, Gemini integration with
structured JSON output, safety guardrails, the dashboard metrics API, and
the 28-test suite with CI. The dashboard in this repo is the demo client for
that API.

## License

MIT — see [LICENSE](LICENSE).
