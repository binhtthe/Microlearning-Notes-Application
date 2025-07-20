import boto3
import os
from boto3.dynamodb.conditions import Key

# ✅ Load cấu hình DynamoDB từ .env
AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-1")
NOTES_TABLE = os.getenv("NOTES_TABLE", "Notes")

# ✅ Khởi tạo DynamoDB client
dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
notes_table = dynamodb.Table(NOTES_TABLE)

# ✅ Truy vấn toàn bộ notes của user (dùng GSI chuẩn)
def get_all_notes_by_user(user_id: str):
    response = notes_table.query(
        IndexName="UserNotesIndex",
        KeyConditionExpression=Key("UserId").eq(user_id)
    )
    items = response.get("Items", [])
    return items

# ✅ FIXED: Truy vấn 1 note theo NoteId - SỬ DỤNG COMPOSITE KEY
def get_note_by_id(note_id: str, user_id: str = None):
    """
    Get note by NoteId. 
    - If user_id provided: use direct get_item with composite key
    - If user_id not provided: use scan (slower but works)
    """
    if user_id:
        # Fast: Direct get with composite key
        response = notes_table.get_item(
            Key={
                "NoteId": note_id,
                "UserId": user_id
            }
        )
        return response.get("Item", None)
    else:
        # Slower: Scan to find the note
        response = notes_table.scan(
            FilterExpression=Key("NoteId").eq(note_id),
            Limit=1
        )
        items = response.get("Items", [])
        return items[0] if items else None

# ✅ NEW: Helper để tìm note với chỉ NoteId (scan)
def find_note_by_id_only(note_id: str):
    """
    Find note when only NoteId is known (uses scan)
    Returns both note data and UserId for future operations
    """
    response = notes_table.scan(
        FilterExpression=Key("NoteId").eq(note_id),
        Limit=1
    )
    items = response.get("Items", [])
    
    if items:
        note = items[0]
        return {
            "note": note,
            "user_id": note.get("UserId"),
            "found": True
        }
    else:
        return {
            "note": None,
            "user_id": None,
            "found": False
        }