"""Gemini integration and deterministic safety guardrails.

Uses the current ``google-genai`` SDK (``google.genai``). The client is
created lazily so importing this module — and running the deterministic
routing tiers and tests — does not require an API key.
"""

import json
import os

from dotenv import load_dotenv

load_dotenv()

MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")

_client = None


def _get_client():
    global _client
    if _client is None:
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is not set")
        from google import genai

        _client = genai.Client(api_key=api_key)
    return _client


def gemini_response(customer_name, cart_value, error_code):
    """Ask Gemini for a recovery SMS, then run it through the guardrails."""
    prompt = f"""
    You are an AI Revenue Recovery Agent for a major Fintech company.
    A customer abandoned a transaction. Write a persuasive, polite,
    2-sentence Hinglish SMS to convince them to complete the payment.

    Customer Name: {customer_name}
    Cart Value: ₹{cart_value}
    Error Code: {error_code}

    You MUST return a valid JSON object using exactly this format:
    {{
        "generated_hinglish_sms": "<write your message here>"
    }}
    """

    try:
        from google.genai import types

        response = _get_client().models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
            ),
        )
        ai_data = json.loads(response.text)
        return evaluate_ai_safety(ai_data, cart_value)
    except Exception as e:
        return {"type": "ERROR", "message": f"LLM Routing Failed: {e}"}


def evaluate_ai_safety(ai_text_dict, cart_value):
    """Deterministic guardrails applied to every LLM-generated message."""
    message = (ai_text_dict or {}).get("generated_hinglish_sms", "") or ""

    if not message.strip():
        return {"type": "HUMAN_REVIEW", "message": "Empty AI message. Routed to manual."}

    # High-value transactions with LLM generation MUST be human reviewed.
    if cart_value is not None and cart_value > 200000:
        return {"type": "HUMAN_REVIEW", "message": "High-value cart. Routed to recovery analyst."}

    # Prevent hallucinated promises / banned phrases.
    bad_words = ["guarantee", "100%", "free money", "scam"]
    if any(word in message.lower() for word in bad_words):
        return {"type": "HUMAN_REVIEW", "message": "Safety threshold breached. Routed to manual."}

    return {"type": "AI_RESOLVED", "message": message}
