# lambda_handler.py - Updated for your project structure

import json
import datetime
import os
import sys
from typing import Optional, Dict, Any
from pydantic import BaseModel, ValidationError

# Add the app directory to Python path for imports
sys.path.append(os.path.join(os.path.dirname(__file__), 'app'))

# Import your existing modules
try:
    from app.agent.workflow import AgentOrchestrator
    from app.agent.models import AgentState
    from app.service_initializer import initialize_services
except ImportError as e:
    print(f"⚠️ Import error: {e}")
    # Fallback imports if needed
    AgentOrchestrator = None
    AgentState = None


class QueryRequest(BaseModel):
    query: str
    user_id: str
    conversation_id: Optional[str] = None
    confirmed: bool = True
    approval_context: Optional[Dict[str, Any]] = None
    chat_mode: Optional[str] = "ask"


# Global variables for Lambda container reuse
agent = None
services_initialized = False


def initialize_lambda():
    """
    Initialize services and agent for Lambda
    """
    global agent, services_initialized
    
    if services_initialized:
        return True
        
    try:
        print("🚀 Initializing Lambda services...")
        
        # Initialize your services if service_initializer exists
        try:
            initialize_services()
            print("✅ Services initialized")
        except Exception as e:
            print(f"⚠️ Service initialization warning: {e}")
        
        # Initialize agent
        if AgentOrchestrator:
            agent = AgentOrchestrator()
            print("✅ Agent orchestrator initialized")
        else:
            print("❌ AgentOrchestrator not available")
            return False
            
        services_initialized = True
        print("✅ Lambda initialization complete")
        return True
        
    except Exception as e:
        print(f"❌ Lambda initialization failed: {e}")
        return False


def lambda_handler(event, context):
    """
    AWS Lambda handler function
    Processes HTTP API Gateway events
    """
    
    # Initialize on first invocation or if not already done
    if not services_initialized:
        init_success = initialize_lambda()
        if not init_success:
            return create_error_response(500, "Service initialization failed")
    
    try:
        # Parse the HTTP method and path
        http_method = event.get('httpMethod', 
                               event.get('requestContext', {}).get('http', {}).get('method', 'GET'))
        path = event.get('path', event.get('rawPath', '/'))
        
        print(f"🚀 Lambda invoked: {http_method} {path}")
        print(f"📋 Event keys: {list(event.keys())}")
        
        # Route to appropriate handler
        if http_method == 'POST' and path == '/agent/query':
            return handle_agent_query(event, context)
        elif http_method == 'GET' and path == '/health':
            return handle_health_check(event, context)
        elif http_method == 'POST' and path == '/test/chat-modes':
            return handle_test_chat_modes(event, context)
        elif http_method == 'POST' and path == '/test/approval':
            return handle_test_approval(event, context)
        elif http_method == 'POST' and path == '/test/mode-comparison':
            return handle_test_mode_comparison(event, context)
        elif http_method == 'OPTIONS':
            # Handle CORS preflight
            return create_cors_response()
        else:
            return create_error_response(404, {
                "error": "Not Found", 
                "path": path, 
                "method": http_method,
                "available_endpoints": [
                    "POST /agent/query",
                    "GET /health", 
                    "POST /test/chat-modes",
                    "POST /test/approval",
                    "POST /test/mode-comparison"
                ]
            })
            
    except Exception as e:
        print(f"❌ Lambda handler error: {str(e)}")
        import traceback
        traceback.print_exc()
        
        return create_error_response(500, {
            "error": "Internal Server Error",
            "message": str(e),
            "type": "lambda_handler_error"
        })


def handle_agent_query(event, context):
    """
    Handle /agent/query endpoint
    """
    global agent
    
    if not agent:
        return create_error_response(503, {
            "error": "Service Unavailable",
            "message": "Agent not initialized"
        })
    
    try:
        # Parse request body
        body = parse_request_body(event)
        
        # Validate request using Pydantic
        request = QueryRequest(**body)
        
        print(f"🔄 Processing query: {request.query[:50]}...")
        print(f"🎯 Chat Mode: {request.chat_mode}")
        print(f"👤 User ID: {request.user_id}")
        
        if request.approval_context:
            print(f"🔔 With approval context: {request.approval_context.get('type', 'unknown')}")
        
        # Process query based on chat mode
        processed_query, mode_context = process_chat_mode(request)
        
        # Create agent state
        state = create_agent_state(request, processed_query, mode_context)

        # Invoke agent
        print(f"🚀 Invoking agent with {request.chat_mode} mode...")
        result = agent.invoke(state)
        
        # Build comprehensive response
        response_data = build_agent_response(result, request, mode_context, processed_query)
        
        # Log results
        log_agent_response(result, request)
        
        return create_response(200, response_data)
        
    except ValidationError as e:
        print(f"❌ Validation error: {str(e)}")
        return create_error_response(400, {
            "error": "Validation Error",
            "message": str(e),
            "type": "validation_error"
        })
        
    except Exception as e:
        print(f"❌ Error in agent processing: {str(e)}")
        import traceback
        traceback.print_exc()
        
        # Create error response with request context if possible
        try:
            body = parse_request_body(event)
            request = QueryRequest(**body)
        except:
            # Fallback if request parsing fails
            request = QueryRequest(query="error", user_id="unknown")
        
        error_response = create_agent_error_response(request, str(e))
        return create_response(500, error_response)


