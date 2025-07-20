# app/agent/embedding_store.py

import numpy as np
from openai import OpenAI
from app.config import OPENAI_API_KEY
from app.db.repository.note_repository import NoteRepository
from decimal import Decimal

class EmbeddingStore:
    def __init__(self, note_repo: NoteRepository):
        self.client = OpenAI(api_key=OPENAI_API_KEY)
        self.model = "text-embedding-ada-002"
        self.note_repo = note_repo

    def embed_text(self, text: str) -> list[float]:
        response = self.client.embeddings.create(
            model=self.model,
            input=text
        )
        # Trả về list float để đảm bảo downstream dễ xử lý
        return response.data[0].embedding

    def build_and_store_embedding(self, note_id: str, content: str):
        """
        Build embedding vector từ nội dung note và lưu lên DynamoDB (chuẩn Decimal format).
        """
        vector = self.embed_text(content)
        decimal_vector = self._convert_to_decimal(vector)
        self.note_repo.save_embedding(note_id, decimal_vector)

    def _convert_to_decimal(self, vector: list[float] | np.ndarray) -> list[Decimal]:
        """
        Convert list float hoặc numpy array sang list Decimal (bắt buộc để lưu lên DynamoDB)
        """
        if isinstance(vector, np.ndarray):
            vector = vector.tolist()
        return [Decimal(str(x)) for x in vector]

    def get_embeddings_by_user(self, user_id: str):
        """
        Trả về các embedding vector đã lưu từ DynamoDB.
        """
        notes = self.note_repo.get_all_notes_by_user(user_id)
        return [
            {
                "note": note,
                "embedding": [float(x) for x in note.get("EmbeddingVector", [])]
            }
            for note in notes if "EmbeddingVector" in note
        ]
