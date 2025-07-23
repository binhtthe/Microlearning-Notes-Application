# app/agent/workflow.py - SIMPLIFIED FOR NATURAL CONVERSATION

from typing import Annotated, Any, Dict, List
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from app.config import OPENAI_API_KEY
from app.agent.langraph_tools import ALL_TOOLS
from app.agent.models import AgentState as OldAgentState
from app.service_initializer import memory_service
import json
import uuid
import requests
from datetime import datetime

# Keep existing LangGraph State but simplified
class LangGraphState(Dict):
    messages: Annotated[List, add_messages]
    user_id: str
    user_input: str
    conversation_context: Dict
    user_memory_context: Dict
    chat_mode: str

class AgentOrchestrator:
    """
    SIMPLIFIED: Natural conversation like ChatGPT
    """
    
    def __init__(self):
        self.model = ChatOpenAI(
            model="gpt-4o",
            api_key=OPENAI_API_KEY,
            temperature=0.1
        ).bind_tools(ALL_TOOLS)
        
        self.tool_node = ToolNode(ALL_TOOLS)
        self.workflow = self._build_simplified_workflow()
        self.app = self.workflow.compile()
    
    def _build_simplified_workflow(self):
        """SIMPLIFIED: Single node workflow"""
        workflow = StateGraph(LangGraphState)
        
        # Single conversational node
        workflow.add_node("conversation", self._conversational_node)
        workflow.add_node("tools", self.tool_node)
        
        workflow.add_edge(START, "conversation")
        
        # Simple tool calling when needed
        workflow.add_conditional_edges(
            "conversation",
            self._should_use_tools,
            {
                "tools": "tools",
                "end": END
            }
        )
        
        workflow.add_edge("tools", "conversation")
        
        return workflow
    
    def _conversational_node(self, state: LangGraphState):
        """
        ✅ SIMPLIFIED: Natural conversation processing
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        chat_mode = state.get("chat_mode", "ask")
        conversation_id = state.get("conversation_context", {}).get("conversation_id", "")
        messages = state["messages"]
        
        print(f"🤖 Natural conversation: {user_input}")
        print(f"🔍 Conversation ID: {conversation_id}")
        
        # Handle tool responses first
        if len(messages) >= 2:
            last_message = messages[-1]
            if hasattr(last_message, 'content') and last_message.content:
                try:
                    if hasattr(last_message, 'tool_calls') or 'tool_results' in str(last_message.content):
                        tool_content = self._extract_tool_content(last_message)
                        if tool_content:
                            response = AIMessage(content=tool_content)
                            return {"messages": [response]}
                except:
                    pass
        
        # 1. Load conversation context simply
        context_str = self._load_conversation_history(user_id, conversation_id)
        
        # 2. Build message history
        message_history = self._build_message_history(context_str, user_input)
        
        # 3. Create simple system prompt
        system_prompt = self._create_simple_system_prompt(user_id, chat_mode, context_str)
        
        # 4. Combine messages
        final_messages = [SystemMessage(content=system_prompt)] + message_history
        
        # 5. Get AI response naturally
        response = self.model.invoke(final_messages)
        
        # 6. Store memory simply
        self._store_simple_memory(user_id, user_input, response.content, chat_mode)
        
        return {"messages": [response]}
    
    def _load_conversation_history(self, user_id: str, conversation_id: str) -> str:
        """
        ✅ SIMPLIFIED: Load conversation history reliably
        """
        try:
            if not conversation_id:
                return ""
            
            api_url = f"https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/chat/history/{conversation_id}"
            
            print(f"🔍 Loading history: {conversation_id}")
            
            response = requests.get(api_url, timeout=20)  # Increased timeout
            
            if response.status_code == 200:
                history_data = response.json()
                
                if not history_data:
                    return ""
                
                print(f"✅ Loaded {len(history_data)} history items")
                
                # Simple format - last 8 exchanges
                context_parts = []
                for item in history_data[-8:]:
                    if item.get("userMessage"):
                        context_parts.append(f"User: {item['userMessage']}")
                    if item.get("agentReply"):
                        reply = item['agentReply']
                        if len(reply) > 300:
                            reply = reply[:300] + "..."
                        context_parts.append(f"Assistant: {reply}")
                
                return "\n".join(context_parts)
            else:
                print(f"❌ API failed: {response.status_code}")
                
        except Exception as e:
            print(f"❌ Context error: {e}")
        
        return ""
    
    def _build_message_history(self, context_str: str, current_input: str) -> List:
        """
        ✅ NEW: Convert context to proper message history
        """
        messages = []
        
        if context_str:
            lines = context_str.split('\n')
            for line in lines:
                line = line.strip()
                if line.startswith("User:"):
                    content = line[5:].strip()  # Remove "User:"
                    if content:
                        messages.append(HumanMessage(content=content))
                elif line.startswith("Assistant:"):
                    content = line[10:].strip()  # Remove "Assistant:"
                    if content:
                        messages.append(AIMessage(content=content))
        
        # Add current message
        messages.append(HumanMessage(content=current_input))
        
        return messages
    
    def _create_simple_system_prompt(self, user_id: str, chat_mode: str, context: str) -> str:
        """
        ✅ SIMPLIFIED: Simple system prompt like ChatGPT
        """
        context_note = ""
        if context:
            context_note = f"""
