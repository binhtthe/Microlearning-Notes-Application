# app/main.py - FULLY UPDATED with Chat Mode Support

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, Any, TypedDict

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
    approval_context: Optional[Dict[str, Any]] = None  # Approval context
    chat_mode: Optional[str] = "ask"  # ✅ NEW: Chat mode field

@app.post("/agent/query")
def query_agent(request: QueryRequest):
    """
    ✅ FULLY ENHANCED: Agent endpoint với comprehensive chat mode support
    """
    
    print(f"🔄 Received request: {request.query}")
    print(f"🎯 Chat Mode: {request.chat_mode}")
    
    if request.approval_context:
        print(f"🔔 With approval context: {request.approval_context.get('type', 'unknown')}")
    
    # ✅ ENHANCED: Process query based on chat mode with detailed instructions
    processed_query = request.query
    mode_context = ""
    
    if request.chat_mode == "ask":
        # For ASK mode: focus on internal search, database queries, atoms, learning
        processed_query = f"[ASK_MODE] {request.query}"
        mode_context = "INTERNAL_FOCUS"
        print(f"🔍 ASK mode: Searching internal database/notes/atoms/learning")
        print(f"   → Priority tools: search_tool, browse_atoms, learning_stats, conversation_history")
        
    elif request.chat_mode == "research":
        # For RESEARCH mode: focus on external research and knowledge
        processed_query = f"[RESEARCH_MODE] {request.query}"
        mode_context = "EXTERNAL_FOCUS"
        print(f"🌍 RESEARCH mode: External knowledge research")
        print(f"   → Priority tools: research_tool, external_knowledge, summarize")
    else:
        # Default/fallback mode
        print(f"⚠️ Unknown chat mode: {request.chat_mode}, defaulting to ASK")
        processed_query = f"[ASK_MODE] {request.query}"
        mode_context = "INTERNAL_FOCUS"
    
    # ✅ ENHANCED: Create comprehensive agent state
    state = AgentState(
        user_input=processed_query,  # ✅ Use mode-processed query
        user_id=request.user_id,
        conversation_id=request.conversation_id,
        confirmed=request.confirmed,
        intents=[],
        tool_results={
            "chat_mode": request.chat_mode,      # ✅ NEW: Include mode in tool_results
            "mode_context": mode_context,        # ✅ NEW: Mode context for agent
            "original_query": request.query      # ✅ NEW: Preserve original query
        },
        next_action=None,
        next_tool=None,
        error=None,
        human_feedback=None,
        approval_context=request.approval_context,
        chat_mode=request.chat_mode  # ✅ NEW: Pass chat_mode to agent state
    )

    try:
        print(f"🚀 Invoking agent with {request.chat_mode} mode...")
        result = agent.invoke(state)
        
        # ✅ COMPREHENSIVE RESPONSE with mode tracking
        response = {
            **result,
            "conversation_id": result.get("conversation_id", request.conversation_id),
            "has_context": result.get("tool_results", {}).get("context_notes_count", 0) > 0,
            "chat_mode": request.chat_mode,           # ✅ Include original mode
            "mode_processed": True,                   # ✅ Flag that mode was processed
            "mode_context": mode_context,             # ✅ Include mode context
            "processed_query": processed_query,       # ✅ Include processed query
            "tools_available": get_mode_appropriate_tools(request.chat_mode)  # ✅ List appropriate tools
        }
        
        # ✅ ENHANCED LOGGING with mode details
        if result.get("tool_results", {}).get("requires_approval"):
            print(f"🔔 Returning approval request to frontend")
            print(f"   → Mode: {request.chat_mode}")
            print(f"   → Approval type: {result.get('tool_results', {}).get('approval_request', {}).get('type', 'unknown')}")
        else:
            print(f"✅ Returning {request.chat_mode} mode response")
            response_type = "research_result" if "research_result" in result.get("tool_results", {}) else "normal"
            print(f"   → Response type: {response_type}")
            print(f"   → Tools used: {get_tools_used_from_result(result)}")
        
        return response
        
    except Exception as e:
        print(f"❌ Error in agent processing: {str(e)}")
        
        # ✅ ENHANCED ERROR RESPONSE with mode context
        error_response = {
            "user_input": request.query,
            "user_id": request.user_id,
            "conversation_id": request.conversation_id,
            "confirmed": request.confirmed,
            "intents": [],
            "tool_results": {
                "error_message": f"Agent processing error in {request.chat_mode} mode: {str(e)}",
                "chat_mode": request.chat_mode,
                "mode_context": mode_context,
                "error_occurred": True
            },
            "next_action": "error",
            "next_tool": None,
            "error": str(e),
            "human_feedback": None,
            "chat_mode": request.chat_mode,
            "mode_processed": False
        }
        
        return error_response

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

