# app/main.py - FIXED: Proper tool results extraction

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
import json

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

agent = AgentOrchestrator()

class QueryRequest(BaseModel):
    query: str
    user_id: str
    conversation_id: Optional[str] = None
    confirmed: bool = True
    chat_mode: Optional[str] = "ask"
    conversation_history: Optional[List[Dict[str, Any]]] = None
    conversation_metadata: Optional[Dict[str, Any]] = None
    context_window: Optional[Dict[str, Any]] = None

@app.post("/agent/query")
def query_agent(request: QueryRequest):
    """
    ✅ FIXED: Ensure proper tool_results structure for frontend
    """
    
    print(f"🔄 Received request: {request.query}")
    print(f"🎯 Chat Mode: {request.chat_mode}")
    
    # Simple mode context
    mode_context = "INTERNAL_FOCUS" if request.chat_mode == "ask" else "EXTERNAL_FOCUS"
    
    # Create simplified agent state
    state = AgentState(
        user_input=request.query,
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
        print(f"🚀 Invoking agent...")
        result = agent.invoke(state)
        
        # ✅ FIX: Extract tool results properly
        if "messages" in result and result["messages"]:
            last_message = result["messages"][-1]
            if hasattr(last_message, 'content'):
                content = last_message.content
                
                # Try to parse as JSON first (from tool calls)
                try:
                    parsed_content = json.loads(content)
                    print(f"🔧 Parsed tool content: {list(parsed_content.keys())}")
                    
                    # ✅ Put parsed content directly into tool_results
                    result["tool_results"].update(parsed_content)
                    
                except json.JSONDecodeError:
                    # ✅ Fallback: put plain text in response field
                    print(f"🔧 Plain text content, putting in response field")
                    result["tool_results"]["response"] = content
        
        # ✅ Debug log final result
        print(f"🔧 Final tool_results keys: {list(result.get('tool_results', {}).keys())}")
        
        # Direct response format
        response = {
            **result,
            "conversation_id": result.get("conversation_id", request.conversation_id),
            "has_context": result.get("tool_results", {}).get("context_notes_count", 0) > 0,
            "chat_mode": request.chat_mode,
            "mode_processed": True,
            "direct_response": True
        }
        
        print(f"✅ Returning response with tool_results")
        return response
        
    except Exception as e:
        print(f"❌ Error in agent processing: {str(e)}")
        import traceback
        traceback.print_exc()
        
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

@app.get("/health")
def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy", 
        "service": "MicroNote AI Agent",
        "supported_modes": ["ask", "research"],
        "mode_descriptions": {
            "ask": "Search internal notes, atoms, and knowledge base",
            "research": "Explore external knowledge and create new content"
        },
        "version": "2.0.0"
    }