import openai
import os
import json
import time

openai.api_key = os.getenv("OPENAI_API_KEY")

MODEL_NAME = "gpt-4o"

def call_openai(prompt, retries=3):
    for attempt in range(retries):
        try:
            response = openai.ChatCompletion.create(
                model=MODEL_NAME,
                messages=[
                    {"role": "system", "content": "You are a helpful assistant."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.0,
                max_tokens=10
            )
            return response.choices[0].message.content.strip().lower()
        except Exception as e:
            if attempt == retries - 1:
                raise e
            time.sleep(2 ** attempt)

def classify_topic(text):
    classification_prompt = f"""
Đoạn văn sau thuộc lĩnh vực học thuật nào? Chỉ trả lời đúng 1 từ trong các nhãn sau:
[science, social_science, project, planning, other]

Input:
\"\"\"{text[:1000]}\"\"\"

Output:
"""
    try:
        topic = call_openai(classification_prompt)
        if topic not in ["science", "social_science", "project", "planning", "other"]:
            return "other"
        return topic
    except:
        return "other"

def lambda_handler(event, context):
    try:
        content = event.get("content")
        if not content or not isinstance(content, str):
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Missing or invalid 'content' field"})
            }

        topic = classify_topic(content)

        return {
            "statusCode": 200,
            "body": json.dumps({"topic": topic}),
            "headers": {"Content-Type": "application/json"}
        }

    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
