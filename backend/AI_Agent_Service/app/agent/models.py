# app/agent/models.py
# Thay thế AgentState class

from enum import Enum
from typing import TypedDict, Any, Dict, Optional, List
from dataclasses import dataclass

class ToolType(Enum):
    RESEARCH = "research"
    SUMMARIZE = "summarize" 
    EXAMPLES = "examples"
    SEARCH = "search"
    NOTE_QUALITY = "note_quality"
    CHITCHAT = "chitchat"

class NodeAction(Enum):
    ANALYZE_INTENT = "analyze_intent"
    CONFIRM_INTENT = "confirm_intent"
    ROUTE = "route"
    EXECUTE_TOOL = "execute_tool"
    CHECK_PROGRESS = "check_progress"
    FINALIZE = "finalize"

class IntentType(Enum):
    RESEARCH = "research"
    SUMMARIZE = "summarize"
    EXAMPLES = "examples"
    SEARCH = "search"
    NOTE_QUALITY = "note_quality"
    CHITCHAT = "chitchat"
    CLARIFY = "clarify"

# ✅ NEW: Chat Mode Enum
class ChatMode(Enum):
    ASK = "ask"
    RESEARCH = "research"

@dataclass
class Intent:
    type: IntentType
    confidence: float
    priority: int
    tool: Optional[ToolType] = None

# ✅ UPDATED: AgentState với chat_mode
class AgentState(TypedDict):
    user_input: str
    user_id: str
    user_token: Optional[str]
    conversation_id: Optional[str]
    confirmed: bool
    intents: list[Intent]
    tool_results: Dict[str, Any]
    next_action: NodeAction
    next_tool: Optional[ToolType]
    error: Optional[str]
    human_feedback: Optional[str]
    chat_mode: Optional[str]  # ✅ NEW: Add chat_mode to state
    conversation_messages: Optional[List[Dict[str, Any]]]
    conversation_metadata: Optional[Dict[str, Any]]
    context_entities: Optional[Dict[str, Any]]
    previous_context: Optional[str]
    smart_suggestion_context: Optional[Dict[str, Any]]