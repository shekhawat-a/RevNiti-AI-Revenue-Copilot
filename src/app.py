from flask import Flask, request, jsonify
from flask_cors import CORS 
from models import db, PaymentEvent
from reasoning_engine import analyze_and_route
import threading
import uuid

app = Flask(__name__)
CORS(app) 

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///payments.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db.init_app(app)

with app.app_context():
    db.create_all()

def background_processor(event_id):
    """Simulates async processing like Celery/Kafka"""
    with app.app_context():
        event = PaymentEvent.query.get(event_id)
        if event:
            result = analyze_and_route(event)
            event.routing_status = result['type']
            event.generated_message = result['message']
            db.session.commit()

@app.route('/webhook/payment.failed', methods=['POST'])
def payment_failed_webhook():
    """
    Payment Gateway Webhook Endpoint:
    Ingests failed payment events, commits raw data, and instantly returns a 
    202 Accepted to prevent gateway timeouts before async processing begins.
    """
    data = request.json
    
    event_id = str(uuid.uuid4())
    new_event = PaymentEvent(
        id=event_id,
        customer_name=data.get('customer_name'),
        cart_value=data.get('cart_value_inr'),
        payment_method=data.get('payment_method'),
        error_code=data.get('error_code')
    )
    db.session.add(new_event)
    db.session.commit()

    thread = threading.Thread(target=background_processor, args=(event_id,))
    thread.start()

    return jsonify({"status": "Webhook received, processing started", "event_id": event_id}), 202

@app.route('/api/dashboard', methods=['GET'])
def get_dashboard_data():
    """React frontend calls this to populate the UI"""
    events = PaymentEvent.query.all()
    
    results = [{
        "name": e.customer_name,
        "cart_value": e.cart_value,           
        "error": e.error_code,
        "type": e.routing_status,
        "message": e.generated_message,
    } for e in events]
    total_value = sum(e.cart_value for e in events) if events else 0
    total_count = len(events)
    ai_resolved = sum(1 for e in events if e.routing_status == "AI_RESOLVED")
    rule_based = sum(1 for e in events if e.routing_status == "RULE_BASED")

    return jsonify({
        "events": results,
        "metrics": {
            "total_processed_value": total_value,
            "total_count": total_count,
            "ai_recovery_rate": round((ai_resolved / total_count) * 100, 1) if total_count else 0,
            "rule_deflection_rate": round((rule_based / total_count) * 100, 1) if total_count else 0
        }
    })

if __name__ == '__main__':
    app.run(port=5000, debug=True)