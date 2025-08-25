import json
import time
import os
import uuid
import tiktoken
from openai import OpenAI

from utils.prompt_loader import get_prompt_template

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])

# Use GPT-3.5-turbo for cost-effective atom extraction
MODEL_NAME = "gpt-3.5-turbo"
MAX_TOKENS = 2000
MAX_CHUNKS = 3

# ✅ Define function schema for structured output
extract_atoms_fn = {
    "name": "extract_atoms",
    "description": "Extract a list of atoms from diverse content including academic notes, cultural content, geographical information, historical texts, and various other domains.",
    "parameters": {
        "type": "object",
        "properties": {
            "atoms": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "string"},
                        "title": {"type": "string"},
                        "content": {"type": "string"},
                        "type": {"type": "string"},
                        "importance": {"type": "number"},
                        "tags": {
                            "type": "array",
                            "items": {"type": "string"}
                        }
                    },
                    "required": ["id", "title", "content"]
                }
            }
        },
        "required": ["atoms"]
    }
}
# ✅ Chunk theo token
def chunk_by_token(text, max_tokens=MAX_TOKENS):
    enc = tiktoken.encoding_for_model(MODEL_NAME)
    words = text.split()
    chunks, current_chunk = [], []
    token_count = 0

    for word in words:
        word_tokens = len(enc.encode(word))
        if token_count + word_tokens > max_tokens:
            chunks.append(" ".join(current_chunk))
            current_chunk = [word]
            token_count = word_tokens
        else:
            current_chunk.append(word)
            token_count += word_tokens

    if current_chunk:
        chunks.append(" ".join(current_chunk))
    return chunks

# ✅ Call OpenAI using function_calling mode
def call_openai_function_call(prompt, retries=3):
    for attempt in range(retries):
        try:
            response = client.chat.completions.create(
                model=MODEL_NAME,
                messages=[
                    {"role": "system", "content": "You are a helpful assistant."},
                    {"role": "user", "content": prompt}
                ],
                functions=[extract_atoms_fn],
                function_call={"name": "extract_atoms"},
                temperature=0.3
            )

            arguments = response.choices[0].message.function_call.arguments
            parsed = json.loads(arguments)
            return parsed["atoms"]

        except Exception as e:
            print(f"[FunctionCall] Error: {e}")
            if attempt == retries - 1:
                raise e
            time.sleep(2 ** attempt)

# ✅ Tạo id nếu thiếu
def normalize_atom(atom):
    try:
        uuid_obj = uuid.UUID(str(atom.get("id", "")))
        atom["id"] = str(uuid_obj)  # normalize lại (đề phòng GPT ghi in hoa)
    except Exception:
        atom["id"] = str(uuid.uuid4())
    return atom

# ✅ Lambda handler
def lambda_handler(event, context):
    try:
        if isinstance(event, dict) and "body" in event:
            try:
                event = json.loads(event["body"])
            except Exception:
                pass

        content_raw = event.get("content")
        topic = event.get("topic", "default")

        if not isinstance(content_raw, str):
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Missing or invalid 'content'"})
            }

        content = content_raw.strip()
        if not content:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Empty content"})
            }

        chunks = chunk_by_token(content)[:MAX_CHUNKS]
        print(f"[INFO] Extracting atoms using topic: {topic}")
        print(f"[INFO] Total chunks: {len(chunks)}")

        prompt_template = get_prompt_template(topic)
        all_atoms, warnings = [], []

        for idx, chunk in enumerate(chunks):
            print(f"[CHUNK {idx+1}] Sending to OpenAI (length: {len(chunk)} chars)")
            prompt = prompt_template.replace("{chunk}", chunk)

            try:
                atoms = call_openai_function_call(prompt)
                atoms = [normalize_atom(atom) for atom in atoms]
                all_atoms.extend(atoms)
                print(f"[CHUNK {idx+1}] ✅ Extracted {len(atoms)} atoms via function calling")

            except Exception as e:
                msg = f"[CHUNK {idx+1}] ❌ OpenAI function call failed: {e}"
                warnings.append(msg)
                print(msg)

        return {
            "statusCode": 200,
            "body": json.dumps({
                "atoms": all_atoms,
                "atomCount": len(all_atoms),
                "warning": warnings if warnings else None
            })
        }

    except Exception as e:
        print(f"[FATAL ERROR] ❌ Lambda crashed: {e}")
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
