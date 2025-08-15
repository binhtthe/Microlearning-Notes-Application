# app/main.py - SIMPLE VERSION
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
import json
import asyncio
from app.config import REQUEST_TIMEOUT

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
    smart_suggestion_context: Optional[Dict[str, Any]] = None
    jwt_token: Optional[str] = None

@app.post("/agent/query")
async def query_agent(request: QueryRequest):
    """Simple timeout version"""
    
    # print(f"🔄 Processing: {request.query[:50]}...")
    print(f"🔑 JWT token received: {request.jwt_token is not None}")
    if request.jwt_token:
        print(f"🔑 JWT token preview: {request.jwt_token[:30]}...")
    else:
        print(f"⚠️ No JWT token provided")
    print(f"🔄 Processing: {request.query[:50]}...")
        
    
    try:
        # Simple timeout wrapper
        result = await asyncio.wait_for(
            process_query_simple(request),
            timeout=REQUEST_TIMEOUT
        )
        return result
        
    except asyncio.TimeoutError:
        print(f"⏰ Timeout after {REQUEST_TIMEOUT}s")
        return {
            "user_input": request.query,
            "user_id": request.user_id,
            "tool_results": {
                "response": "Request took too long. Please try a simpler question.",
                "timeout": True
            },
            "error": "timeout"
        }
    except Exception as e:
        print(f"❌ Error: {e}")
        return {
            "user_input": request.query,
            "user_id": request.user_id,
            "tool_results": {
                "response": "An error occurred. Please try again.",
                "error_message": str(e)
            },
            "error": str(e)
        }

async def process_query_simple(request: QueryRequest):
    """Simple processing"""
    # Skip complex state building for now
    
    state = AgentState(
        user_input=request.query,
        user_id=request.user_id,
        conversation_id=request.conversation_id,
        confirmed=request.confirmed,
        intents=[],
        tool_results={"chat_mode": request.chat_mode},
        next_action=None,
        next_tool=None,
        error=None,
        human_feedback=None,
        chat_mode=request.chat_mode,
        conversation_messages=request.conversation_history or [],
        conversation_metadata=request.conversation_metadata or {},
        context_entities={},
        previous_context="",
        smart_suggestion_context=request.smart_suggestion_context,
        jwt_token=request.jwt_token
    )
    
    result = agent.invoke(state)
    return {
        **result,
        "conversation_id": request.conversation_id,
        "chat_mode": request.chat_mode,
        "simplified": True
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "MicroNote AI Agent",
        "timeout": REQUEST_TIMEOUT,
        "version": "2.0.1-simple"
    }