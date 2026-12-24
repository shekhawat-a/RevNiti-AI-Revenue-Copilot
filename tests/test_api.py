"""HTTP layer: health, webhook validation/signature, dashboard metrics."""

import hashlib
import hmac
import json

import pytest

from app import create_app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.delenv("RAZORPAY_WEBHOOK_SECRET", raising=False)
    app = create_app(
        {
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": f"sqlite:///{tmp_path}/test.db",
        }
    )
    return app.test_client()


VALID = {
    "customer_name": "Priya Nair",
    "cart_value_inr": 12000,
    "payment_method": "Card",
    "error_code": "incorrect_cvv",
}


def test_health(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.get_json() == {"status": "ok"}


def test_webhook_accepts_and_processes(client):
    resp = client.post("/webhook/payment.failed", json=VALID)
    assert resp.status_code == 202
    assert resp.get_json()["event_id"]

    dash = client.get("/api/dashboard").get_json()
    assert dash["metrics"]["total_count"] == 1
    assert dash["metrics"]["total_processed_value"] == 12000
    assert dash["metrics"]["rule_deflection_rate"] == 100.0
    assert dash["events"][0]["type"] == "RULE_BASED"


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"customer_name": "A"},
        {**VALID, "cart_value_inr": "lots"},
        {**VALID, "cart_value_inr": -5},
        {**VALID, "customer_name": "  "},
        {**VALID, "error_code": None},
    ],
)
def test_webhook_rejects_invalid(client, payload):
    assert client.post("/webhook/payment.failed", json=payload).status_code == 400


def test_webhook_rejects_non_json(client):
    resp = client.post(
        "/webhook/payment.failed", data="nope", content_type="text/plain"
    )
    assert resp.status_code == 400


def test_webhook_signature_enforced_when_secret_set(client, monkeypatch):
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "test-secret")
    body = json.dumps(VALID).encode()

    bad = client.post(
        "/webhook/payment.failed", data=body, content_type="application/json"
    )
    assert bad.status_code == 401

    sig = hmac.new(b"test-secret", body, hashlib.sha256).hexdigest()
    good = client.post(
        "/webhook/payment.failed",
        data=body,
        content_type="application/json",
        headers={"X-Razorpay-Signature": sig},
    )
    assert good.status_code == 202


def test_dashboard_empty(client):
    dash = client.get("/api/dashboard").get_json()
    assert dash["metrics"] == {
        "total_processed_value": 0,
        "total_count": 0,
        "ai_recovery_rate": 0,
        "rule_deflection_rate": 0,
    }