def process_chat_mode(request: QueryRequest):
    """
    Process query based on chat mode
    """
    if request.chat_mode == "ask":
        processed_query = f"[ASK_MODE] {request.query}"
        mode_context = "INTERNAL_FOCUS"
        print(f"🔍 ASK mode: Searching internal database/notes/atoms/learning")
        print(f"   → Priority tools: search_tool, browse_atoms, learning_stats, conversation_history")
        
    elif request.chat_mode == "research":
        processed_query = f"[RESEARCH_MODE] {request.query}"
        mode_context = "EXTERNAL_FOCUS"
        print(f"🌍 RESEARCH mode: External knowledge research")
        print(f"   → Priority tools: research_tool, external_knowledge, summarize")
    else:
        print(f"⚠️ Unknown chat mode: {request.chat_mode}, defaulting to ASK")
        processed_query = f"[ASK_MODE] {request.query}"
        mode_context = "INTERNAL_FOCUS"
    
    return processed_query, mode_context


def create_agent_state(request: QueryRequest, processed_query: str, mode_context: str):
    """
    Create agent state from request
    """
    return AgentState(
        user_input=processed_query,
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
        approval_context=request.approval_context,
        chat_mode=request.chat_mode
    )


def build_agent_response(result: Dict, request: QueryRequest, mode_context: str, processed_query: str):
    """
    Build comprehensive agent response
    """
    return {
        **result,
        "conversation_id": result.get("conversation_id", request.conversation_id),
        "has_context": result.get("tool_results", {}).get("context_notes_count", 0) > 0,
        "chat_mode": request.chat_mode,
        "mode_processed": True,
        "mode_context": mode_context,
        "processed_query": processed_query,
        "tools_available": get_mode_appropriate_tools(request.chat_mode),
        "lambda_processed": True,
        "timestamp": datetime.datetime.now().isoformat()
    }


def log_agent_response(result: Dict, request: QueryRequest):
    """
    Log agent response details
    """
    if result.get("tool_results", {}).get("requires_approval"):
        print(f"🔔 Returning approval request to frontend")
        print(f"   → Mode: {request.chat_mode}")
        approval_type = result.get('tool_results', {}).get('approval_request', {}).get('type', 'unknown')
        print(f"   → Approval type: {approval_type}")
    else:
        print(f"✅ Returning {request.chat_mode} mode response")
        response_type = "research_result" if "research_result" in result.get("tool_results", {}) else "normal"
        print(f"   → Response type: {response_type}")
        print(f"   → Tools used: {get_tools_used_from_result(result)}")


def create_agent_error_response(request: QueryRequest, error_message: str):
    """
    Create standardized agent error response
    """
    return {
        "user_input": request.query,
        "user_id": request.user_id,
        "conversation_id": request.conversation_id,
        "confirmed": request.confirmed,
        "intents": [],
        "tool_results": {
            "error_message": f"Agent processing error in {request.chat_mode} mode: {error_message}",
            "chat_mode": request.chat_mode,
            "error_occurred": True
        },
        "next_action": "error",
        "next_tool": None,
        "error": error_message,
        "human_feedback": None,
        "chat_mode": request.chat_mode,
        "mode_processed": False,
        "lambda_processed": True,
        "timestamp": datetime.datetime.now().isoformat()
    }


def handle_health_check(event, context):
    """
    Handle /health endpoint
    """
    response_data = {
        "status": "healthy", 
        "service": "MicroNote AI Agent with Dual Chat Modes (Lambda)",
        "supported_modes": ["ask", "research"],
        "mode_descriptions": {
            "ask": "Search internal notes, atoms, and knowledge base",
            "research": "Explore external knowledge and create new content"
        },
        "version": "2.0.0-lambda",
        "runtime": "AWS Lambda",
        "agent_initialized": agent is not None,
        "services_initialized": services_initialized,
        "timestamp": datetime.datetime.now().isoformat(),
        "aws_context": {
            "function_name": getattr(context, 'function_name', 'unknown'),
            "memory_limit": getattr(context, 'memory_limit_in_mb', 'unknown'),
            "remaining_time": getattr(context, 'get_remaining_time_in_millis', lambda: 'unknown')()
        }
    }
    
    return create_response(200, response_data)