# ✅ NEW: Approval workflow test endpoint (enhanced)
@app.post("/test/approval")
def test_approval_workflow(test_data: Dict[str, Any]):
    """
    ✅ ENHANCED: Test endpoint để debug approval workflow với mode context
    """
    
    from app.agent.research_agent import handle_research_approval_response
    
    user_response = test_data.get("user_response", "yes")
    approval_data = test_data.get("approval_data", {})
    test_mode = test_data.get("chat_mode", "research")
    
    print(f"🧪 Testing approval workflow in {test_mode} mode")
    print(f"🧪 User response: {user_response}")
    
    try:
        result = handle_research_approval_response(user_response, approval_data)
        
        return {
            "test_input": test_data,
            "result": result,
            "requires_approval": result.get("requires_approval", False),
            "test_mode": test_mode,
            "approval_analysis": {
                "action_taken": result.get("action_taken"),
                "has_research_result": "research_result" in result,
                "approval_type": approval_data.get("type", "unknown"),
                "workflow_completed": not result.get("requires_approval", False)
            },
            "test_successful": True
        }
        
    except Exception as e:
        print(f"❌ Approval test failed: {str(e)}")
        
        return {
            "test_input": test_data,
            "test_successful": False,
            "error": str(e),
            "error_type": "approval_test_error"
        }

# ✅ NEW: Mode comparison endpoint
@app.post("/test/mode-comparison")
def test_mode_comparison(test_data: Dict[str, Any]):
    """
    ✅ NEW: Test same query in both modes for comparison
    """
    
    query = test_data.get("query", "machine learning")
    user_id = test_data.get("user_id", "test_user")
    
    print(f"🔄 Testing query in both modes: {query}")
    
    results = {}
    
    for mode in ["ask", "research"]:
        try:
            print(f"🧪 Testing {mode} mode...")
            
            request = QueryRequest(
                query=query,
                user_id=user_id,
                chat_mode=mode,
                conversation_id=f"compare_conv_{mode}"
            )
            
            response = query_agent(request)
            
            results[f"{mode}_mode"] = {
                "response": response,
                "tools_suggested": response.get("tools_available", []),
                "has_error": "error" in response,
                "requires_approval": response.get("tool_results", {}).get("requires_approval", False),
                "response_length": len(str(response.get("tool_results", {}).get("response", "")))
            }
            
        except Exception as e:
            results[f"{mode}_mode"] = {
                "error": str(e),
                "test_failed": True
            }
    
    return {
        "test_query": query,
        "comparison_results": results,
        "analysis": {
            "ask_tools": results.get("ask_mode", {}).get("tools_suggested", []),
            "research_tools": results.get("research_mode", {}).get("tools_suggested", []),
            "tools_different": results.get("ask_mode", {}).get("tools_suggested") != results.get("research_mode", {}).get("tools_suggested"),
            "both_successful": not results.get("ask_mode", {}).get("test_failed", False) and not results.get("research_mode", {}).get("test_failed", False)
        },
        "timestamp": __import__("datetime").datetime.now().isoformat()
    }