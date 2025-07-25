# app/agent/atom_service.py - UPDATED: Use AtomRepository instead of API

from typing import List, Dict, Any, Optional
from app.db.repository.atom_repository import AtomRepository

class AtomService:
    """
    ✅ UPDATED: Use direct database access instead of API calls
    Eliminates circular dependency and improves performance
    """
    
    def __init__(self, atom_repo: AtomRepository = None):
        # ❌ REMOVED: API-based approach
        # self.base_url = "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com"
        # self.timeout = 30
        
        # ✅ NEW: Repository-based approach
        self.atom_repo = atom_repo or AtomRepository()
    
    def get_user_atoms(self, user_id: str) -> List[Dict[str, Any]]:
        """
        ✅ UPDATED: Direct database access thay vì API call
        OLD: requests.get(f"{base_url}/atoms?userId={user_id}")
        NEW: atom_repo.get_all_atoms_by_user(user_id)
        """
        try:
            print(f"🧩 Getting atoms for user: {user_id}")
            
            # ✅ Direct database access
            atoms = self.atom_repo.get_all_atoms_by_user(user_id)
            
            print(f"✅ Found {len(atoms)} atoms via repository")
            return atoms
            
        except Exception as e:
            print(f"❌ Error fetching atoms: {e}")
            return []
    
    def search_atoms(self, user_id: str, query: str) -> List[Dict[str, Any]]:
        """
        ✅ UPDATED: Repository-based search with caching
        """
        try:
            print(f"🔍 Searching atoms for query: {query}")
            
            # ✅ Use repository search (cached)
            relevant_atoms = self.atom_repo.search_atoms_by_content(user_id, query)
            
            print(f"✅ Found {len(relevant_atoms)} relevant atoms")
            return relevant_atoms
            
        except Exception as e:
            print(f"❌ Error searching atoms: {e}")
            return []
    
    def get_atoms_by_note(self, note_id: str) -> List[Dict[str, Any]]:
        """
        ✅ NEW: Get atoms for specific note
        """
        try:
            return self.atom_repo.get_atoms_by_note(note_id)
        except Exception as e:
            print(f"❌ Error getting atoms for note {note_id}: {e}")
            return []
    
    def _calculate_atom_relevance(self, atom: Dict[str, Any], query_lower: str) -> float:
        """
        ✅ KEPT: Relevance calculation logic (improved)
        """
        try:
            content = atom.get("Content", "").lower()
            
            if not content:
                return 0.0
            
            score = 0.0
            query_words = query_lower.split()
            
            # Exact phrase match (highest weight)
            if query_lower in content:
                score += 1.0
            
            # Individual word matches
            word_matches = sum(1 for word in query_words if word in content)
            if query_words:
                score += (word_matches / len(query_words)) * 0.8
            
            # Normalize score (0.0 to 1.0)
            return min(score, 1.0)
            
        except Exception as e:
            print(f"❌ Error calculating atom relevance: {e}")
            return 0.0
    
    def format_atom_for_display(self, atom_result: Dict[str, Any]) -> str:
        """
        ✅ KEPT: Display formatting logic
        """
        try:
            atom = atom_result.get("atom", atom_result)
            score = atom_result.get("relevance_score", 0)
            
            title = atom.get("Title", f"Atom {atom.get('AtomId', 'Unknown')[:8]}")
            content = atom.get("Content", "")
            atom_id = atom.get("AtomId", "")
            
            # Truncate content for display
            if len(content) > 300:
                content = content[:300] + "..."
            
            return f"🧩 **{title}** (Atom Relevance: {score:.2f})\n{content}\n💡 *From your knowledge atoms*"
            
        except Exception as e:
            print(f"❌ Error formatting atom: {e}")
            return f"🧩 **Atom** (Error formatting)\n{str(e)}"
    
    # ✅ NEW: Utility methods
    def clear_cache(self, user_id: str = None):
        """Clear atom cache"""
        self.atom_repo.clear_cache(user_id)
    
    def get_cache_stats(self) -> Dict[str, Any]:
        """Get cache statistics"""
        return self.atom_repo.get_cache_stats()