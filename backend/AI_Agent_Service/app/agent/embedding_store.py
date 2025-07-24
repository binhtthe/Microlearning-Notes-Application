# app/agent/embedding_store.py - STEP 2: Add Timeouts

import numpy as np
from openai import OpenAI
from app.config import OPENAI_API_KEY, TIMEOUTS, get_circuit_breaker
from app.db.repository.note_repository import NoteRepository
from decimal import Decimal

class EmbeddingStore:
    def __init__(self, note_repo: NoteRepository):
        # ✅ Client with timeout
        self.client = OpenAI(
            api_key=OPENAI_API_KEY,
            timeout=TIMEOUTS["openai_api"]  # 8 seconds timeout
        )
        self.model = "text-embedding-ada-002"
        self.note_repo = note_repo
        
        # ✅ Circuit breaker for OpenAI
        self.circuit_breaker = get_circuit_breaker("openai_embedding")

    def embed_text(self, text: str) -> list[float]:
        """✅ UPDATED: Add timeout and circuit breaker protection"""
        def _embed():
            response = self.client.embeddings.create(
                model=self.model,
                input=text[:8000]  # ✅ Limit input length to prevent timeouts
            )
            return response.data[0].embedding
        
        try:
            # ✅ Use circuit breaker
            return self.circuit_breaker.call(_embed)
            
        except Exception as e:
            print(f"❌ Embedding failed: {e}")
            # ✅ Fallback: return zero vector instead of crashing
            return [0.0] * 1536  # Ada-002 dimension

    def build_and_store_embedding(self, note_id: str, content: str):
        """✅ UPDATED: Add timeout protection"""
        try:
            vector = self.embed_text(content)
            
            # Skip if fallback zero vector
            if all(x == 0.0 for x in vector):
                print(f"⚠️ Skipping zero embedding for note: {note_id}")
                return False
                
            decimal_vector = self._convert_to_decimal(vector)
            self.note_repo.save_embedding(note_id, decimal_vector)
            return True
            
        except Exception as e:
            print(f"❌ Build embedding failed for {note_id}: {e}")
            return False

    def _convert_to_decimal(self, vector: list[float] | np.ndarray) -> list[Decimal]:
        """Convert list float hoặc numpy array sang list Decimal"""
        if isinstance(vector, np.ndarray):
            vector = vector.tolist()
        return [Decimal(str(x)) for x in vector]

    def get_embeddings_by_user(self, user_id: str):
        """✅ UPDATED: Add timeout for database operation"""
        try:
            # ✅ Use circuit breaker for DB operations
            db_breaker = get_circuit_breaker("dynamodb_read")
            
            def _get_notes():
                return self.note_repo.get_all_notes_by_user(user_id)
            
            notes = db_breaker.call(_get_notes)
            
            return [
                {
                    "note": note,
                    "embedding": [float(x) for x in note.get("EmbeddingVector", [])]
                }
                for note in notes if "EmbeddingVector" in note
            ]
            
        except Exception as e:
            print(f"❌ Get embeddings failed for user {user_id}: {e}")
            return []  # ✅ Graceful fallback