# app/agent/embedding_store.py - SIMPLE VERSION
import numpy as np
from openai import OpenAI
from app.config import OPENAI_API_KEY, OPENAI_TIMEOUT
from app.db.repository.note_repository import NoteRepository
from decimal import Decimal

class EmbeddingStore:
    def __init__(self, note_repo: NoteRepository):
        self.client = OpenAI(
            api_key=OPENAI_API_KEY,
            timeout=OPENAI_TIMEOUT  # Simple timeout
        )
        self.model = "text-embedding-ada-002"
        self.note_repo = note_repo

    def embed_text(self, text: str) -> list[float]:
        """Simple timeout version"""
        try:
            response = self.client.embeddings.create(
                model=self.model,
                input=text[:4000]  # Shorter input to prevent timeout
            )
            return response.data[0].embedding
        except Exception as e:
            print(f"❌ Embedding failed: {e}")
            # Return zero vector fallback
            return [0.0] * 1536

    def build_and_store_embedding(self, note_id: str, content: str):
        """Simple version"""
        try:
            vector = self.embed_text(content)
            if all(x == 0.0 for x in vector):
                return False
            decimal_vector = self._convert_to_decimal(vector)
            self.note_repo.save_embedding(note_id, decimal_vector)
            return True
        except Exception as e:
            print(f"❌ Build embedding failed: {e}")
            return False

    def _convert_to_decimal(self, vector: list[float] | np.ndarray) -> list[Decimal]:
        if isinstance(vector, np.ndarray):
            vector = vector.tolist()
        return [Decimal(str(x)) for x in vector]

    def get_embeddings_by_user(self, user_id: str):
        try:
            notes = self.note_repo.get_all_notes_by_user(user_id)
            return [
                {
                    "note": note,
                    "embedding": [float(x) for x in note.get("EmbeddingVector", [])]
                }
                for note in notes if "EmbeddingVector" in note
            ]
        except Exception as e:
            print(f"❌ Get embeddings failed: {e}")
            return []