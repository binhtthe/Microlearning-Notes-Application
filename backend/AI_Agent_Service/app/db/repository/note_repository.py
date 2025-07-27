# app/db/repository/note_repository.py - SIMPLE VERSION (Remove complex imports)

import boto3
import os
import time
from boto3.dynamodb.conditions import Key
from decimal import Decimal
from botocore.config import Config
# ✅ SIMPLE: Just import TIMEOUTS, no circuit breaker
from app.config import TIMEOUTS

class NoteRepository:
    def __init__(self, aws_region=None, notes_table=None, dynamodb_client=None):
        self.aws_region = aws_region or os.getenv("AWS_REGION", "ap-southeast-1")
        self.notes_table = notes_table or os.getenv("NOTES_TABLE", "Notes")
        
        # ✅ Simple DynamoDB config
        config = Config(
            region_name=self.aws_region,
            retries={'max_attempts': 2, 'mode': 'adaptive'},
            connect_timeout=TIMEOUTS["dynamodb"],
            read_timeout=TIMEOUTS["dynamodb"] * 2,
            max_pool_connections=20
        )
        
        self.dynamodb = dynamodb_client or boto3.resource("dynamodb", config=config)
        self.table = self.dynamodb.Table(self.notes_table)
        
        # ✅ Simple cache
        self._cache = {}
        self._cache_ttl = 300  # 5 minutes

    def get_all_notes_by_user(self, user_id: str):
        print(f"🔍 [DEBUG] get_all_notes_by_user called with: {user_id}")
        """✅ Simple version with basic caching"""
        cache_key = f"user_notes_{user_id}"
        
        # Check cache first
        if cache_key in self._cache:
            cached_data = self._cache[cache_key]
            if time.time() - cached_data['timestamp'] < self._cache_ttl:
                return cached_data['notes']
        print(f"📦 [DEBUG] Cache MISS, querying DynamoDB...")
        
        try:
            print(f"🔍 Querying notes for user: {user_id}")
            response = self.table.query(
                IndexName="UserNotesIndex",
                KeyConditionExpression=Key("UserId").eq(user_id),
                Limit=50  # Limit results
            )
            notes = response.get("Items", [])
            
            print(f"🗄️ [DEBUG] DynamoDB response: {len(notes)} notes")
            print(f"🗄️ [DEBUG] First note sample: {notes[0] if notes else 'NONE'}")
            
            # Cache result
            self._cache[cache_key] = {
                'notes': notes,
                'timestamp': time.time()
            }
            
            print(f"✅ Found {len(notes)} notes for user {user_id}")
            return notes
            
        except Exception as e:
            print(f"❌ Get notes failed for user {user_id}: {e}")
            
            # Return cached data if available
            if cache_key in self._cache:
                print(f"🔄 Using stale cache for user {user_id}")
                return self._cache[cache_key]['notes']
            
            return []

    def get_note_by_id(self, note_id: str, user_id: str = None):
        """✅ Simple version"""
        try:
            if user_id:
                response = self.table.get_item(
                    Key={"NoteId": note_id, "UserId": user_id}
                )
                return response.get("Item", None)
            else:
                # Use cache if possible
                for cached_key, cached_data in self._cache.items():
                    if cached_key.startswith("user_notes_"):
                        for note in cached_data.get('notes', []):
                            if note.get("NoteId") == note_id:
                                return note
                return None
        except Exception as e:
            print(f"❌ Get note failed: {e}")
            return None

    def save_embedding(self, note_id: str, embedding: list, user_id: str = None):
        """✅ Simple version"""
        if not user_id:
            note = self.get_note_by_id(note_id)
            if not note:
                raise ValueError(f"Note with ID {note_id} not found")
            user_id = note.get("UserId")
            if not user_id:
                raise ValueError(f"Note {note_id} missing UserId field")
        
        # Convert embedding sang Decimal
        vector = [Decimal(str(x)) for x in embedding]
        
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
            print(f"✅ Saved embedding for note {note_id}")
            
            # Invalidate cache
            cache_key = f"user_notes_{user_id}"
            if cache_key in self._cache:
                del self._cache[cache_key]
            
            return True
            
        except Exception as e:
            print(f"❌ Failed to save embedding: {e}")
            return False

    def get_note_embeddings_by_user(self, user_id: str):
        """✅ Simple version"""
        try:
            notes = self.get_all_notes_by_user(user_id)
            return [
                {
                    "note": note,
                    "embedding": [float(x) for x in note.get("EmbeddingVector", [])]
                }
                for note in notes if "EmbeddingVector" in note
            ]
        except Exception as e:
            print(f"❌ Error getting embeddings: {e}")
            return []

    def find_note_details(self, note_id: str):
        """✅ Simple version - use cache first"""
        try:
            # Try cache first
            for cached_key, cached_data in self._cache.items():
                if cached_key.startswith("user_notes_"):
                    for note in cached_data.get('notes', []):
                        if note.get("NoteId") == note_id:
                            return {
                                "found": True,
                                "note": note,
                                "note_id": note.get("NoteId"),
                                "user_id": note.get("UserId"),
                                "title": note.get("Title", "No Title"),
                                "has_embedding": "EmbeddingVector" in note
                            }
            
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