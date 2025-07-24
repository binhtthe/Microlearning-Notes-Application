import openai
import os
import json
import re

# Load OpenAI API Key từ biến môi trường
openai.api_key = os.getenv("OPENAI_API_KEY")

def evaluate_note_quality(note_content, atoms):
    atom_lines = []
    for atom in atoms:
        atom_lines.append(f'(ID: {atom["id"]}) "{atom["content"]}"')
    atom_text = "\n".join(atom_lines)

    prompt = f"""
You are an AI note quality evaluator.

Given the following note content and extracted atoms, evaluate:

1. Knowledge Density: Calculate atoms per 100 words.
2. Concept Diversity: Are concepts varied?
3. Logical Coherence: Is content well organized?
4. Depth of Knowledge: Are processes, relationships involved?
5. Semantic Linkage: How well are atoms interconnected?

Provide:
- Improvement Suggestions
- 2 Example Expansions.

Strictly output valid JSON:
{{
  "knowledgeDensity": <float>,
  "conceptDiversity": "<string>",
  "logicalCoherence": "<string>",
  "depthOfKnowledge": "<string>",
  "semanticLinkage": "<string>",
  "suggestions": "<string>",
  "examples": ["<string>", "<string>"]
}}

Note Content:

\"\"\"{note_content}\"\"\"

Atoms:

{atom_text}
"""

    response = openai.ChatCompletion.create(
        model="gpt-3.5-turbo",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3,
        max_tokens=1000
    )

    reply = response['choices'][0]['message']['content']
    match = re.search(r'{.*}', reply, re.DOTALL)
    if not match:
        raise ValueError("Cannot extract valid JSON from GPT response")

    evaluation = json.loads(match.group(0))
    return evaluation

def lambda_handler(event, context):
    try:
        body = json.loads(event['body'])
        note_content = body.get("noteContent", "")
        atoms = body.get("atoms", [])

        evaluation = evaluate_note_quality(note_content, atoms)
        return {
            "statusCode": 200,
            "body": json.dumps({"evaluation": evaluation}),
            "headers": {"Content-Type": "application/json"}
        }
    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
