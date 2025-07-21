# app/db/repository/note_repository.py

import boto3
import os
from boto3.dynamodb.conditions import Key
from decimal import Decimal

class NoteRepository:
    def __init__(self, aws_region=None, notes_table=None, dynamodb_client=None):
        self.aws_region = aws_region or os.getenv("AWS_REGION", "ap-southeast-1")
        self.notes_table = notes_table or os.getenv("NOTES_TABLE", "Notes")
        self.dynamodb = dynamodb_client or boto3.resource("dynamodb", region_name=self.aws_region)
        self.table = self.dynamodb.Table(self.notes_table)

    def get_all_notes_by_user(self, user_id: str):
        """
        Lấy tất cả notes của user qua GSI UserNotesIndex
        """
        response = self.table.query(
            IndexName="UserNotesIndex",
            KeyConditionExpression=Key("UserId").eq(user_id)
        )
        return response.get("Items", [])

    def get_note_by_id(self, note_id: str, user_id: str = None):
        """
        FIXED: Lấy note theo composite key (NoteId + UserId)
        - Nếu có user_id: dùng get_item trực tiếp (nhanh)
        - Nếu không có user_id: dùng scan (chậm hơn)
        """
        if user_id:
            # Fast path: Direct get with composite key
            try:
                response = self.table.get_item(
                    Key={
                        "NoteId": note_id,
                        "UserId": user_id
                    }
                )
                return response.get("Item", None)
            except Exception as e:
                print(f"Error getting note {note_id} for user {user_id}: {e}")
                return None
        else:
            # Slow path: Scan when user_id unknown
            try:
                response = self.table.scan(
                    FilterExpression=Key("NoteId").eq(note_id),
                    Limit=1
                )
                items = response.get("Items", [])
                return items[0] if items else None
            except Exception as e:
                print(f"Error scanning for note {note_id}: {e}")
                return None

    def save_embedding(self, note_id: str, embedding: list, user_id: str = None):
        """
        FIXED: Lưu embedding vector với composite key đúng
        """
        # Nếu không có user_id, tìm note trước
        if not user_id:
            note = self.get_note_by_id(note_id)
            if not note:
                raise ValueError(f"Note with ID {note_id} not found")
            user_id = note.get("UserId")
            if not user_id:
                raise ValueError(f"Note {note_id} missing UserId field")
        
        # Convert embedding sang Decimal
        vector = [Decimal(str(x)) for x in embedding]
        
        # Update với composite key (NoteId + UserId)
        composite_key = {
            "NoteId": note_id,
            "UserId": user_id
        }
        
        try:
            self.table.update_item(
                Key=composite_key,
                UpdateExpression="SET EmbeddingVector = :vec",
                ExpressionAttributeValues={":vec": vector}
            )
            print(f"✅ Saved embedding for note {note_id} (User: {user_id})")
            return True
            
        except Exception as e:
            print(f"❌ Failed to save embedding for note {note_id}: {str(e)}")
            raise e

    def get_note_embeddings_by_user(self, user_id: str):
        """
        Lấy tất cả notes có embedding của user
        """
        notes = self.get_all_notes_by_user(user_id)
        return [
            {
                "note": note,
                "embedding": [float(x) for x in note.get("EmbeddingVector", [])]
            }
            for note in notes if "EmbeddingVector" in note
        ]

    def find_note_details(self, note_id: str):
        """
        NEW: Helper method để tìm note và trả về full info
        """
        try:
            response = self.table.scan(
                FilterExpression=Key("NoteId").eq(note_id),
                Limit=1
            )
            items = response.get("Items", [])
            
            if items:
                note = items[0]
                return {
                    "found": True,
                    "note": note,
                    "note_id": note.get("NoteId"),
                    "user_id": note.get("UserId"),
                    "title": note.get("Title", "No Title"),
                    "has_embedding": "EmbeddingVector" in note
                }
            else:
                return {
                    "found": False,
                    "note": None,
                    "note_id": note_id,
                    "user_id": None,
                    "title": None,
                    "has_embedding": False
                }
        except Exception as e:
            print(f"Error finding note {note_id}: {e}")
            return {
                "found": False,
                "note": None,
                "note_id": note_id,
                "error": str(e)
            }

    def debug_note_structure(self, note_id: str):
        """
        Debug method để hiểu structure của note
        """
        note_info = self.find_note_details(note_id)
        
        if note_info["found"]:
            note = note_info["note"]
            print(f"Note structure for {note_id}:")
            print(f"  UserId: {note_info['user_id']}")
            print(f"  Title: {note_info['title']}")
            print(f"  Has Embedding: {note_info['has_embedding']}")
            print(f"  All fields:")
            for key, value in note.items():
                value_preview = str(value)[:100] + "..." if len(str(value)) > 100 else str(value)
                print(f"    {key}: {type(value).__name__} = {value_preview}")
        else:
            print(f"Note {note_id} not found")
            if "error" in note_info:
                print(f"Error: {note_info['error']}")
        
        return note_info
    # THÊM VÀO CUỐI CLASS NoteRepository trong file app/db/repository/note_repository.py

    def get_all_user_ids(self):
        """Get tất cả User IDs trong database"""
        try:
            response = self.table.scan(
                ProjectionExpression="UserId",
                Limit=20
            )
            
            user_ids = set()
            for item in response.get("Items", []):
                if "UserId" in item:
                    user_ids.add(item["UserId"])
            
            return list(user_ids)
        except Exception as e:
            print(f"Error getting user IDs: {e}")
            return []

    def debug_user_notes(self, user_id: str):
        """Debug method để check user notes"""
        
        print(f"=== DEBUG USER NOTES ===")
        print(f"User ID: {user_id}")
        print(f"Table: {self.notes_table}")
        
        try:
            # 1. Test direct scan first
            print("\n1. TESTING DIRECT SCAN...")
            scan_response = self.table.scan(
                FilterExpression=Key("UserId").eq(user_id),
                Limit=5
            )
            scan_items = scan_response.get("Items", [])
            print(f"   Scan result: {len(scan_items)} items")
            
            # 2. Test GSI query
            print("\n2. TESTING GSI QUERY...")
            gsi_response = self.table.query(
                IndexName="UserNotesIndex",
                KeyConditionExpression=Key("UserId").eq(user_id)
            )
            gsi_items = gsi_response.get("Items", [])
            print(f"   GSI result: {len(gsi_items)} items")
            
            # 3. Compare results
            if scan_items and not gsi_items:
                print("❌ ISSUE: Scan finds items but GSI doesn't!")
                print("   → GSI might be out of sync")
            elif not scan_items and not gsi_items:
                print("❌ ISSUE: No items found with this UserId")
                print(f"   → Check if UserId '{user_id}' exists in database")
            elif scan_items and gsi_items:
                print("✅ Both scan and GSI working")
            
            # 4. Show sample data
            if scan_items:
                print(f"\n📝 Sample notes for user {user_id}:")
                for item in scan_items[:3]:
                    print(f"   - {item.get('Title', 'No Title')} (ID: {item.get('NoteId', 'N/A')})")
            
            return {
                "scan_count": len(scan_items),
                "gsi_count": len(gsi_items),
                "scan_items": scan_items,
                "gsi_items": gsi_items
            }
            
        except Exception as e:
            print(f"❌ Debug error: {e}")
            import traceback
            traceback.print_exc()
            return {"error": str(e)}

    def get_all_notes_by_user(self, user_id: str):
        """
        FIXED: Lấy tất cả notes của user với fallback mechanism
        """
        try:
            # TRY GSI FIRST
            print(f"🔍 Trying GSI query for user: {user_id}")
            gsi_response = self.table.query(
                IndexName="UserNotesIndex",
                KeyConditionExpression=Key("UserId").eq(user_id)
            )
            gsi_items = gsi_response.get("Items", [])
            
            if gsi_items:
                print(f"✅ GSI success: {len(gsi_items)} notes found")
                return gsi_items
            
            # FALLBACK TO SCAN if GSI returns empty
            print(f"⚠️  GSI returned 0 results, falling back to scan...")
            scan_response = self.table.scan(
                FilterExpression=Key("UserId").eq(user_id)
            )
            scan_items = scan_response.get("Items", [])
            
            if scan_items:
                print(f"✅ Scan fallback success: {len(scan_items)} notes found")
                print("🔧 Consider rebuilding GSI or checking GSI consistency")
            else:
                print(f"❌ No notes found for user {user_id} in both GSI and scan")
            
            return scan_items
            
        except Exception as e:
            print(f"❌ Error in get_all_notes_by_user: {e}")
            # FINAL FALLBACK: Return empty list
            return []
    
