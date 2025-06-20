import openai
import os
import json
import re

openai.api_key = os.getenv("OPENAI_API_KEY")

MAX_ATOMS = 30  # 👈 Giới hạn atom gửi lên để tránh lỗi và quá tải

def generate_mindmap(atoms):
    warning = None

    # ⚠️ Nếu quá nhiều atom, chọn những cái quan trọng nhất
    if len(atoms) > MAX_ATOMS:
        atoms = sorted(atoms, key=lambda a: a.get("importance", 0.7), reverse=True)[:MAX_ATOMS]
        warning = f"Only the top {MAX_ATOMS} most important atoms were used to generate this mindmap."

    atom_lines = []
    for atom in atoms:
        line = f'(ID: {atom["id"]}) Title: "{atom.get("title", "")}", Tags: {atom.get("tags", [])}, Importance: {atom.get("importance", 0.7)}'
        atom_lines.append(line)
    atom_text = "\n".join(atom_lines)

    prompt = f"""
You are an advanced AI mindmap generator.

Your task is to return STRICT VALID JSON ONLY. No preamble, no explanation, no markdown, no code block. Output must be a pure JSON object.
🌐 Output titles and labels must be in the same language as the input atoms (do not translate to English).
Given the following list of atoms (short factual sentences), cluster them into a hierarchical mindmap structure using:

- Hierarchical Clustering
- Semantic Similarity
- Knowledge Graph-style grouping

✅ Requirements:
- Each node must have:
  - title: a meaningful label for the cluster/topic
  - atomIds: list of atom IDs included in this node
  - children: array of child nodes (same structure)
🧠 Rules:
- Use all atoms (no skipping, no duplicates)
- Use "title" to group and label nodes clearly.
- Use atom title as the key description (not full content)
- Create 3–5 main branches (high importance atoms or common tags).
- Subdivide each into 2–4 levels of children if semantically related.
- Every atom must be used **once and only once** via its `atomId`.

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
        max_tokens=3000
    )

    reply = response['choices'][0]['message']['content']
    print("[DEBUG] GPT reply: ", reply)

    match = re.search(r'(\{.*\})', reply, re.DOTALL)
    if not match:
        raise ValueError("Cannot extract JSON from response")
    json_str = match.group(1).strip()
    mindmap = json.loads(json_str)

    return mindmap, warning


def lambda_handler(event, context):
    print("[DEBUG] Raw event:", json.dumps(event))
    try:
        atoms = event.get("atoms", [])
        mindmap, warning = generate_mindmap(atoms)

        result = {
            "mindmap": mindmap,
            "atomCount": len(atoms)
        }

        if warning:
            result["warning"] = warning

        return {
            "statusCode": 200,
            "body": json.dumps(result),
            "headers": {"Content-Type": "application/json"}
        }

    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
