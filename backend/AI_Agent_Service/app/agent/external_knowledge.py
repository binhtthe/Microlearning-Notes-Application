# app/agent/external_knowledge.py - STEP 2: Add Timeouts

from openai import OpenAI
from app.config import OPENAI_API_KEY, TIMEOUTS, get_circuit_breaker

# ✅ Client with timeout
client = OpenAI(
    api_key=OPENAI_API_KEY,
    timeout=TIMEOUTS["openai_api"]
)

# ✅ Circuit breaker
external_knowledge_breaker = get_circuit_breaker("openai_chat")

def external_knowledge(query):
    """✅ UPDATED: Add circuit breaker and timeout"""
    def _chat_completion():
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "Trả lời ngắn gọn và súc tích trong 2-3 câu chính."},
                {"role": "user", "content": query[:200]}
            ],
            max_tokens=300,
            temperature=0,
            timeout=TIMEOUTS["openai_api"]  # ✅ Explicit timeout
        )
        return response.choices[0].message.content
    
    try:
        return external_knowledge_breaker.call(_chat_completion)
    except Exception as e:
        print(f"❌ External knowledge failed: {e}")
        # ✅ Graceful fallback
        return f"I'm having trouble accessing external information right now. Please try rephrasing your question or ask about your existing notes."