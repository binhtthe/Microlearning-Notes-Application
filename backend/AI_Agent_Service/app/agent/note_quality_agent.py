# app/agent/note_quality_agent.py - POTENTIALLY KEEP VIETNAMESE (for Vietnamese users)

from openai import OpenAI
from app.config import OPENAI_API_KEY
import re

client = OpenAI(api_key=OPENAI_API_KEY)

def note_quality_agent(user_input: str, user_id: str):
    """Note: Keeping Vietnamese for this tool as it's specifically for Vietnamese note evaluation"""
    system_prompt = """
You are an expert in evaluating learning note quality. 
Based on the provided note content, please evaluate according to these 5 criteria:

1. Knowledge Density: % of content containing useful information
2. Concept Diversity: richness in number of concepts covered
3. Logical Structure: coherence and systematic organization
4. Depth of Knowledge: level of detail and deep analysis
5. Connectivity: connections between ideas and topics

Return results in JSON format, scoring each criterion from 1 to 10.
Do not start your response with confirmatory words.
"""

    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_input}
        ]
    )

    result_text = response.choices[0].message.content

    # Clean up any JSON formatting
    result_text = re.sub(r"```(?:json)?\n?", "", result_text)
    result_text = result_text.replace("```", "").strip()
    
    # Try to parse JSON from GPT response
    import json
    try:
        evaluation = json.loads(result_text)
    except Exception as e:
        evaluation = {"error": "JSON parsing error", "raw_output": result_text}

    return evaluation