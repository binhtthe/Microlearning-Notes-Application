# app/main.py - STEP 2: Add Request Timeouts

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
import json
import asyncio
from app.config import TIMEOUTS

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from app.agent.workflow import AgentOrchestrator
from app.agent.models import AgentState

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
async def query_agent(request: QueryRequest):
    """✅ UPDATED: Add total request timeout"""
    
    print(f"🔄 Received request: {request.query}")
    print(f"🎯 Chat Mode: {request.chat_mode}")
    
    try:
        # ✅ Wrap entire request with timeout
        result = await asyncio.wait_for(
            process_query_async(request),
            timeout=TIMEOUTS["total_request"]  # 25 seconds max
        )
        
        return result
        
    except asyncio.TimeoutError:
        print(f"⏰ Request timeout after {TIMEOUTS['total_request']}s")
        return {
            "user_input": request.query,
            "user_id": request.user_id,
            "conversation_id": request.conversation_id,
            "confirmed": request.confirmed,
            "intents": [],
            "tool_results": {
                "response": "Request timed out. Please try a shorter or simpler question.",
                "error_message": f"Timeout after {TIMEOUTS['total_request']} seconds",
                "timeout": True
            },
            "next_action": "timeout",
            "error": "Request timeout"
        }
        
    except Exception as e:
        print(f"❌ Unexpected error: {str(e)}")
        return {
            "user_input": request.query,
            "user_id": request.user_id,
            "tool_results": {
                "response": "An unexpected error occurred. Please try again.",
                "error_message": str(e)
            },
            "error": str(e)
        }

async def process_query_async(request: QueryRequest):
    """✅ Async wrapper for agent processing"""
    
    # Create state
    state = AgentState(
        user_input=request.query,
        user_id=request.user_id,
        conversation_id=request.conversation_id,
        confirmed=request.confirmed,
        intents=[],
        tool_results={
            "chat_mode": request.chat_mode,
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
    
    # ✅ Run agent with internal timeout handling
    result = agent.invoke(state)
    
    return {
        **result,
        "conversation_id": result.get("conversation_id", request.conversation_id),
        "has_context": result.get("tool_results", {}).get("context_notes_count", 0) > 0,
        "chat_mode": request.chat_mode,
        "timeout_protected": True
    }

@app.get("/health")
def health_check():
    """✅ Health check with circuit breaker status"""
    from app.config import _circuit_breakers
    
    breaker_status = {}
    for name, breaker in _circuit_breakers.items():
        breaker_status[name] = {
            "state": breaker.state,
            "failure_count": breaker.failure_count
        }
    
    return {
        "status": "healthy",
        "service": "MicroNote AI Agent",
        "timeouts": TIMEOUTS,
        "circuit_breakers": breaker_status,
        "version": "2.1.0"
    }