import openai
import os
import json
import re

openai.api_key = os.getenv("OPENAI_API_KEY")

def generate_mindmap(atoms):
    atom_lines = []
    for atom in atoms:
        atom_lines.append(f'(ID: {atom["id"]}) "{atom["content"]}"')
    atom_text = "\n".join(atom_lines)

    prompt = f"""
You are an advanced AI mindmap generator.

Your task is to return STRICT VALID JSON ONLY. No preamble, no explanation, no markdown, no code block. Output must be a pure JSON object.

Given the following list of atoms (short factual sentences), cluster them into a hierarchical mindmap structure using:

- Hierarchical Clustering
- Semantic Similarity
- Knowledge Graph-style grouping

Each node in the mindmap must contain:
- title (short and meaningful)
- atomIds (list of ids from the input atoms)
- children (sub-clusters if applicable)

⚠️ Important constraints:
- You MUST include **every atomId exactly once** in the final mindmap.
- No atomId may be omitted or repeated.
- The resulting mindmap should be deeply nested if appropriate, with logical subtopics.

Here is the expected JSON format:
{{
  "title": "Main Topic",
  "children": [
    {{
      "title": "Subtopic A",
      "atomIds": ["atom-id-1", "atom-id-2"],
      "children": [
        {{
          "title": "Sub-subtopic A1",
          "atomIds": ["atom-id-3"],
          "children": []
        }}
      ]
    }},
    {{
      "title": "Subtopic B",
      "atomIds": ["atom-id-4"],
      "children": []
    }}
  ]
}}

Here are the input atoms:
{atom_text}
"""

    response = openai.ChatCompletion.create(
        model="gpt-4o",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3,
        max_tokens=4000
    )

    reply = response['choices'][0]['message']['content']
    print("[DEBUG] GPT reply: ", reply)

    match = re.search(r'(\{.*\})', reply, re.DOTALL)
    if not match:
        raise ValueError("Cannot extract JSON from response")
    json_str = match.group(1).strip()
    mindmap = json.loads(json_str)
    return mindmap

def lambda_handler(event, context):
    print("[DEBUG] Raw event:", json.dumps(event))
    try:
        atoms = event.get("atoms", [])
        mindmap = generate_mindmap(atoms)
        return {
            "statusCode": 200,
            "body": json.dumps({"mindmap": mindmap}),
            "headers": {"Content-Type": "application/json"}
        }
    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