CONVERSATION CONTEXT:
You have access to the conversation history above. Use it to understand context and provide natural responses.

KEY VIETNAMESE CONVERSATION PRINCIPLES:
- When user says "dung rồi", "đúng rồi", "ok" → They agree/understand, continue naturally with the same topic
- When user says "ví dụ đi", "lấy ví dụ" → They want examples about the current topic
- When user says "giải thích thêm" → They want more detailed explanation of current topic
- Always read conversation history to understand what topic they're referring to
- Respond naturally like ChatGPT - don't ask "about what topic?" if context is clear"""

        return f"""You are MicroNote AI, a helpful Vietnamese assistant.

USER: {user_id} | MODE: {chat_mode}

{context_note}

CORE BEHAVIOR:
- Respond naturally like ChatGPT
- Understand conversation context perfectly
- Continue topics when users confirm or agree
- Provide examples when requested
- Be conversational and helpful in Vietnamese
- Use tools when needed for better responses

Available tools: research_tool, search_tool, examples_tool, chitchat_tool, summarize_tool

Act exactly like ChatGPT - understand context perfectly and respond naturally!"""
    
    def _should_use_tools(self, state: LangGraphState):
        """Check if tools are needed"""
        messages = state["messages"]
        last_message = messages[-1]
        
        if hasattr(last_message, 'tool_calls') and last_message.tool_calls:
            return "tools"
        
        return "end"
    
    def _extract_tool_content(self, message):
        """Extract content from tool responses"""
        try:
            if hasattr(message, 'content'):
                content = message.content
                if isinstance(content, str):
                    try:
                        data = json.loads(content)
                        # Extract main content from tool results
                        for key in ["research_result", "formatted_notes", "examples_result", 
                                   "summary_result", "chitchat_result", "conversation_history_result",
                                   "notes_by_date_result", "all_notes_result", "response"]:
                            if key in data:
                                return data[key]
                    except json.JSONDecodeError:
                        return content
                return content
        except:
            pass
        return None
    
    def _store_simple_memory(self, user_id: str, user_input: str, response: str, chat_mode: str):
        """
        ✅ SIMPLIFIED: Simple memory storage
        """
        try:
            memory_service.store_conversation_memory(
                conversation_id=f"conv_{user_id}_{datetime.now().strftime('%Y%m%d')}",
                user_id=user_id,
                interaction_data={
                    "user_question": user_input,
                    "agent_response": response[:200] if response else "",
                    "chat_mode": chat_mode,
                    "timestamp": datetime.now().isoformat(),
                    "tool_used": "conversation",
                    "success": True
                }
            )
            print(f"✅ Memory stored for user: {user_id}")
        except Exception as e:
            print(f"❌ Memory storage error: {e}")
    
    def invoke(self, state: OldAgentState):
        """
        ✅ SIMPLIFIED: Main invoke method
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        conversation_id = state.get("conversation_id", str(uuid.uuid4()))
        chat_mode = state.get("chat_mode", "ask")
        
        print(f"🚀 Starting conversation for user: {user_id}")
        print(f"🎯 Input: {user_input[:50]}...")
        
        try:
            # Build user context
            user_memory_context = memory_service.build_user_context(user_id, conversation_id)
            
            # Prepare state
            initial_state = {
                "messages": [HumanMessage(content=user_input)],
                "user_id": user_id,
                "user_input": user_input,
                "conversation_context": {
                    "user_id": user_id, 
                    "chat_mode": chat_mode, 
                    "conversation_id": conversation_id
                },
                "user_memory_context": user_memory_context,
                "chat_mode": chat_mode
            }
            
            # Run workflow
            result = self.app.invoke(initial_state)
            
            # Extract response
            final_message = result["messages"][-1]
            response_content = final_message.content if hasattr(final_message, 'content') else str(final_message)
            
            # Get suggestions
            try:
                suggestions = memory_service.get_personalized_suggestions(user_id)
            except:
                suggestions = []
            
            return {
                "user_input": user_input,
                "user_id": user_id,
                "conversation_id": conversation_id,
                "confirmed": True,
                "intents": [],
                "tool_results": {
                    "response": response_content,
                    "context_notes_count": len(user_memory_context.get("related_notes", [])),
                    "personalized_suggestions": suggestions,
                    "user_insights": user_memory_context.get("interaction_patterns", {}).get("insights", []),
                    "chat_mode": chat_mode,
                    "natural_conversation": True
                },
                "next_action": "complete",
                "next_tool": None,
                "error": None,
                "human_feedback": None
            }
            
        except Exception as e:
            print(f"❌ Conversation error: {e}")
            import traceback
            traceback.print_exc()
            
            return {
                "user_input": user_input,
                "user_id": user_id,
                "conversation_id": conversation_id,
                "confirmed": True,
                "intents": [],
                "tool_results": {
                    "response": f"Xin lỗi, tôi gặp lỗi khi xử lý yêu cầu. Hãy thử lại nhé!",
                    "error_message": f"System error: {str(e)}",
                    "chat_mode": chat_mode
                },
                "next_action": "error",
                "next_tool": None,
                "error": str(e),
                "human_feedback": None
            }