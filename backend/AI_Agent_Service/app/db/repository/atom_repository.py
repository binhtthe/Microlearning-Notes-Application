# app/db/repository/atom_repository.py - NEW FILE

import boto3
import os
from boto3.dynamodb.conditions import Key
from typing import List, Dict, Any, Optional
from datetime import datetime

class AtomRepository:
    """
    ✅ NEW: Direct database access cho Atoms table
    Thay thế API calls bằng direct DynamoDB operations
    """
    
    def __init__(self, aws_region=None, atoms_table=None, dynamodb_client=None):
        self.aws_region = aws_region or os.getenv("AWS_REGION", "ap-southeast-1")
        self.atoms_table = atoms_table or os.getenv("ATOMS_TABLE", "Atoms")
        self.dynamodb = dynamodb_client or boto3.resource("dynamodb", region_name=self.aws_region)
        self.table = self.dynamodb.Table(self.atoms_table)
        
        # Add simple caching
        self._cache = {}
        self._cache_ttl = 300  # 5 minutes
    
    def get_all_atoms_by_user(self, user_id: str) -> List[Dict[str, Any]]:
        """
        ✅ Get all atoms cho user qua GSI - CACHED
        Thay thế: requests.get(f"{base_url}/atoms?userId={user_id}")
        """
        cache_key = f"user_atoms_{user_id}"
        
        # Check cache first
        if cache_key in self._cache:
            cached_data = self._cache[cache_key]
            if datetime.now().timestamp() - cached_data['timestamp'] < self._cache_ttl:
                print(f"✅ Cache hit for user atoms: {user_id}")
                return cached_data['atoms']
        
        try:
            print(f"🔍 Querying atoms for user: {user_id}")
            
            # Use GSI: UserId-CreatedAt-index
            response = self.table.query(
                IndexName="UserId-CreatedAt-index",
                KeyConditionExpression=Key("UserId").eq(user_id),
                ScanIndexForward=False,  # Newest first
                # Limit=100  # Reasonable limit
            )
            
            atoms = response.get("Items", [])
            print(f"✅ Found {len(atoms)} atoms for user {user_id}")
            
            # Cache result
            self._cache[cache_key] = {
                'atoms': atoms,
                'timestamp': datetime.now().timestamp()
            }
            
            return atoms
            
        except Exception as e:
            print(f"❌ Error getting user atoms: {e}")
            return []
    
    def search_atoms_by_content(self, user_id: str, query: str) -> List[Dict[str, Any]]:
        """
        ✅ Search atoms by content relevance - OPTIMIZED
        Thay thế: atom_service.search_atoms()
        """
        try:
            # Get all user atoms (cached)
            all_atoms = self.get_all_atoms_by_user(user_id)
            
            if not all_atoms:
                return []
            
            query_lower = query.lower()
            query_words = query_lower.split()
            
            relevant_atoms = []
            
            for atom in all_atoms:
                content = atom.get("Content", "").lower()
                
                if not content:
                    continue
                
                # Simple relevance scoring
                relevance_score = 0
                
                # Exact phrase match (highest score)
                if query_lower in content:
                    relevance_score += 1.0
                
                # Word matches
                word_matches = sum(1 for word in query_words if word in content)
                relevance_score += (word_matches / len(query_words)) * 0.8
                
                # Only include if relevant enough
                if relevance_score > 0.3:
                    relevant_atoms.append({
                        "atom": atom,
                        "relevance_score": relevance_score,
                        "type": "atom",
                        "content": atom.get("Content", ""),
                        "title": atom.get("Title", f"Atom {atom.get('AtomId', 'Unknown')[:8]}"),
                        "atom_id": atom.get("AtomId", ""),
                        "note_id": atom.get("NoteId", ""),
                        "created_at": atom.get("CreatedAt", ""),
                    })
            
            # Sort by relevance
            relevant_atoms.sort(key=lambda x: x["relevance_score"], reverse=True)
            
            print(f"✅ Found {len(relevant_atoms)} relevant atoms")
            return relevant_atoms[:10]  # Top 10
            
        except Exception as e:
            print(f"❌ Error searching atoms: {e}")
            return []
    
    def get_atom_by_id(self, atom_id: str) -> Optional[Dict[str, Any]]:
        """
        ✅ Get single atom by ID
        """
        try:
            response = self.table.get_item(Key={"AtomId": atom_id})
            return response.get("Item", None)
        except Exception as e:
            print(f"❌ Error getting atom {atom_id}: {e}")
            return None
    
    def get_atoms_by_note(self, note_id: str) -> List[Dict[str, Any]]:
        """
        ✅ Get all atoms thuộc về một note
        """
        try:
            # Scan with filter (not ideal but necessary without GSI on NoteId)
            response = self.table.scan(
                FilterExpression=Key("NoteId").eq(note_id),
                Limit=50
            )
            return response.get("Items", [])
        except Exception as e:
            print(f"❌ Error getting atoms for note {note_id}: {e}")
            return []
    
    def create_atom(self, atom_data: Dict[str, Any]) -> bool:
        """
        ✅ Create new atom - for future use
        """
        try:
            # Add timestamp if not present
            if "CreatedAt" not in atom_data:
                atom_data["CreatedAt"] = datetime.now().isoformat()
            
            self.table.put_item(Item=atom_data)
            
            # Invalidate cache for this user
            user_id = atom_data.get("UserId")
            if user_id:
                cache_key = f"user_atoms_{user_id}"
                if cache_key in self._cache:
                    del self._cache[cache_key]
            
            print(f"✅ Created atom: {atom_data.get('AtomId', 'unknown')}")
            return True
            
        except Exception as e:
            print(f"❌ Error creating atom: {e}")
            return False
    
    def clear_cache(self, user_id: str = None):
        """
        ✅ Clear cache - for debugging
        """
        if user_id:
            cache_key = f"user_atoms_{user_id}"
            if cache_key in self._cache:
                del self._cache[cache_key]
                print(f"✅ Cleared cache for user: {user_id}")
        else:
            self._cache.clear()
            print("✅ Cleared all atom cache")
    
    def get_cache_stats(self) -> Dict[str, Any]:
        """
        ✅ Cache statistics - for monitoring
        """
        return {
            "cache_size": len(self._cache),
            "cache_keys": list(self._cache.keys()),
            "cache_ttl": self._cache_ttl
        }