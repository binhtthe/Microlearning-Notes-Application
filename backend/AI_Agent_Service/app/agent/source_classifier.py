from openai import OpenAI
from app.config import OPENAI_API_KEY

client = OpenAI(api_key=OPENAI_API_KEY)

def classify_data_source(user_input: str) -> str:
    system_prompt = """
Bạn là Data Source Classifier cho AI Agent. Nhiệm vụ của bạn:
- Trả về "internal" nếu người dùng hỏi về các ghi chú cũ, đã từng note, đã học, đã ghi, đã lưu.
- Trả về "external" nếu người dùng muốn tìm hiểu kiến thức mới, nghiên cứu, tra cứu, học thêm.
Chỉ trả về internal hoặc external.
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
