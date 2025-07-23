# app/agent/atom_service.py

import requests
from typing import List, Dict, Any, Optional
import json

class AtomService:
    """
    Service to interact with Atoms API
    """
    
    def __init__(self):
        self.base_url = "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com"
        self.timeout = 30
    
    def get_user_atoms(self, user_id: str) -> List[Dict[str, Any]]:
        """
        Get all atoms for a user
        Returns: List of atom objects
        """
        try:
            url = f"{self.base_url}/atoms"
            params = {"userId": user_id}
            
            print(f"🧩 Fetching atoms for user: {user_id}")
            
            response = requests.get(url, params=params, timeout=self.timeout)
            
            if response.status_code == 200:
                atoms_data = response.json()
                
                if isinstance(atoms_data, list):
                    print(f"✅ Found {len(atoms_data)} atoms")
                    return atoms_data
                else:
                    print(f"⚠️ Unexpected atoms data format: {type(atoms_data)}")
                    return []
            else:
                print(f"❌ Atoms API failed: {response.status_code}")
                return []
                
        except Exception as e:
            print(f"❌ Error fetching atoms: {e}")
            return []
    
    def search_atoms(self, user_id: str, query: str) -> List[Dict[str, Any]]:
        """
        Search atoms by content relevance
        Returns: List of relevant atoms with scores
        """
        atoms = self.get_user_atoms(user_id)
        
        if not atoms:
            return []
        
        try:
            query_lower = query.lower()
            relevant_atoms = []
            
            for atom in atoms:
                relevance_score = self._calculate_atom_relevance(atom, query_lower)
                
                if relevance_score > 0.1:  # Minimum relevance threshold
                    atom_result = {
                        "atom": atom,
                        "relevance_score": relevance_score,
                        "type": "atom",
                        "content": atom.get("content", ""),
                        "title": atom.get("title", f"Atom {atom.get('atomId', 'Unknown')[:8]}"),
                        "atom_id": atom.get("atomId", ""),
                        "source_note_id": atom.get("noteId", ""),
                        "created_at": atom.get("createdAt", ""),
                    }
                    relevant_atoms.append(atom_result)
            
            # Sort by relevance score
            relevant_atoms.sort(key=lambda x: x["relevance_score"], reverse=True)
            
            print(f"✅ Found {len(relevant_atoms)} relevant atoms")
            return relevant_atoms[:10]  # Top 10 atoms
            
        except Exception as e:
            print(f"❌ Error searching atoms: {e}")
            return []
    
    def _calculate_atom_relevance(self, atom: Dict[str, Any], query_lower: str) -> float:
        """
        Calculate relevance score between atom and query
        Returns: Float score (0.0 - 1.0)
        """
        try:
            content = atom.get("content", "").lower()
            title = atom.get("title", "").lower()
            
            if not content and not title:
                return 0.0
            
            score = 0.0
            query_words = query_lower.split()
            
            # Title match (higher weight)
            for word in query_words:
                if word in title:
                    score += 0.3
            
            # Content match
            for word in query_words:
                if word in content:
                    score += 0.2
            
            # Exact phrase match bonus
            if query_lower in content:
                score += 0.5
            
            if query_lower in title:
                score += 0.7
            
            # Normalize score
            max_possible_score = len(query_words) * 0.5 + 0.7  # Approximate max
            normalized_score = min(score / max_possible_score, 1.0) if max_possible_score > 0 else 0.0
            
            return normalized_score
            
        except Exception as e:
            print(f"❌ Error calculating atom relevance: {e}")
            return 0.0
    
    def format_atom_for_display(self, atom_result: Dict[str, Any]) -> str:
        """
        Format atom for display in search results
        """
        try:
            atom = atom_result["atom"]
            score = atom_result["relevance_score"]
            
            title = atom_result.get("title", "Untitled Atom")
            content = atom_result.get("content", "")
            atom_id = atom_result.get("atom_id", "")
            
            # Truncate content for display
            if len(content) > 300:
                content = content[:300] + "..."
            
            return f"🧩 **{title}** (Atom Relevance: {score:.2f})\n{content}\n💡 *From your knowledge atoms*"
            
        except Exception as e:
            print(f"❌ Error formatting atom: {e}")
            return f"🧩 **Atom** (Error formatting)\n{str(e)}"