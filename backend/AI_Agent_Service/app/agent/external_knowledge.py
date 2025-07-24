# app/agent/external_knowledge.py
from openai import OpenAI
from app.config import OPENAI_API_KEY

client = OpenAI(api_key=OPENAI_API_KEY)

def external_knowledge(query):
    response = client.chat.completions.create(
        model="gpt-3.5-turbo",  # ✅ CHANGE: Faster than gpt-4
        messages=[
            {"role": "system", "content": "Trả lời ngắn gọn và súc tích trong 2-3 câu chính."},  # ✅ CHANGE: Shorter prompt
            {"role": "user", "content": query[:200]}  # ✅ CHANGE: Limit input length
        ],
        max_tokens=300,  # ✅ CHANGE: Limit response length  
        temperature=0    # ✅ CHANGE: Deterministic = faster
    )
    return response.choices[0].message.content