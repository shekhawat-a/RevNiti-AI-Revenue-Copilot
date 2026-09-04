from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

class PaymentEvent(db.Model):
    id = db.Column(db.String(50), primary_key=True)
    customer_name = db.Column(db.String(100), nullable=False)
    cart_value = db.Column(db.Float, nullable=False)
    payment_method = db.Column(db.String(50))
    error_code = db.Column(db.String(100), nullable=False)
    
    # Processing state
    routing_status = db.Column(db.String(50), default="PENDING") # AI, RULE, HUMAN_REVIEW, ERROR
    generated_message = db.Column(db.Text, nullable=True)
    is_resolved = db.Column(db.Boolean, default=False)