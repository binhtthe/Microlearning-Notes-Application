import re
import boto3
import json
import os

AI_EXTRACTION_FUNCTION = os.getenv("AI_EXTRACTION_FUNCTION", "AiExtractionServiceFunction")
MINDMAP_GENERATION_FUNCTION = os.getenv("MINDMAP_GENERATION_FUNCTION", "MindmapGenerationServiceFunction")
TOPIC_CLASSIFIER_FUNCTION = os.getenv("TOPIC_CLASSIFIER_FUNCTION", "TopicClassifierFunction")

lambda_client = boto3.client("lambda")

def normalize_atoms(atoms):
    for atom in atoms:
        if "id" in atom:
            atom["atomId"] = atom.pop("id")

def split_into_chunks_by_paragraph(text, max_len=1200):
    paragraphs = re.split(r'\n{2,}', text.strip())
    chunks = []
    current = ""

    for para in paragraphs:
        if len(current) + len(para) <= max_len:
            current += para + "\n\n"
        else:
            chunks.append(current.strip())
            current = para + "\n\n"

    if current.strip():
        chunks.append(current.strip())

    return chunks

def call_lambda(function_name, payload):
    response = lambda_client.invoke(
        FunctionName=function_name,
        InvocationType='RequestResponse',
        Payload=json.dumps({ "body": json.dumps(payload) })  # ✅ giữ nguyên format chuẩn hóa
    )
    response_payload = json.loads(response['Payload'].read().decode())
    print(f"Response from {function_name}: {response_payload}")
    return json.loads(response_payload.get("body", "{}"))

def lambda_handler(event, context):
    try:
        note = event.get("note")
        if not note or not isinstance(note, str):
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Missing or invalid 'note' field"})
            }

        # Bước 1: Phân loại chủ đề
        classifier_result = call_lambda(TOPIC_CLASSIFIER_FUNCTION, {
            "content": note
        })
        if "error" in classifier_result:
            return {
                "statusCode": 500,
                "body": json.dumps({"error": "Failed to classify topic"})
            }

        topic = classifier_result.get("topic", "default")
        print(f"[INFO] Classified topic: {topic}")

        # Bước 2: Sinh atoms
        chunks = split_into_chunks_by_paragraph(note)
        all_atoms = []
        warnings = []

        for idx, chunk in enumerate(chunks[:5]):
            print(f"[Chunk {idx+1}] Sending to AI extraction")
            result = call_lambda(AI_EXTRACTION_FUNCTION, {
                "content": chunk,
                "topic": topic
            })
            all_atoms.extend(result.get("atoms", []))
            if "warning" in result:
                warnings.extend(result["warning"] if isinstance(result["warning"], list) else [result["warning"]])

        if not all_atoms:
            return {
                "statusCode": 400,
                "body": json.dumps({
                    "error": "No atoms generated from note",
                    "warning": warnings
                })
            }

        # Bước 3: Sinh mindmap
        map_result = call_lambda(MINDMAP_GENERATION_FUNCTION, {
            "atoms": all_atoms,
            "topic": topic
        })
        if "error" in map_result:
            return {"statusCode": 500, "body": json.dumps({"error": map_result["error"]})}

        try:
            NOTE_ID = event.get("noteId")
            USER_ID = event.get("userId")
            MINDMAP_ORCHESTRATION_FUNCTION = os.getenv("MINDMAP_ORCHESTRATION_FUNCTION", "MindmapOrchestrationFunction")

            mindmap_data = map_result.get("mindmap")

            normalize_atoms(all_atoms)
            if NOTE_ID and USER_ID:
                print(f"[Pipeline] Triggering .NET Lambda to save mindmap: noteId={NOTE_ID}, userId={USER_ID}")
                lambda_client.invoke(
            FunctionName=MINDMAP_ORCHESTRATION_FUNCTION,
            InvocationType="Event",
            Payload=json.dumps({
                "noteId": NOTE_ID,
                "userId": USER_ID,
                "note": note,
                "mindmap": mindmap_data,
                "atoms": all_atoms
            }).encode("utf-8")
        )
            else:
                print("[WARN] Missing noteId or userId.")
        except Exception as e:
            print(f"[ERROR] Failed to call .NET Lambda: {e}")
            
        return {
            "statusCode": 200,
            "body": json.dumps({
                "topic": topic,
                "atoms": all_atoms,
                "mindmap": map_result.get("mindmap"),
                "atomCount": len(all_atoms),
                "warning": warnings if warnings else None
            }),
            "headers": {"Content-Type": "application/json"}
        }

    except Exception as e:
        print(f"[FATAL ERROR] Pipeline failed: {e}")
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
