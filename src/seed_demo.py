"""Manual demo seeder: fires sample failed-payment webhooks at a running
local backend (python src/app.py first). Not an automated test."""

import time

import requests

url = "http://127.0.0.1:5000/webhook/payment.failed"

payloads = [
    # --- Tier 1: Compliance override (0 LLM cost, blocks before contact) ---
    {"customer_name": "Priya Nair", "cart_value_inr": 250000, "payment_method": "UPI", "error_code": "aml_flagged"},

    # --- Tier 2: Deterministic rules (0 LLM cost) — now covering all 7 ---
    {"customer_name": "Vikram Singh", "cart_value_inr": 12000, "payment_method": "Card", "error_code": "incorrect_cvv"},
    {"customer_name": "Rahul Mehta", "cart_value_inr": 8500, "payment_method": "UPI", "error_code": "incorrect_pin"},
    {"customer_name": "Sanya Kapoor", "cart_value_inr": 34000, "payment_method": "UPI", "error_code": "insufficient_funds"},
    {"customer_name": "Karan Malhotra", "cart_value_inr": 15500, "payment_method": "Card", "error_code": "expired_card"},
    {"customer_name": "Divya Rao", "cart_value_inr": 22000, "payment_method": "UPI", "error_code": "invalid_vpa"},
    {"customer_name": "Aditya Joshi", "cart_value_inr": 60000, "payment_method": "UPI", "error_code": "transaction_limit_exceeded"},
    {"customer_name": "Meera Pillai", "cart_value_inr": 9000, "payment_method": "UPI", "error_code": "partner_bank_downtime"},

    # --- Tier 3: Low-value drop-off (skips LLM on purpose — token economics rule) ---
    {"customer_name": "Arjun Kapoor", "cart_value_inr": 1500, "payment_method": "UPI", "error_code": "session_timeout"},

    # --- Tier 4: Real AI routing (all 4 LLM-eligible codes) ---
    {"customer_name": "Ananya Sharma", "cart_value_inr": 85000, "payment_method": "UPI", "error_code": "abandoned_after_decline"},
    {"customer_name": "Neha Gupta", "cart_value_inr": 45000, "payment_method": "Card", "error_code": "payment_cancelled"},
    {"customer_name": "Ishaan Verma", "cart_value_inr": 55000, "payment_method": "UPI", "error_code": "mandate_creation_abandoned"},

    # --- Tier 5: High-value safety override (routes through AI, then gets overridden) ---
    {"customer_name": "Rohan Verma", "cart_value_inr": 320000, "payment_method": "UPI", "error_code": "payment_cancelled"},
]

for payload in payloads:
    print(f"Firing Webhook for {payload['customer_name']} ({payload['error_code']})...")
    requests.post(url, json=payload)
    time.sleep(1)

print(f"Demo data seeded! {len(payloads)} transactions fired. Wait 5-8 seconds for background AI threads, then refresh.")