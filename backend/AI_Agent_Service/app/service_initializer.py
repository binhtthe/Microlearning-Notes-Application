# app/service_initializer.py - UPDATED: Add AtomRepository

from app.db.repository.note_repository import NoteRepository
from app.db.repository.memory_repository import MemoryRepository
from app.db.repository.atom_repository import AtomRepository  # ✅ NEW
from app.agent.embedding_store import EmbeddingStore
from app.agent.semantic_search import SemanticSearchService
from app.agent.memory_service import MemoryService
from app.agent.atom_service import AtomService

# ✅ CORE SERVICES
repo = NoteRepository()
embedding_store = EmbeddingStore(repo)
semantic_search_service = SemanticSearchService(embedding_store=embedding_store)

# ✅ MEMORY SERVICES
memory_repo = MemoryRepository()
memory_service = MemoryService()

# ✅ UPDATED: Atom services with repository pattern
atom_repo = AtomRepository()  # NEW: Direct database access
atom_service = AtomService(atom_repo)  # UPDATED: Inject repository

# ✅ Export services
__all__ = [
    'repo',
    'embedding_store', 
    'semantic_search_service',
    'memory_repo',
    'memory_service',
    'atom_repo',      # NEW
    'atom_service'
]

print("✅ All services initialized with repository pattern (including atoms)")

# ✅ PERFORMANCE OPTIMIZATION: Pre-warm caches if needed
def warmup_caches():
    """Optional: Pre-warm caches for frequently accessed data"""
    try:
        # Could pre-load common user atoms here
        print("🔥 Cache warmup completed")
    except Exception as e:
        print(f"⚠️ Cache warmup failed: {e}")

# Uncomment if you want to pre-warm caches
# warmup_caches()