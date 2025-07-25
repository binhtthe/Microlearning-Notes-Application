from openai import OpenAI
from app.config import OPENAI_API_KEY
import re

client = OpenAI(api_key=OPENAI_API_KEY)

def note_quality_agent(user_input: str, user_id: str):
    system_prompt = """
Bạn là chuyên gia đánh giá chất lượng ghi chú học tập. 
Dựa trên nội dung ghi chú được cung cấp, hãy đánh giá theo 5 tiêu chí sau:

1. Mật độ kiến thức (Knowledge Density): % nội dung chứa thông tin hữu ích.
2. Đa dạng khái niệm (Concept Diversity): mức độ phong phú về số lượng khái niệm.
3. Cấu trúc logic (Logical Structure): tính mạch lạc, sắp xếp có hệ thống.
4. Độ sâu kiến thức (Depth of Knowledge): mức độ chi tiết và phân tích sâu.
5. Mức độ liên kết (Connectivity): sự kết nối giữa các ý tưởng, chủ đề.

Trả về kết quả dạng JSON, mỗi tiêu chí chấm từ 1 đến 10.
"""

    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_input}
        ]
    )

    result_text = response.choices[0].message.content


    result_text = re.sub(r"```(?:json)?\n?", "", result_text)
    result_text = result_text.replace("```", "").strip()
    # Cố gắng parse JSON trả về từ GPT
    import json
    try:
        evaluation = json.loads(result_text)
    except Exception as e:
        evaluation = {"error": "Lỗi khi parse JSON", "raw_output": result_text}

    return evaluation
