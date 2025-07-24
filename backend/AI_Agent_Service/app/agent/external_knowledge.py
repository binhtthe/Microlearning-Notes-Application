# app/agent/external_knowledge.py - SIMPLE VERSION
from openai import OpenAI
from app.config import OPENAI_API_KEY, OPENAI_TIMEOUT

client = OpenAI(
    api_key=OPENAI_API_KEY,
    timeout=OPENAI_TIMEOUT
)

def external_knowledge(query):
    """Simple timeout version"""
    try:
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "Trả lời ngắn gọn trong 2-3 câu."},
                {"role": "user", "content": query[:100]}  # Very short input
            ],
            max_tokens=200,  # Shorter response
            temperature=0
        )
        return response.choices[0].message.content
    except Exception as e:
        print(f"❌ External knowledge failed: {e}")
        return "I'm having trouble accessing information. Please try a simpler question."
