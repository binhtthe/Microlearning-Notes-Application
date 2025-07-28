# app/agent/semantic_search.py - FIXED VIETNAMESE PROMPTS

import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from app.agent.embedding_store import EmbeddingStore
from app.config import create_openai_client
import re
import json

client = create_openai_client()

class SemanticSearchService:
    def __init__(self, embedding_store: EmbeddingStore):
        self.embedding_store = embedding_store

    def embed_query(self, query: str):
        return np.array(self.embedding_store.embed_text(query))

    def analyze_search_intent(self, user_input: str) -> dict:
        """
        ✅ FIXED: English system prompt instead of Vietnamese
        """
        system_prompt = """
Analyze the user query and determine search intent. Respond with JSON format:
{
    "search_type": "internal|external|hybrid|clarify",
    "confidence": 0.0-1.0,
    "reasoning": "explanation in original language",
    "suggested_query": "optimized query in original language"
}

RULES:
- "internal": search in personal notes (keywords: "my notes", "tôi có", "ghi chú của tôi", "đã note", "hôm qua tôi", "trong notes")
- "external": research new info (keywords: "research", "nghiên cứu", "tìm hiểu", "learn about", "học thêm", "giải thích")
- "hybrid": both (keywords: "compare with", "so sánh với", "bổ sung")
- "clarify": unclear intent

Respond in the same language as the query.
"""
        
        try:
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_input}
                ]
            )
            result = json.loads(response.choices[0].message.content.strip())
            return result
        except:
            return {
                "search_type": "internal",  # Default to internal
                "confidence": 0.7,
                "reasoning": "Default internal search",
                "suggested_query": user_input
            }

    def extract_keywords(self, text: str) -> list:
        """
        Extract keywords từ text
        """
        stopwords = {
            "của", "tôi", "là", "và", "hoặc", "với", "trong", "về", 
            "cho", "đến", "từ", "này", "đó", "những", "các", "một",
            "có", "được", "sẽ", "đã", "đang", "để", "khi", "nếu",
            "tìm", "kiếm", "ghi", "chú", "note", "search"
        }
        
        words = re.findall(r'\b\w{3,}\b', text.lower())
        keywords = [w for w in words if w not in stopwords]
        return keywords[:5]

    def keyword_search(self, user_id: str, query: str) -> list:
        """
        Keyword-based search bổ sung cho semantic search - FIXED CONTENT
        """
        try:
            all_notes = self.embedding_store.note_repo.get_all_notes_by_user(user_id)
            keywords = self.extract_keywords(query.lower())
            
            keyword_results = []
            for note in all_notes:
                content = note.get("Content", "").lower()
                title = note.get("Title", "").lower()
                full_content = note.get("Content", "")  # ADDED: Get full content
                
                score = 0
                matches = []
                
                for keyword in keywords:
                    if keyword in content:
                        score += 2
                        matches.append(f"content:{keyword}")
                    if keyword in title:
                        score += 3
                        matches.append(f"title:{keyword}")
                
                if score > 0:
                    keyword_results.append({
                        "noteId": note["NoteId"],
                        "title": note.get("Title", "No Title"),
                        "snippet": content[:300],
                        "content": full_content,      # ADDED: Full content
                        "note": note,                 # ADDED: Full note object
                        "score": score / (len(keywords) * 3),
                        "matches": matches,
                        "search_type": "keyword"
                    })
            
            keyword_results.sort(key=lambda x: x["score"], reverse=True)
            return keyword_results[:5]
            
        except Exception as e:
            print(f"Keyword search error: {e}")
            return []

    def combine_results(self, semantic_results: list, keyword_results: list) -> list:
        """
        Kết hợp semantic và keyword results - PRESERVE FULL CONTENT
        """
        combined_scores = {}
        
        # Add semantic results (weight: 0.7)
        for result in semantic_results:
            note_id = result["noteId"]
            combined_scores[note_id] = {
                "note_data": result,
                "semantic_score": result["score"] * 0.7,
                "keyword_score": 0,
                "combined_score": result["score"] * 0.7
            }
        
        # Add keyword results (weight: 0.3)
        for result in keyword_results:
            note_id = result["noteId"]
            keyword_score = result["score"] * 0.3
            
            if note_id in combined_scores:
                combined_scores[note_id]["keyword_score"] = keyword_score
                combined_scores[note_id]["combined_score"] += keyword_score
                # PRESERVE content from semantic if available, else use keyword
                if "content" not in combined_scores[note_id]["note_data"] and "content" in result:
                    combined_scores[note_id]["note_data"]["content"] = result["content"]
                    combined_scores[note_id]["note_data"]["note"] = result["note"]
            else:
                combined_scores[note_id] = {
                    "note_data": result,
                    "semantic_score": 0,
                    "keyword_score": keyword_score,
                    "combined_score": keyword_score
                }
        
        # Convert to list and sort
        combined_list = []
        for note_id, data in combined_scores.items():
            result = data["note_data"].copy()
            result["combined_score"] = data["combined_score"]
            result["semantic_component"] = data["semantic_score"]
            result["keyword_component"] = data["keyword_score"]
            combined_list.append(result)
        
        combined_list.sort(key=lambda x: x["combined_score"], reverse=True)
        return combined_list[:5]

    def search(self, user_id: str, query: str, top_k: int = 5):
        """
        Enhanced search với semantic + keyword - FIXED CONTENT TRUNCATION
        """
        # ✅ FIXED: English prompt engineering cho embedding
        query_text = f"Search query: {query}. Find related content in learning notes."
        query_vector = np.array(self.embedding_store.embed_text(query_text))

        user_embeddings = self.embedding_store.get_embeddings_by_user(user_id)

        # Dynamic threshold - LOWER for broader search
        min_score = 0.3 if len(query.split()) < 5 else 0.5  # REDUCED from 0.5/0.7

        # 1. Semantic search
        semantic_results = []
        for item in user_embeddings:
            note = item["note"]
            embedding = np.array(item["embedding"])
            score = cosine_similarity([query_vector], [embedding])[0][0]

            if score >= min_score:
                # FIXED: Get FULL content instead of snippet
                full_content = note["Content"]  # Get full content
                semantic_results.append({
                    "noteId": note["NoteId"],
                    "title": note.get("Title", "No Title"),
                    "snippet": full_content[:300],  # Keep snippet for display
                    "content": full_content,        # ADDED: Full content
                    "note": note,                   # ADDED: Full note object
                    "score": float(score),
                    "search_type": "semantic"
                })

        semantic_results = sorted(semantic_results, key=lambda x: x["score"], reverse=True)[:top_k]
        
        # 2. Keyword search
        keyword_results = self.keyword_search(user_id, query)
        
        # 3. Combine results - FIXED SYNTAX
        if semantic_results and keyword_results:
            combined_results = self.combine_results(semantic_results, keyword_results)
            return combined_results
        elif semantic_results:
            return semantic_results
        else:
            return keyword_results

    def smart_search(self, user_id: str, user_input: str) -> dict:
        """
        Smart search với intent analysis - giữ nguyên ngôn ngữ gốc
        """
        # Analyze intent
        intent = self.analyze_search_intent(user_input)
        
        result = {
            "intent": intent,
            "search_results": [],
            "suggestions": [],
            "next_actions": []
        }
        
        # Detect language for suggestions
        is_vietnamese = any(char in user_input for char in ['ă', 'â', 'đ', 'ê', 'ô', 'ơ', 'ư']) or any(word in user_input.lower() for word in ['tôi', 'của', 'có', 'là', 'và'])
        
        if intent["search_type"] in ["internal", "hybrid"]:
            # Search trong notes
            search_results = self.search(user_id, user_input)
            result["search_results"] = search_results
            
            if not search_results:
                if is_vietnamese:
                    result["suggestions"] = [
                        "Không tìm thấy ghi chú liên quan. Bạn có muốn:",
                        "1. Thử từ khóa khác",
                        "2. Tìm kiếm thông tin mới từ bên ngoài",
                        "3. Tạo ghi chú mới về chủ đề này"
                    ]
                else:
                    result["suggestions"] = [
                        "No related notes found. Would you like to:",
                        "1. Try different keywords",
                        "2. Search for new information from external sources",
                        "3. Create a new note about this topic"
                    ]
        
        if intent["search_type"] in ["external", "hybrid"]:
            result["next_actions"].append("external_research")
            if is_vietnamese:
                result["suggestions"].append("Sẽ tìm kiếm thông tin từ nguồn bên ngoài...")
            else:
                result["suggestions"].append("Will search for information from external sources...")
        
        if intent["search_type"] == "clarify":
            if is_vietnamese:
                result["suggestions"] = [
                    "Tôi cần làm rõ ý định của bạn:",
                    "1. Tìm trong ghi chú đã có?",
                    "2. Nghiên cứu thông tin mới?",
                    "3. Cả hai?"
                ]
            else:
                result["suggestions"] = [
                    "I need to clarify your intent:",
                    "1. Search in existing notes?",
                    "2. Research new information?",
                    "3. Both?"
                ]
        
        return result