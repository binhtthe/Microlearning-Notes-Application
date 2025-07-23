# app/main.py - FULLY UPDATED with Chat Mode Support

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, Any, TypedDict, List

from app.agent.workflow import AgentOrchestrator
from app.agent.models import AgentState

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# test

agent = AgentOrchestrator()

# ✅ FULLY UPDATED: QueryRequest với comprehensive chat_mode support
class QueryRequest(BaseModel):
    query: str
    user_id: str
    conversation_id: Optional[str] = None
    confirmed: bool = True
    chat_mode: Optional[str] = "ask"  # ✅ NEW: Chat mode field
    conversation_history: Optional[List[Dict[str, Any]]] = None
    conversation_metadata: Optional[Dict[str, Any]] = None
    context_window: Optional[Dict[str, Any]] = None

@app.post("/agent/query")
def query_agent(request: QueryRequest):
    """
    ✅ SIMPLIFIED: Direct conversational agent endpoint
    """
    
    print(f"🔄 Received request: {request.query}")
    print(f"🎯 Chat Mode: {request.chat_mode}")
    
    # Simple mode context
    mode_context = "INTERNAL_FOCUS" if request.chat_mode == "ask" else "EXTERNAL_FOCUS"
    
    # Create simplified agent state
    state = AgentState(
        user_input=request.query,  # Direct query, no preprocessing
        user_id=request.user_id,
        conversation_id=request.conversation_id,
        confirmed=request.confirmed,
        intents=[],
        tool_results={
            "chat_mode": request.chat_mode,
            "mode_context": mode_context,
            "original_query": request.query
        },
        next_action=None,
        next_tool=None,
        error=None,
        human_feedback=None,
        chat_mode=request.chat_mode,
        conversation_messages=request.conversation_history or [],
        conversation_metadata=request.conversation_metadata or {},
        context_entities={},
        previous_context="",
    )

    try:
        print(f"🚀 Invoking simplified agent...")
        result = agent.invoke(state)
        
        # Direct response - no approval checking
        response = {
            **result,
            "conversation_id": result.get("conversation_id", request.conversation_id),
            "has_context": result.get("tool_results", {}).get("context_notes_count", 0) > 0,
            "chat_mode": request.chat_mode,
            "mode_processed": True,
            "direct_response": True  # ✅ NEW: Flag indicating direct response
        }
        
        print(f"✅ Returning direct {request.chat_mode} mode response")
        print(f"   → Response length: {len(str(result.get('tool_results', {}).get('response', '')))}")
        
        return response
        
    except Exception as e:
        print(f"❌ Error in agent processing: {str(e)}")
        
        return {
            "user_input": request.query,
            "user_id": request.user_id,
            "conversation_id": request.conversation_id,
            "confirmed": request.confirmed,
            "intents": [],
            "tool_results": {
                "response": f"I apologize, but I encountered an error while processing your request. Please try rephrasing your question or try again.",
                "error_message": f"Agent processing error: {str(e)}",
                "chat_mode": request.chat_mode,
                "mode_context": mode_context,
                "error_occurred": True
            },
            "next_action": "error",
            "next_tool": None,
            "error": str(e),
            "human_feedback": None,
            "chat_mode": request.chat_mode,
            "mode_processed": False,
            "direct_response": True
        }

def get_mode_appropriate_tools(chat_mode: str) -> list:
    """
    ✅ NEW: Get list of appropriate tools for each mode
    """
    if chat_mode == "ask":
        return [
            "search_tool",
            "browse_atoms_by_topic_tool", 
            "get_learning_stats_tool",
            "start_learning_session_tool",
            "conversation_history_tool",
            "notes_by_date_tool",
            "answer_atom_tool"
        ]
    elif chat_mode == "research":
        return [
            "research_tool",
            "summarize_tool",
            "examples_tool", 
            "note_quality_tool",
            "external_knowledge"
        ]
    else:
        return ["chitchat_tool"]  # Fallback tools

def get_tools_used_from_result(result: Dict) -> list:
    """
    ✅ NEW: Extract tools used from agent result
    """
    tools_used = []
    tool_results = result.get("tool_results", {})
    
    # Check for specific tool results
    if "research_result" in tool_results:
        tools_used.append("research_tool")
    if "search_status" in tool_results or "formatted_notes" in tool_results:
        tools_used.append("search_tool")
    if "learning_result" in tool_results:
        tools_used.append("start_learning_session_tool")
    if "stats_result" in tool_results:
        tools_used.append("get_learning_stats_tool")
    if "browse_result" in tool_results:
        tools_used.append("browse_atoms_by_topic_tool")
    if "conversation_history_result" in tool_results:
        tools_used.append("conversation_history_tool")
    if "notes_by_date_result" in tool_results:
        tools_used.append("notes_by_date_tool")
    if "chitchat_result" in tool_results:
        tools_used.append("chitchat_tool")
    
    return tools_used if tools_used else ["unknown"]

@app.get("/health")
def health_check():
    """Enhanced health check endpoint with mode support info"""
    return {
        "status": "healthy", 
        "service": "MicroNote AI Agent with Dual Chat Modes",
        "supported_modes": ["ask", "research"],
        "mode_descriptions": {
            "ask": "Search internal notes, atoms, and knowledge base",
            "research": "Explore external knowledge and create new content"
        },
        "version": "2.0.0"
    }

# ✅ ENHANCED: Test endpoint for chat modes
@app.post("/test/chat-modes")
def test_chat_modes(test_data: Dict[str, Any]):
    """
    ✅ ENHANCED: Test endpoint để comprehensive test chat modes
    """
    
    query = test_data.get("query", "test query")
    mode = test_data.get("mode", "ask")
    user_id = test_data.get("user_id", "test_user")
    
    print(f"🧪 Testing chat mode: {mode}")
    print(f"🧪 Test query: {query}")
    
    # Create test request
    request = QueryRequest(
        query=query,
        user_id=user_id,
        chat_mode=mode,
        conversation_id=f"test_conv_{mode}"
    )
    
    try:
        # Process request
        response = query_agent(request)
        
        # Analyze response
        test_result = {
            "test_input": test_data,
            "processed_request": {
                "query": request.query,
                "mode": request.chat_mode,
                "user_id": request.user_id,
                "processed_query": f"[{mode.upper()}_MODE] {query}"
            },
            "agent_response": response,
            "test_analysis": {
                "mode_detected": response.get("chat_mode"),
                "mode_processed": response.get("mode_processed", False),
                "tools_available": response.get("tools_available", []),
                "has_error": "error" in response,
                "requires_approval": response.get("tool_results", {}).get("requires_approval", False),
                "response_type": "approval" if response.get("tool_results", {}).get("requires_approval") else "direct"
            },
            "test_successful": True,
            "timestamp": __import__("datetime").datetime.now().isoformat()
        }
        
        print(f"✅ Test completed successfully for {mode} mode")
        return test_result
        
    except Exception as e:
        print(f"❌ Test failed for {mode} mode: {str(e)}")
        
        return {
            "test_input": test_data,
            "test_successful": False,
            "error": str(e),
            "error_type": "test_execution_error",
            "timestamp": __import__("datetime").datetime.now().isoformat()
        }
