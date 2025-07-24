import os
import json
from openai import OpenAI

# Khởi tạo client OpenAI theo SDK mới
client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])

VALID_TOPICS = [
    "science.concept", "science.process", "science.research",
    "social.relation", "social.history",
    "project.structure", "planning.goal", "planning.resource",
    "language.vocab", "psychology.development",
    "literature.analysis", "case_study.analysis"
]

def call_openai(prompt, model="gpt-3.5-turbo"):
    messages = [
        {
            "role": "system",
            "content": (
                "You are a topic classifier for academic notes. "
                "Only return one of the valid topic labels. No explanation."
            )
        },
        {
            "role": "user",
            "content": prompt
        }
    ]

    try:
        response = client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=0,
            max_tokens=20
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        print("Error in OpenAI classification:", e)
        return "default"

def classify_topic(text):
    classification_prompt = f"""
Given the following academic note, identify the most appropriate topic category. 
Only return ONE of the following valid labels (exact match, no explanation):

[science.concept, science.process, science.research, social.relation, social.history, 
project.structure, planning.goal, planning.resource, language.vocab, psychology.development, 
literature.analysis, case_study.analysis]

Text:
\"\"\"{text[:1000]}\"\"\"

Output:
"""
    topic = call_openai(classification_prompt)
    if topic not in VALID_TOPICS:
        return "default"
    return topic

def lambda_handler(event, context):
    body = event.get("body")
    if not body:
        return {
            "statusCode": 400,
            "body": json.dumps({"error": "Missing or empty body"})
        }

    if isinstance(body, str):
        try:
            body = json.loads(body)
        except json.JSONDecodeError:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Body is not valid JSON"})
            }

    note = body.get("content")
    if not note:
        return {
            "statusCode": 400,
            "body": json.dumps({"error": "Missing 'content' in body"})
        }

    topic = classify_topic(note)

    return {
        "statusCode": 200,
        "body": json.dumps({"topic": topic})
    }
