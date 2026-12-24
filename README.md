# RevNiti — AI Revenue Recovery Copilot

A Flask backend built for a Razorpay buildathon that ingests failed-payment webhooks and routes each event through a 5-tier decision engine — compliance checks and deterministic rules first, Google Gemini only for ambiguous, high-value drop-offs — alongside a dashboard API for routing outcomes and live-computed metrics.

Most payment failures (wrong PIN, expired card, bank downtime) do not need an LLM. RevNiti reserves AI calls for cases where a contextual recovery message actually helps, and runs deterministic guardrails on every model response. In buildathon evaluation across **718 simulated webhook transactions**, the rule-based tiers deflected **71% of LLM calls**.

## Routing tiers

Every `payment.failed` event is validated, stored, acknowledged with `202 Accepted`, and processed asynchronously in `src/reasoning_engine.py`:

| Tier | Trigger | Outcome | LLM cost |
|---|---|---|---|
| 1. Compliance override | `aml_flagged`, `suspected_fraud_or_blocked` | `ERROR`, internal log only, no customer contact | 0 |
| 2. Deterministic rules | `incorrect_pin/cvv`, `insufficient_funds`, `expired_card`, `invalid_vpa`, `transaction_limit_exceeded`, `partner_bank_downtime` | `RULE_BASED` template message | 0 |
| 3. Value filter | Complex drop-off with cart < ₹2,500 | `RULE_BASED` discount template (`RECOVER10`) | 0 |
| 4. Contextual AI | `session_timeout`, `abandoned_after_decline`, `payment_cancelled`, `mandate_creation_abandoned` with cart ≥ ₹2,500 | Gemini generates a Hinglish SMS as structured JSON | 1 call |
| 5. Safety guardrails | AI message for cart > ₹2,00,000, empty output, or banned phrases (`guarantee`, `100%`, `free money`, `scam`) | `HUMAN_REVIEW` | — |

Unknown error codes fall back to `HUMAN_REVIEW`. LLM errors are recorded as `ERROR` without crashing the worker.

## Architecture

```mermaid
flowchart LR
    GW[Simulated payment webhook] -->|POST /webhook/payment.failed| API[Flask API]
    API -->|validate + store| DB[(SQLite via SQLAlchemy)]
    API -->|202 Accepted| GW
    API -->|background thread| RE[Reasoning engine]
    RE -->|tiers 1-3, 5| DB
    RE -->|tier 4| GEM[Gemini structured JSON]
    GEM -->|guardrails| DB
    DASH[Next.js dashboard] -->|GET /api/dashboard| API
```

## Tech stack

- **Backend:** Python, Flask, Flask-CORS, Flask-SQLAlchemy (SQLite)
- **AI:** Google Gemini (`google-genai` SDK) with `response_mime_type="application/json"` for structured output
- **Dashboard client:** Next.js, React, Tailwind (demo frontend for the backend API)
- **Testing:** `pytest` (28 tests with Gemini mocked)

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Health check returning `{"status": "ok"}` |
| `POST` | `/webhook/payment.failed` | Ingest a failed-payment event (`202` + `event_id`; `400` on invalid payload, `401` on invalid signature if secret is configured) |
| `GET` | `/api/dashboard` | Returns all stored events and live-computed recovery/routing metrics |

Example webhook payload (`customer_name`, `error_code`, and non-negative `cart_value_inr` are required; `payment_method` is optional):

```json
{
  "customer_name": "Priya Nair",
  "cart_value_inr": 12000,
  "payment_method": "Card",
  "error_code": "incorrect_cvv"
}
```

## Setup

### Backend

```bash
git clone [https://github.com/shekhawat-a/RevNiti-AI-Revenue-Copilot.git](https://github.com/shekhawat-a/RevNiti-AI-Revenue-Copilot.git)
cd RevNiti-AI-Revenue-Copilot

python -m venv venv
venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env           # set GEMINI_API_KEY for Tier 4
python src/app.py              # runs on [http://127.0.0.1:5000](http://127.0.0.1:5000)
```

Tiers 1–3, the dashboard API, and all unit tests run without a Gemini API key. Optional config variables (`CORS_ORIGINS`, `FLASK_DEBUG`, `DATABASE_URL`, `RAZORPAY_WEBHOOK_SECRET`) are listed in `.env.example`. When `RAZORPAY_WEBHOOK_SECRET` is configured, incoming webhooks must carry a valid HMAC-SHA256 `X-Razorpay-Signature` header or receive `401`.

To seed 13 sample events across all tiers against a running server:

```bash
python src/seed_demo.py
```

### Frontend (demo client)

```bash
cd Frontend
npm install
npm run dev                    # runs on http://localhost:3000
```

Reads from `http://127.0.0.1:5000/api/dashboard` and falls back to a built-in sample dataset if the backend is offline.

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest -q
```

Covers all 5 routing tiers, safety guardrails, webhook payload validation, optional HMAC signature verification, and dashboard metrics using mocked Gemini responses.