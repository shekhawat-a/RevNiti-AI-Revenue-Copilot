# RevNiti // AI Revenue Recovery Copilot
> **"Governed by Logic. Powered by AI."**

RevNiti is an enterprise-grade, hybrid deterministic-LLM revenue recovery engine built for fintech infrastructure (inspired by Razorpay). It rescues abandoned carts and failed transactions by dynamically combining a zero-cost deterministic rules engine with contextual Google Gemini AI reasoning, backed by strict financial safety guardrails and asynchronous webhooks.

---

## 🏗️ Architectural Overview

RevNiti operates on a strict **tiered economic routing model** to protect merchant unit economics and minimize LLM API compute costs:

1. **Tier 1: Compliance & Fraud Override (0 Cost)**
   * Catches suspicious accounts (`aml_flagged`, `suspected_fraud_or_blocked`) and terminates communication safely.
2. **Tier 2: Deterministic Rules Engine (0 Cost / Fast-Path)**
   * Instantly resolves standard technical drop-offs (incorrect PIN/CVV, expired cards, insufficient funds, invalid VPAs, bank downtimes) using localized Hinglish SMS templates.
3. **Tier 3: Token Economics Filter**
   * Automatically bypasses expensive LLM calls for low-value carts (`< ₹2,500`), routing them instead to discount rule templates (`RECOVER10`).
4. **Tier 4: Contextual AI Routing (Gemini-Powered)**
   * Complex drop-offs (`session_timeout`, `abandoned_after_decline`, `payment_cancelled`, `mandate_creation_abandoned`) on high-value carts are handed over to **Google Gemini** using structured JSON output schemas (`response_mime_type="application/json"`).
5. **Tier 5: Safety Guardrails & Human Escalation**
   * High-value transactions (`> ₹2,000,000`) or messages triggering safety filters are automatically intercepted and routed to `HUMAN_REVIEW`.

---

## 🚀 Key Features

* **Hybrid Architecture:** Blends blazing-fast rule evaluation with intelligent generative recovery.
* **Native JSON Schema Enforcement:** Guarantees structural stability from the LLM without fragile string-parsing or regex hacks.
* **Asynchronous Webhook Pipeline:** Simulates production-grade event processing via background threads (`/webhook/payment.failed`).
* **Real-time Enterprise Dashboard:** Built with Next.js, Tailwind CSS, and Lucide icons featuring live metrics (`Total Processed Value`, `AI Recovery Rate`, and `Rule Deflection Rate`).

---

## 🛠️ Tech Stack

* **Backend:** Python, Flask, Flask-CORS, SQLAlchemy (SQLite)
* **AI Engine:** Google GenAI SDK (`gemini-3.1-flash-lite`), Structured JSON Generation
* **Frontend:** React, Next.js, Tailwind CSS, Lucide React (v0/shadcn-inspired interface)
* **Concurrency:** Python `threading` for non-blocking asynchronous webhook consumption

---

## ⚙️ Installation & Quickstart

### 1. Clone the Repository & Setup Backend Environment
```bash
git clone [https://github.com/your-username/revniti.git](https://github.com/your-username/revniti.git)
cd revniti

# Create and activate a virtual environment
python -m venv venv
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install flask flask-cors flask-sqlalchemy google-genai python-dotenv requests
