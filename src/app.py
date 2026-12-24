"""RevNiti backend: failed-payment webhook ingestion + dashboard API.

Run locally:
    pip install -r requirements.txt
    python src/app.py            # http://127.0.0.1:5000

Configuration is via environment variables; see .env.example.
"""

import hashlib
import hmac
import os
import threading
import uuid

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

from models import PaymentEvent, db
from reasoning_engine import analyze_and_route

load_dotenv()

DEFAULT_CORS_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000"


def _env_flag(name):
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes"}


def _validate_payload(data):
    """Return (cleaned_fields, error_message). Exactly one is not None."""
    if not isinstance(data, dict):
        return None, "Request body must be a JSON object."

    customer_name = data.get("customer_name")
    if not isinstance(customer_name, str) or not customer_name.strip():
        return None, "customer_name is required and must be a non-empty string."

    error_code = data.get("error_code")
    if not isinstance(error_code, str) or not error_code.strip():
        return None, "error_code is required and must be a non-empty string."

    cart_value = data.get("cart_value_inr")
    if isinstance(cart_value, bool) or not isinstance(cart_value, (int, float)):
        return None, "cart_value_inr is required and must be a number."
    if cart_value < 0:
        return None, "cart_value_inr must not be negative."

    payment_method = data.get("payment_method")
    if payment_method is not None and not isinstance(payment_method, str):
        return None, "payment_method must be a string when provided."

    return {
        "customer_name": customer_name.strip(),
        "error_code": error_code.strip(),
        "cart_value": float(cart_value),
        "payment_method": payment_method,
    }, None


def _signature_valid(raw_body):
    """Razorpay-style HMAC-SHA256 check, enforced only when a secret is set."""
    secret = os.getenv("RAZORPAY_WEBHOOK_SECRET")
    if not secret:
        return True
    signature = request.headers.get("X-Razorpay-Signature", "")
    expected = hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def create_app(test_config=None):
    app = Flask(__name__)
    app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv(
        "DATABASE_URL", "sqlite:///payments.db"
    )
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    if test_config:
        app.config.update(test_config)

    origins = [
        o.strip()
        for o in os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS).split(",")
        if o.strip()
    ]
    CORS(app, origins=origins)

    db.init_app(app)
    with app.app_context():
        db.create_all()

    def background_processor(event_id):
        """Simulates async processing like Celery/Kafka with a thread."""
        with app.app_context():
            event = db.session.get(PaymentEvent, event_id)
            if event is None:
                return
            try:
                result = analyze_and_route(event)
                event.routing_status = result["type"]
                event.generated_message = result["message"]
            except Exception as exc:  # never leave an event stuck PENDING
                db.session.rollback()
                event = db.session.get(PaymentEvent, event_id)
                if event is not None:
                    event.routing_status = "ERROR"
                    event.generated_message = f"Processing failed: {exc}"
            db.session.commit()

    @app.route("/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok"})

    @app.route("/webhook/payment.failed", methods=["POST"])
    def payment_failed_webhook():
        """Ingest a failed-payment event, return 202, process async."""
        raw_body = request.get_data(cache=True)
        if not _signature_valid(raw_body):
            return jsonify({"error": "Invalid webhook signature."}), 401

        fields, error = _validate_payload(request.get_json(silent=True))
        if error:
            return jsonify({"error": error}), 400

        event_id = str(uuid.uuid4())
        db.session.add(PaymentEvent(id=event_id, **fields))
        db.session.commit()

        if not app.config.get("TESTING"):
            threading.Thread(
                target=background_processor, args=(event_id,), daemon=True
            ).start()
        else:
            background_processor(event_id)

        return (
            jsonify(
                {"status": "Webhook received, processing started", "event_id": event_id}
            ),
            202,
        )

    @app.route("/api/dashboard", methods=["GET"])
    def get_dashboard_data():
        """Events + live-computed metrics for the dashboard frontend."""
        events = PaymentEvent.query.all()
        results = [
            {
                "name": e.customer_name,
                "cart_value": e.cart_value,
                "error": e.error_code,
                "type": e.routing_status,
                "message": e.generated_message,
            }
            for e in events
        ]
        total_count = len(events)
        total_value = sum(e.cart_value or 0 for e in events)
        ai_resolved = sum(1 for e in events if e.routing_status == "AI_RESOLVED")
        rule_based = sum(1 for e in events if e.routing_status == "RULE_BASED")

        return jsonify(
            {
                "events": results,
                "metrics": {
                    "total_processed_value": total_value,
                    "total_count": total_count,
                    "ai_recovery_rate": round((ai_resolved / total_count) * 100, 1)
                    if total_count
                    else 0,
                    "rule_deflection_rate": round((rule_based / total_count) * 100, 1)
                    if total_count
                    else 0,
                },
            }
        )

    return app


app = create_app()

if __name__ == "__main__":
    app.run(
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "5000")),
        debug=_env_flag("FLASK_DEBUG"),
    )