def handle_test_chat_modes(event, context):
    """
    Handle /test/chat-modes endpoint
    """
    try:
        body = parse_request_body(event)
        
        query = body.get("query", "test query")
        mode = body.get("mode", "ask")
        user_id = body.get("user_id", "test_user")
        
        print(f"🧪 Testing chat mode: {mode}")
        print(f"🧪 Test query: {query}")
        
        # Create test request
        request = QueryRequest(
            query=query,
            user_id=user_id,
            chat_mode=mode,
            conversation_id=f"test_conv_{mode}"
        )
        
        # Simulate agent query processing
        mock_event = {
            'body': json.dumps(request.dict()),
            'httpMethod': 'POST',
            'path': '/agent/query'
        }
        
        response_result = handle_agent_query(mock_event, context)
        agent_response = json.loads(response_result['body'])
        
        test_result = {
            "test_input": body,
            "processed_request": {
                "query": request.query,
                "mode": request.chat_mode,
                "user_id": request.user_id,
                "processed_query": f"[{mode.upper()}_MODE] {query}"
            },
            "agent_response": agent_response,
            "test_analysis": {
                "mode_detected": agent_response.get("chat_mode"),
                "mode_processed": agent_response.get("mode_processed", False),
                "tools_available": agent_response.get("tools_available", []),
                "has_error": "error" in agent_response,
                "requires_approval": agent_response.get("tool_results", {}).get("requires_approval", False),
                "response_type": "approval" if agent_response.get("tool_results", {}).get("requires_approval") else "direct"
            },
            "test_successful": True,
            "timestamp": datetime.datetime.now().isoformat()
        }
        
        print(f"✅ Test completed successfully for {mode} mode")
        return create_response(200, test_result)
        
    except Exception as e:
        print(f"❌ Test failed: {str(e)}")
        
        error_result = {
            "test_input": body if 'body' in locals() else {},
            "test_successful": False,
            "error": str(e),
            "error_type": "test_execution_error",
            "timestamp": datetime.datetime.now().isoformat()
        }
        
        return create_response(500, error_result)


