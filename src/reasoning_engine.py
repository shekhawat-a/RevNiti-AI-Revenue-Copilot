from api import gemini_response 

def analyze_and_route(event):
    """
    Core Routing Engine: Analyzes transaction meta-data and routes transactions down the most 
    appropriate recovery path. The platform uses 0-cost rules and deterministic rules first to 
    safeguard unit economics and only escalates to the LLM for difficult and costly drop-offs.
    """
    error = event.error_code
    name = event.customer_name

    # 1. CRITICAL COMPLIANCE (Rule-based absolute override)
    if error in ["aml_flagged", "suspected_fraud_or_blocked"]:
        return {
            "type": "ERROR", 
            "message": "INTERNAL_LOG_ONLY: Account flagged for suspicious activity. No communication sent to user."
        }

    # 2. DETERMINISTIC RULES (Fast-path: 0 LLM Cost)
    if error in ["incorrect_pin", "incorrect_cvv"]:
        return {
            "type": "RULE_BASED", 
            "message": f"Hi {name}, your recent payment failed due to incorrect details (PIN/CVV). Tap here to securely retry your payment: [Link]"
        }
        
    if error == "insufficient_funds":
        return {
            "type": "RULE_BASED", 
            "message": f"Hi {name}, your payment could not be processed due to insufficient funds. Please check your balance and try again later."
        }
        
    if error == "expired_card":
        return {
            "type": "RULE_BASED", 
            "message": f"Hi {name}, your transaction failed because the card used appears to be expired. Please update your card details to complete your order: [Link]"
        }
        
    if error == "invalid_vpa":
        return {
            "type": "RULE_BASED", 
            "message": f"Hi {name}, your payment failed because the UPI ID entered is invalid. Please double-check your UPI ID (@okicici, @ybl, etc.) and retry: [Link]"
        }
        
    if error == "transaction_limit_exceeded":
        return {
            "type": "RULE_BASED", 
            "message": f"Hi {name}, your UPI transaction limit has been exceeded for the day. Please use Netbanking or a Card to complete your purchase: [Link]"
        }
        
    if error == "partner_bank_downtime":
        return {
            "type": "RULE_BASED", 
            "message": f"Hi {name}, your bank's UPI network is currently facing downtime. You can wait 15 minutes, or use a Card to complete your payment instantly: [Link]"
        }

    # 3. CONTEXTUAL AI ROUTING (Complex Drop-offs)
    if error in ["session_timeout", "abandoned_after_decline", "mandate_creation_abandoned", "payment_cancelled"]:
        # Token Economics Check: Skip AI for low value carts
        if event.cart_value < 2500:
            return {
                "type": "RULE_BASED",
                "message": f"Hi {name}, we noticed your payment didn't go through. Use code RECOVER10 for 10% off if you complete your order right now! [Link]"
            }
            
        # Route high-value abandoned carts to Gemini
        ai_decision = gemini_response(event.customer_name, event.cart_value, event.error_code)
        return ai_decision

    # 4. SAFETY FALLBACK
    return {
        "type": "HUMAN_REVIEW", 
        "message": f"Unknown error pattern '{error}'. Escalated to manual operator."
    }