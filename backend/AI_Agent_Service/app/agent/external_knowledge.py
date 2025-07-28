# app/agent/external_knowledge.py - FIXED VERSION
from openai import OpenAI
from app.config import OPENAI_API_KEY, OPENAI_TIMEOUT

client = OpenAI(
    api_key=OPENAI_API_KEY,
    timeout=OPENAI_TIMEOUT
)

def external_knowledge(query):
    """Fixed version - neutral system prompt"""
    try:
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a helpful assistant. Provide clear, informative responses in the same language as the user's question. Be direct and avoid starting with confirmatory words like 'Yes', 'Correct', or 'Đúng'."},  # ✅ FIXED
                {"role": "user", "content": query[:1000]}  # ✅ INCREASED LENGTH
            ],
            max_tokens=300,  # ✅ INCREASED
            temperature=0.3  # ✅ SLIGHT CREATIVITY
        )
        return response.choices[0].message.content
    except Exception as e:
        print(f"❌ External knowledge failed: {e}")
        return "I'm having trouble accessing information. Please try a simpler question."