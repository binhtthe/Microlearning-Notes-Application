import os
import json
from openai import OpenAI

# Khởi tạo client OpenAI theo SDK mới
client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])

# Mở rộng VALID_TOPICS để hỗ trợ đa dạng nội dung hơn
VALID_TOPICS = [
    # Science & Technology
    "science.concept", "science.process", "science.research", "science.experiment",
    "technology.software", "technology.hardware", "technology.innovation",
    
    # Social & Humanities
    "social.relation", "social.history", "social.culture", "social.politics",
    "social.economics", "social.psychology", "social.sociology",
    
    # Culture & Arts
    "culture.tradition", "culture.festival", "culture.cuisine", "culture.art",
    "culture.music", "culture.literature", "culture.architecture",
    
    # Geography & Environment
    "geography.physical", "geography.human", "geography.climate", "geography.travel",
    "environment.conservation", "environment.sustainability", "environment.natural_resources",
    
    # History & Heritage
    "history.ancient", "history.medieval", "history.modern", "history.contemporary",
    "heritage.monuments", "heritage.traditions", "heritage.languages",
    
    # Business & Management
    "business.strategy", "business.marketing", "business.finance", "business.operations",
    "management.leadership", "management.project", "management.organization",
    
    # Education & Learning
    "education.teaching", "education.curriculum", "education.methodology",
    "learning.skills", "learning.knowledge", "learning.personal_development",
    
    # Health & Medicine
    "health.medical", "health.mental", "health.nutrition", "health.fitness",
    "medicine.traditional", "medicine.modern", "medicine.research",
    
    # Project & Planning
    "project.structure", "project.execution", "project.management",
    "planning.goal", "planning.resource", "planning.strategy", "planning.timeline",
    
    # Language & Communication
    "language.vocab", "language.grammar", "language.culture", "language.translation",
    "communication.public_speaking", "communication.writing", "communication.interpersonal",
    
    # Psychology & Behavior
    "psychology.development", "psychology.cognitive", "psychology.social",
    "behavior.analysis", "behavior.modification", "behavior.patterns",
    
    # Literature & Analysis
    "literature.analysis", "literature.creative", "literature.criticism",
    "case_study.analysis", "case_study.business", "case_study.research",
    
    # Philosophy & Religion
    "philosophy.ethics", "philosophy.logic", "philosophy.metaphysics",
    "religion.beliefs", "religion.practices", "religion.history",
    
    # Sports & Recreation
    "sports.physical", "sports.team", "sports.individual", "sports.training",
    "recreation.hobbies", "recreation.games", "recreation.outdoor",
    
    # Default fallback
    "general.overview", "general.mixed", "general.other"
]

def call_openai(prompt, model="gpt-3.5-turbo"):
    messages = [
        {
            "role": "system",
            "content": (
                "You are a topic classifier for diverse content including academic notes, cultural content, "
                "geographical information, historical texts, and various other domains. "
                "Analyze the content and return the most appropriate topic label. "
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
            max_tokens=30
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        print("Error in OpenAI classification:", e)
        return "general.overview"

def classify_topic(text):
    classification_prompt = f"""
Given the following content, identify the most appropriate topic category. 
Analyze the content for:
- Subject matter (science, culture, history, geography, etc.)
- Content type (concepts, processes, facts, analysis, etc.)
- Domain focus (academic, practical, cultural, etc.)

Only return ONE of the following valid labels (exact match, no explanation):

{', '.join(VALID_TOPICS)}

Content to classify:
\"\"\"{text[:1500]}\"\"\"

Output:
"""
    topic = call_openai(classification_prompt)
    if topic not in VALID_TOPICS:
        return "general.overview"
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
