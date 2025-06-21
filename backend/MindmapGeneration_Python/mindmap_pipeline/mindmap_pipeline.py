import boto3
import json
import os

# Tên các Lambda function đã tồn tại
AI_EXTRACTION_FUNCTION = os.getenv("AI_EXTRACTION_FUNCTION", "AiExtractionServiceFunction")
MINDMAP_GENERATION_FUNCTION = os.getenv("MINDMAP_GENERATION_FUNCTION", "MindmapGenerationServiceFunction")

lambda_client = boto3.client("lambda")

def call_lambda(function_name, payload):
    try:
        response = lambda_client.invoke(
            FunctionName=function_name,
            InvocationType='RequestResponse',
            Payload=json.dumps(payload).encode("utf-8")
        )
        response_payload = response['Payload'].read()
        body = json.loads(response_payload)

        if 'body' in body and isinstance(body['body'], str):
            return json.loads(body['body'])  # trường hợp body là chuỗi JSON
        return body
    except Exception as e:
        print(f"[ERROR] Failed to call {function_name}: {e}")
        return {"error": str(e)}

def lambda_handler(event, context):
    try:
        note = event.get("note")
        if not note or not isinstance(note, str):
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Missing or invalid 'note' field"})
            }

        # Bước 1: Dùng cùng logic classify như ai_service.py (tạm mặc định là "other")
        topic = "other"  # Gợi ý: có thể gọi thêm classifier nếu bạn tách riêng sau này

        # Bước 2: Gọi AiExtractionServiceFunction
        ai_result = call_lambda(AI_EXTRACTION_FUNCTION, {
            "content": note
        })
        if "error" in ai_result:
            return {"statusCode": 500, "body": json.dumps({"error": ai_result["error"]})}

        atoms = ai_result.get("atoms", [])
        topic = ai_result.get("topic", topic)  # nếu bên extract có phân loại topic

        if not atoms:
            return {"statusCode": 400, "body": json.dumps({"error": "No atoms generated from note"})}

        # Bước 3: Gọi MindmapGenerationServiceFunction
        map_result = call_lambda(MINDMAP_GENERATION_FUNCTION, {
            "atoms": atoms,
            "topic": topic
        })
        if "error" in map_result:
            return {"statusCode": 500, "body": json.dumps({"error": map_result["error"]})}

        # ✅ Trả kết quả cuối cùng
        return {
            "statusCode": 200,
            "body": json.dumps({
                "topic": topic,
                "atoms": atoms,
                "mindmap": map_result.get("mindmap"),
                "atomCount": len(atoms),
                "warning": ai_result.get("warning") or map_result.get("warning")
            }),
            "headers": {"Content-Type": "application/json"}
        }

    except Exception as e:
        print(f"[FATAL ERROR] Pipeline failed: {e}")
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