def handle_test_approval(event, context):
    """
    Handle /test/approval endpoint
    """
    try:
        # Try to import approval handler
        try:
            from app.agent.research_agent import handle_research_approval_response
        except ImportError:
            return create_error_response(501, {
                "error": "Not Implemented",
                "message": "Research agent module not available"
            })
        
        body = parse_request_body(event)
        
        user_response = body.get("user_response", "yes")
        approval_data = body.get("approval_data", {})
        test_mode = body.get("chat_mode", "research")
        
        print(f"🧪 Testing approval workflow in {test_mode} mode")
        print(f"🧪 User response: {user_response}")
        
        result = handle_research_approval_response(user_response, approval_data)
        
        response_data = {
            "test_input": body,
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
        
        return create_response(200, response_data)
        
    except Exception as e:
        print(f"❌ Approval test failed: {str(e)}")
        
        error_response = {
            "test_input": body if 'body' in locals() else {},
            "test_successful": False,
            "error": str(e),
            "error_type": "approval_test_error"
        }
        
        return create_response(500, error_response)


def handle_test_mode_comparison(event, context):
    """
    Handle /test/mode-comparison endpoint
    """
    try:
        body = parse_request_body(event)
        
        query = body.get("query", "machine learning")
        user_id = body.get("user_id", "test_user")
        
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
                
                # Simulate agent query processing
                mock_event = {
                    'body': json.dumps(request.dict()),
                    'httpMethod': 'POST',
                    'path': '/agent/query'
                }
                
                response_result = handle_agent_query(mock_event, context)
                response = json.loads(response_result['body'])
                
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
        
        response_data = {
            "test_query": query,
            "comparison_results": results,
            "analysis": {
                "ask_tools": results.get("ask_mode", {}).get("tools_suggested", []),
                "research_tools": results.get("research_mode", {}).get("tools_suggested", []),
                "tools_different": results.get("ask_mode", {}).get("tools_suggested") != results.get("research_mode", {}).get("tools_suggested"),
                "both_successful": not results.get("ask_mode", {}).get("test_failed", False) and not results.get("research_mode", {}).get("test_failed", False)
            },
            "timestamp": datetime.datetime.now().isoformat()
        }
        
        return create_response(200, response_data)
        
    except Exception as e:
        print(f"❌ Mode comparison test failed: {str(e)}")
        
        error_response = {
            "test_query": body.get("query", "unknown") if 'body' in locals() else "unknown",
            "test_successful": False,
            "error": str(e),
            "error_type": "mode_comparison_error",
            "timestamp": datetime.datetime.now().isoformat()
        }
        
        return create_response(500, error_response)


def get_mode_appropriate_tools(chat_mode: str) -> list:
    """
    Get list of appropriate tools for each mode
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
        return ["chitchat_tool"]


def get_tools_used_from_result(result: Dict) -> list:
    """
    Extract tools used from agent result
    """
    tools_used = []
    tool_results = result.get("tool_results", {})
    
    # Check for specific tool results
    tool_indicators = {
        "research_result": "research_tool",
        "search_status": "search_tool",
        "formatted_notes": "search_tool",
        "learning_result": "start_learning_session_tool",
        "stats_result": "get_learning_stats_tool",
        "browse_result": "browse_atoms_by_topic_tool",
        "conversation_history_result": "conversation_history_tool",
        "notes_by_date_result": "notes_by_date_tool",
        "chitchat_result": "chitchat_tool"
    }
    
    for indicator, tool in tool_indicators.items():
        if indicator in tool_results:
            tools_used.append(tool)
    
    return tools_used if tools_used else ["unknown"]


def parse_request_body(event):
    """
    Parse request body from Lambda event
    """
    body = event.get('body', '{}')
    
    # Handle different body formats
    if isinstance(body, str):
        if body:
            try:
                return json.loads(body)
            except json.JSONDecodeError:
                print(f"⚠️ Failed to parse JSON body: {body}")
                return {}
        else:
            return {}
    elif isinstance(body, dict):
        return body
    else:
        return {}


def create_response(status_code: int, body_data: dict):
    """
    Create standardized Lambda response
    """
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With'
        },
        'body': json.dumps(body_data, ensure_ascii=False, default=str)
    }


def create_error_response(status_code: int, error_data):
    """
    Create standardized error response
    """
    if isinstance(error_data, str):
        error_data = {"error": error_data}
    
    error_data["timestamp"] = datetime.datetime.now().isoformat()
    error_data["lambda_processed"] = True
    
    return create_response(status_code, error_data)


def create_cors_response():
    """
    Create CORS preflight response
    """
    return {
        'statusCode': 200,
        'headers': {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
            'Access-Control-Max-Age': '86400'
        },
        'body': ''
    }


# Initialize on module load for container reuse
if __name__ != "__main__":
    initialize_lambda()




# # lambda_handler.py
# # Tạo file này tại: AI_AGENT_SERVICE/lambda_handler.py

# import json
# import os
# from typing import Dict, Any
# from mangum import Mangum

# # Import FastAPI app từ thư mục app
# from app.main import app

# # Tạo Mangum adapter cho HTTP API v2
# lambda_handler = Mangum(
#     app, 
#     lifespan="off",
#     api_gateway_base_path="/"
# )

# def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
#     """
#     AWS Lambda handler function cho HTTP API v2
#     """
#     try:
#         print(f"🚀 Lambda invoked")
#         print(f"🔗 Method: {event.get('requestContext', {}).get('http', {}).get('method', 'unknown')}")
#         print(f"🛤️  Path: {event.get('requestContext', {}).get('http', {}).get('path', 'unknown')}")
        
#         # Xử lý CORS preflight
#         if event.get('requestContext', {}).get('http', {}).get('method') == 'OPTIONS':
#             return {
#                 "statusCode": 200,
#                 "headers": {
#                     "Access-Control-Allow-Origin": "*",
#                     "Access-Control-Allow-Headers": "Content-Type,Authorization",
#                     "Access-Control-Allow-Methods": "GET,POST,OPTIONS"
#                 },
#                 "body": ""
#             }
        
#         # Xử lý request bằng Mangum
#         response = lambda_handler(event, context)
        
#         # Đảm bảo CORS headers
#         if "headers" not in response:
#             response["headers"] = {}
        
#         response["headers"].update({
#             "Access-Control-Allow-Origin": "*",
#             "Access-Control-Allow-Headers": "Content-Type,Authorization"
#         })
        
#         print(f"✅ Response status: {response.get('statusCode', 'unknown')}")
#         return response
        
#     except Exception as e:
#         print(f"❌ Lambda error: {str(e)}")
#         return {
#             "statusCode": 500,
#             "headers": {
#                 "Access-Control-Allow-Origin": "*",
#                 "Content-Type": "application/json"
#             },
#             "body": json.dumps({
#                 "error": "Internal server error",
#                 "message": str(e)
#             })
#         }