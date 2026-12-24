"""Tiered routing + safety guardrails. Gemini is mocked; no keys needed."""

from types import SimpleNamespace

import pytest

import reasoning_engine
from api import evaluate_ai_safety
from reasoning_engine import analyze_and_route


def event(error_code, cart_value=10000, name="Test User"):
    return SimpleNamespace(
        error_code=error_code, cart_value=cart_value, customer_name=name
    )


@pytest.mark.parametrize("code", ["aml_flagged", "suspected_fraud_or_blocked"])
def test_compliance_override_blocks_contact(code):
    result = analyze_and_route(event(code, cart_value=250000))
    assert result["type"] == "ERROR"
    assert "No communication" in result["message"]


@pytest.mark.parametrize(
    "code",
    [
        "incorrect_pin",
        "incorrect_cvv",
        "insufficient_funds",
        "expired_card",
        "invalid_vpa",
        "transaction_limit_exceeded",
        "partner_bank_downtime",
    ],
)
def test_deterministic_rules(code):
    assert analyze_and_route(event(code))["type"] == "RULE_BASED"


def test_low_value_cart_skips_llm(monkeypatch):
    def boom(*args):
        raise AssertionError("LLM must not be called for low-value carts")

    monkeypatch.setattr(reasoning_engine, "gemini_response", boom)
    result = analyze_and_route(event("session_timeout", cart_value=1500))
    assert result["type"] == "RULE_BASED"
    assert "RECOVER10" in result["message"]


def test_complex_code_routes_to_gemini(monkeypatch):
    monkeypatch.setattr(
        reasoning_engine,
        "gemini_response",
        lambda name, value, code: {"type": "AI_RESOLVED", "message": "mocked"},
    )
    result = analyze_and_route(event("payment_cancelled", cart_value=45000))
    assert result == {"type": "AI_RESOLVED", "message": "mocked"}


def test_unknown_code_human_review():
    assert analyze_and_route(event("something_new"))["type"] == "HUMAN_REVIEW"


def test_safety_high_value_human_review():
    result = evaluate_ai_safety({"generated_hinglish_sms": "hi"}, 320000)
    assert result["type"] == "HUMAN_REVIEW"


@pytest.mark.parametrize("msg", ["We guarantee recovery", "100% cashback", ""])
def test_safety_banned_or_empty(msg):
    result = evaluate_ai_safety({"generated_hinglish_sms": msg}, 5000)
    assert result["type"] == "HUMAN_REVIEW"


def test_safety_clean_message_passes():
    result = evaluate_ai_safety({"generated_hinglish_sms": "Please retry."}, 5000)
    assert result == {"type": "AI_RESOLVED", "message": "Please retry."}
