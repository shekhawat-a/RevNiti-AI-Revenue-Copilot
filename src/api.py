import os
import json
import google.generativeai as genai
from google.generativeai.types import GenerationConfig
from dotenv import load_dotenv

load_dotenv()

genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

# FIX 1: We must actually initialize the model before we can use it!
model = genai.GenerativeModel("gemini-3.1-flash-lite")


def gemini_response(customer_name, cart_value, error_code):
    # FIX 3: Added exact JSON schema instructions to the prompt.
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
        # Forcing Native JSON output - NO STRING PARSING REQUIRED
        response = model.generate_content(
            prompt,
            generation_config=GenerationConfig(
                response_mime_type="application/json",
            )
        )
        
        # Parse the guaranteed JSON
        ai_data = json.loads(response.text)
        
        # We pass the dictionary to the safety evaluator
        return evaluate_ai_safety(ai_data, cart_value)

    except Exception as e:
        return {"type": "ERROR", "message": f"LLM Routing Failed: {str(e)}"}

def evaluate_ai_safety(ai_text_dict, cart_value):
    """Deterministic Evaluator (Guardrails)"""
    # Safely gets the message using the exact key we forced the LLM to output
    message = ai_text_dict.get("generated_hinglish_sms", "")
    
    # 1. High value transactions with LLM generation MUST be human reviewed
    if cart_value > 200000:
        return {"type": "HUMAN_REVIEW", "message": "High-value cart. Routed to recovery analyst."}
    
    # 2. Prevent Hallucination / Bad words (Basic Guardrail)
    bad_words = ["guarantee", "100%", "free money", "scam"]
    if any(word in message.lower() for word in bad_words):
         return {"type": "HUMAN_REVIEW", "message": "Safety threshold breached. Routed to manual."}

    # 3. If it passes all safety checks, approve it!
    return {"type": "AI_RESOLVED", "message": message}
