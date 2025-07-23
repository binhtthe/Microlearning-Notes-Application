# app/service_initializer.py - CLEANED: Removed Atom Learning Services

from app.db.repository.note_repository import NoteRepository
from app.db.repository.memory_repository import MemoryRepository
from app.agent.embedding_store import EmbeddingStore
from app.agent.semantic_search import SemanticSearchService
from app.agent.memory_service import MemoryService
from app.agent.external_knowledge import external_knowledge
from app.agent.atom_service import AtomService
# ✅ CORE SERVICES
repo = NoteRepository()
embedding_store = EmbeddingStore(repo)
semantic_search_service = SemanticSearchService(embedding_store=embedding_store)

# ✅ MEMORY SERVICES
memory_repo = MemoryRepository()
memory_service = MemoryService()

atom_service = AtomService()

# ✅ REMOVED: Atom learning services
# atom_service = AtomLearningService()      # DELETED
# session_manager = LearningSessionManager() # DELETED

# ✅ Export remaining services
__all__ = [
    'repo',
    'embedding_store', 
    'semantic_search_service',
    'memory_repo',
    'memory_service',
    'atom_service'
    # ✅ REMOVED: 'atom_service', 'session_manager'
]

print("✅ Core services initialized (Atom Learning System removed)")