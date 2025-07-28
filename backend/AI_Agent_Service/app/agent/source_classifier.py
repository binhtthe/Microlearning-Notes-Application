from openai import OpenAI
from app.config import OPENAI_API_KEY

client = OpenAI(api_key=OPENAI_API_KEY)

def classify_data_source(user_input: str) -> str:
    system_prompt = """
You are a Data Source Classifier for AI Agent. Your task:
- Return "internal" if user asks about old notes, previously saved content, past learning, or existing knowledge
- Return "external" if user wants to learn new information, research, lookup, or study new topics
Only return "internal" or "external".
"""

    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_input}
        ]
    )

    result = response.choices[0].message.content.strip().lower()
    return result if result in ["internal", "external"] else "external"
