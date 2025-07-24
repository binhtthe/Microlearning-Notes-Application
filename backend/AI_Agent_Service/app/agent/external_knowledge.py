from openai import OpenAI
from app.config import OPENAI_API_KEY

client = OpenAI(api_key=OPENAI_API_KEY)

def external_knowledge(query):
    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": "Bạn là chuyên gia microlearning, hãy trả lời câu hỏi dưới đây."},
            {"role": "user", "content": query}
        ]
    )
    return response.choices[0].message.content
