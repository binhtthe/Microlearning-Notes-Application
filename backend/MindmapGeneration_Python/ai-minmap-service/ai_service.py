import json
import uuid
import openai
import os

openai.api_key = os.getenv("OPENAI_API_KEY")

# Clustering content into small paragraph ~1000 words
def chunk_text(text, max_words=1000):
    words = text.split()
    chunks = []
    for i in range(0, len(words), max_words):
        chunk = " ".join(words[i:i + max_words])
        chunks.append(chunk)
    return chunks

# Prompt extract atom normalize by mindmap
PROMPT_TEMPLATE = '''
You are a precise and structured AI that extracts meaningful knowledge atoms from user study notes.

Your goal is to produce atomic knowledge units optimized for building semantic mindmaps.

Each atom must strictly follow this schema:
- id: UUID (generate if not provided)
- title: a short label (max 5–8 words) representing the core idea
- content: a factual, self-contained explanation (1–3 sentences, max ~50 words)
- type: one of ["definition", "fact", "process", "relationship", "concept"]
- importance: float [0.5 - 1.0]
- tags: exactly 3 lowercase keywords

Rules:
⚠️ Detect and use the same language as the original input. Output must be in the same language as the original note.
- Extract only meaningful, reusable units of knowledge.
- Avoid repeating the same content in multiple atoms.
- Use academically valid terminology.
- Do NOT include markdown, explanations, or formatting.
- Output must be **valid JSON array** only.

---

Note Content:
"""{chunk}"""

Return only JSON array:
[
  {{
    "id": "...",
    "content": "...",
    "type": "...",
    "importance": 0.8,
    "tags": ["...", "...", "..."]
  }}
]
'''

# Call OpenAI extract atoms for a paragraph
def extract_atoms_for_chunk(chunk):
    if not chunk.strip():
        return []

    prompt = PROMPT_TEMPLATE.format(chunk=chunk)
    response = openai.ChatCompletion.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": prompt}
        ],
        temperature=0.3,
        max_tokens=1000
    )
    raw = response.choices[0].message.content.strip()

    # ✅ Remove ```json wrapper if present
    if raw.startswith("```json"):
        raw = raw[len("```json"):].strip()
        if raw.endswith("```"):
            raw = raw[:-3].strip()

    try:
        atoms = json.loads(raw)
        # ✅ Fallback: auto-title if missing
        for atom in atoms:
            if "title" not in atom or not atom["title"].strip():
                atom["title"] = atom["content"][:40] + "..."
        return atoms
    except Exception as e:
        raise ValueError(f"Failed to parse OpenAI response: {e}. Raw content: {raw}")

# Main Lambda handler
def lambda_handler(event, context):
    try:
        content = event.get("content", "").strip()
        if not content:
            raise ValueError("Missing 'content'")

        MAX_CHUNKS = 5
        chunks = chunk_text(content)
        warning = None

        if len(chunks) > MAX_CHUNKS:
            warning = f"Extraction limited to the first {MAX_CHUNKS} chunks due to excessive note length."
            chunks = chunks[:MAX_CHUNKS]

        all_atoms = []
        for chunk in chunks:
            atoms = extract_atoms_for_chunk(chunk)
            all_atoms.extend(atoms)

        result = {"atoms": all_atoms}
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