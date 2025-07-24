# app/db/repository/note_repository.py - STEP 2: Add DynamoDB Timeouts

import boto3
import os
import time
from boto3.dynamodb.conditions import Key
from decimal import Decimal
from botocore.config import Config
from app.config import TIMEOUTS, get_circuit_breaker

class NoteRepository:
    def __init__(self, aws_region=None, notes_table=None, dynamodb_client=None):
        self.aws_region = aws_region or os.getenv("AWS_REGION", "ap-southeast-1")
        self.notes_table = notes_table or os.getenv("NOTES_TABLE", "Notes")
        
        # ✅ Configure DynamoDB with timeouts
        config = Config(
            region_name=self.aws_region,
            retries={'max_attempts': 2, 'mode': 'adaptive'},  # Reduce retries
            connect_timeout=TIMEOUTS["dynamodb"],    # 3 seconds
            read_timeout=TIMEOUTS["dynamodb"] * 2,   # 6 seconds
            max_pool_connections=20
        )
        
        self.dynamodb = dynamodb_client or boto3.resource("dynamodb", config=config)
        self.table = self.dynamodb.Table(self.notes_table)
        
        # ✅ Circuit breaker for DynamoDB
        self.circuit_breaker = get_circuit_breaker("dynamodb_operations")
        
        # ✅ Simple cache
        self._cache = {}
        self._cache_ttl = 300  # 5 minutes

    def get_all_notes_by_user(self, user_id: str):
        """✅ UPDATED: Add timeout and caching"""
        cache_key = f"user_notes_{user_id}"
        
        # Check cache first
        if cache_key in self._cache:
            cached_data = self._cache[cache_key]
            if time.time() - cached_data['timestamp'] < self._cache_ttl:
                return cached_data['notes']
        
        def _query_notes():
            response = self.table.query(
                IndexName="UserNotesIndex",
                KeyConditionExpression=Key("UserId").eq(user_id),
                Limit=50  # ✅ Limit results to prevent timeouts
            )
            return response.get("Items", [])
        
        try:
            # ✅ Use circuit breaker
            notes = self.circuit_breaker.call(_query_notes)
            
            # Cache result
            self._cache[cache_key] = {
                'notes': notes,
                'timestamp': time.time()
            }
            
            return notes
            
        except Exception as e:
            print(f"❌ Get notes failed for user {user_id}: {e}")
            
            # ✅ Return cached data if available (even if expired)
            if cache_key in self._cache:
                print(f"🔄 Using stale cache for user {user_id}")
                return self._cache[cache_key]['notes']
            
            return []  # ✅ Graceful fallback

    def get_note_by_id(self, note_id: str, user_id: str = None):
        """✅ UPDATED: Add timeout protection"""
        def _get_note():
            if user_id:
                response = self.table.get_item(
                    Key={"NoteId": note_id, "UserId": user_id}
                )
                return response.get("Item", None)
            else:
                # ✅ Avoid scan, use cache if possible
                for cached_key, cached_data in self._cache.items():
                    if cached_key.startswith("user_notes_"):
                        for note in cached_data.get('notes', []):
                            if note.get("NoteId") == note_id:
                                return note
                return None
        
        try:
            return self.circuit_breaker.call(_get_note)
        except Exception as e:
            print(f"❌ Get note failed: {e}")
            return None

    def save_embedding(self, note_id: str, embedding: list, user_id: str = None):
        """✅ UPDATED: Add timeout protection"""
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
        
        def _save_embedding():
            self.table.update_item(
                Key=composite_key,
                UpdateExpression="SET EmbeddingVector = :vec",
                ExpressionAttributeValues={":vec": vector}
            )
            return True
        
        try:
            self.circuit_breaker.call(_save_embedding)
            print(f"✅ Saved embedding for note {note_id} (User: {user_id})")
            
            # Invalidate cache for this user
            cache_key = f"user_notes_{user_id}"
            if cache_key in self._cache:
                del self._cache[cache_key]
            
            return True
            
        except Exception as e:
            print(f"❌ Failed to save embedding for note {note_id}: {str(e)}")
            return False

    def get_note_embeddings_by_user(self, user_id: str):
        """✅ UPDATED: Use cached notes"""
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
            print(f"❌ Error getting embeddings for user {user_id}: {e}")
            return []

    def find_note_details(self, note_id: str):
        """✅ UPDATED: Avoid scan, use cache first"""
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
            
            # If not in cache, skip scan to avoid timeout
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

    def clear_cache(self, user_id: str = None):
        """✅ NEW: Clear cache method"""
        if user_id:
            cache_key = f"user_notes_{user_id}"
            if cache_key in self._cache:
                del self._cache[cache_key]
                print(f"✅ Cleared cache for user: {user_id}")
        else:
            self._cache.clear()
            print("✅ Cleared all cache")

    def get_cache_stats(self):
        """✅ NEW: Cache statistics"""
        return {
            "cache_size": len(self._cache),
            "cache_keys": list(self._cache.keys()),
            "cache_ttl": self._cache_ttl
        }