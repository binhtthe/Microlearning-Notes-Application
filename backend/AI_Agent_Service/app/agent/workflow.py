# app/agent/workflow.py - SIMPLIFIED VERSION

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
    SIMPLIFIED: Single conversational node, no complex routing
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
        self.conversation_memory = {}
    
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
        ENHANCED: Better context processing for GPT-like behavior
        """
        messages = state["messages"]
        user_id = state.get("user_id", "default")
        user_input = state.get("user_input", "")
        chat_mode = state.get("chat_mode", "ask")
        conversation_id = state.get("conversation_context", {}).get("conversation_id", "")
        
        print(f"🤖 Processing: {user_input}")
        
        # ✅ IMPROVED: Better context extraction from current messages
        recent_context = self._extract_recent_context(messages)
        
        # Load conversation history from API
        conversation_history = self._load_conversation_history(user_id, conversation_id)
        
        # ✅ COMBINE: Recent messages + API history for complete context
        combined_context = self._combine_contexts(recent_context, conversation_history)
        
        # Handle tool responses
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
        
        # ✅ ENHANCED: Context-aware system prompt
        system_prompt = self._create_super_context_aware_prompt(
            user_id, chat_mode, user_input, combined_context
        )
        
        # Ensure system message
        if not messages or not isinstance(messages[0], SystemMessage):
            messages = [SystemMessage(content=system_prompt)] + messages
        else:
            messages[0] = SystemMessage(content=system_prompt)
        
        # Get AI response
        response = self.model.invoke(messages)
        
        # Store in memory
        self._store_simple_memory(user_id, user_input, response.content, chat_mode)
        
        return {"messages": [response]}
    
    def _extract_recent_context(self, messages: list) -> str:
        """
        ✅ NEW: Extract context from recent messages in current session
        """
        context_parts = []
        
        # Get last 6 messages (3 exchanges)
        recent_messages = messages[-6:] if len(messages) > 6 else messages
        
        for msg in recent_messages:
            if hasattr(msg, 'content') and msg.content:
                content = msg.content
                if isinstance(msg, HumanMessage):
                    context_parts.append(f"User: {content}")
                elif isinstance(msg, AIMessage):
                    # Get first 300 chars for context
                    content_preview = content[:300] + "..." if len(content) > 300 else content
                    context_parts.append(f"Assistant: {content_preview}")
        
        return "\n".join(context_parts) if context_parts else ""

    def _combine_contexts(self, recent_context: str, api_context: str) -> str:
        """
        ✅ NEW: Combine recent messages with API history
        """
        combined_parts = []
        
        if api_context:
            combined_parts.append("=== FROM CHAT HISTORY ===")
            combined_parts.append(api_context)
        
        if recent_context:
            combined_parts.append("=== CURRENT SESSION ===") 
            combined_parts.append(recent_context)
        
        return "\n\n".join(combined_parts) if combined_parts else ""

    def _create_super_context_aware_prompt(self, user_id: str, chat_mode: str, current_input: str, context: str) -> str:
        """
        ✅ SUPER ENHANCED: GPT-like context awareness
        """
        
        context_section = ""
        if context:
            context_section = f"""
**🧠 COMPLETE CONVERSATION CONTEXT:**
{context}

**🎯 CRITICAL CONTEXT RULES:**
- ANALYZE the context above carefully before responding
- When user says "hãy lấy ví dụ đi", "give me examples", "ví dụ" → look at what topic was just discussed
- When user says "this", "đó", "nó", "cái này" → refer to the most recent topic/content
- When user asks follow-up questions, understand they're continuing the previous topic
- NEVER ask "about what topic?" if the context clearly shows what was just discussed
- BE CONTEXTUALLY INTELLIGENT like ChatGPT

**CURRENT USER REQUEST:** {current_input}
**CONTEXT ANALYSIS:** Based on the conversation above, understand what the user is referring to.
"""
        
        return f"""You are a conversational AI assistant that MUST be contextually aware like ChatGPT.

**🎯 MISSION: PERFECT CONTEXT UNDERSTANDING**
- Read and understand the full conversation context
- Never lose track of what was just discussed
- Respond naturally based on conversation flow
- When user asks for examples/details, know exactly what topic they mean

{context_section}

**Available Tools:**
- research_tool: Research external knowledge  
- search_tool: Search user's notes
- summarize_tool: Summarize content
- examples_tool: Provide examples
- chitchat_tool: Casual conversation
- smart_note_creator_tool: Create notes from context

**🔥 GPT-LIKE BEHAVIOR:**
- If user asks "lấy ví dụ đi" and previous context shows discussion about "bubble sort" → give bubble sort examples immediately
- If user says "giải thích thêm" and context shows recent topic → explain that topic further
- If user says "tạo note" → understand what content they want to save from recent discussion
- ALWAYS maintain conversation continuity like a human would

**Guidelines:**
- Be conversational and contextually intelligent
- Always pass user_id="{user_id}" when calling tools
- Understand references to previous content perfectly
- Never break conversation flow by asking clarifying questions when context is clear

CRITICAL: Act exactly like ChatGPT - understand context, maintain flow, respond naturally!"""
    
    def _load_conversation_history(self, user_id: str, conversation_id: str) -> str:
        """
        ✅ NEW: Load recent conversation history for context
        """
        try:
            if not conversation_id:
                return ""
            
            # Try to get conversation history from API
            import requests
            
            # Use the chat history API to get context
            api_url = f"https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com//chat/history/{conversation_id}"
            
            print(f"🔍 DEBUG: Calling API: {api_url}")
            
            response = requests.get(api_url, timeout=5)
            
            print(f"🔍 DEBUG: API Response status: {response.status_code}")
            
            if response.status_code == 200:
                history_data = response.json()
                
                print(f"🔍 DEBUG: History data length: {len(history_data) if isinstance(history_data, list) else 'not a list'}")
                
                # Format recent history for context
                context_parts = []
                for item in history_data[-4:]:  # Last 4 exchanges
                    if item.get("userMessage"):
                        context_parts.append(f"User: {item['userMessage']}")
                    if item.get("agentReply"):
                        # Get first 200 chars of reply for context
                        reply_preview = item['agentReply'][:200] + "..." if len(item['agentReply']) > 200 else item['agentReply']
                        context_parts.append(f"Assistant: {reply_preview}")
                
                print(f"🔍 DEBUG: Context parts: {len(context_parts)}")
                
                return "\n".join(context_parts) if context_parts else ""
            else:
                print(f"🔍 DEBUG: API call failed with status: {response.status_code}")
            
        except Exception as e:
            print(f"Could not load conversation history: {e}")
            print(f"🔍 DEBUG: Exception details: {str(e)}")
        
        return ""
    
    def _should_use_tools(self, state: LangGraphState):
        """SIMPLIFIED: Check if tools are needed"""
        messages = state["messages"]
        last_message = messages[-1]
        
        # If AI wants to use tools
        if hasattr(last_message, 'tool_calls') and last_message.tool_calls:
            return "tools"
        
        return "end"
    
    def _extract_tool_content(self, message):
        """Extract content from tool responses"""
        try:
            if hasattr(message, 'content'):
                content = message.content
                if isinstance(content, str):
                    # Try to parse JSON tool result
                    try:
                        data = json.loads(content)
                        # Extract main content from various tool result formats
                        if "research_result" in data:
                            return data["research_result"]
                        elif "note_creation_result" in data:
                            return data["note_creation_result"]
                        elif "formatted_notes" in data:
                            return data["formatted_notes"]
                        elif "summary_result" in data:
                            return data["summary_result"]
                        elif "examples_result" in data:
                            return data["examples_result"]
                        elif "chitchat_result" in data:
                            return data["chitchat_result"]
                        elif "conversation_history_result" in data:
                            return data["conversation_history_result"]
                        elif "notes_by_date_result" in data:
                            return data["notes_by_date_result"]
                        elif "all_notes_result" in data:
                            return data["all_notes_result"]
                        elif "response" in data:
                            return data["response"]
                    except json.JSONDecodeError:
                        return content
                return content
        except:
            pass
        return None
    
    def _store_simple_memory(self, user_id: str, user_input: str, response: str, chat_mode: str):
        """Store conversation in memory"""
        try:
            memory_service.store_conversation_memory(
                conversation_id=f"conv_{user_id}_{datetime.now().strftime('%Y%m%d')}",
                user_id=user_id,
                interaction_data={
                    "tool_used": "conversation",
                    "topic": user_input[:50],
                    "success": True,
                    "user_question": user_input,
                    "agent_response": response[:200],
                    "chat_mode": chat_mode
                }
            )
        except Exception as e:
            print(f"Memory storage error: {e}")
    
    def invoke(self, state: OldAgentState):
        """
        SIMPLIFIED: Main invoke method - direct conversation
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        conversation_id = state.get("conversation_id", str(uuid.uuid4()))
        chat_mode = state.get("chat_mode", "ask")
        
        print(f"🚀 Starting simplified conversation for user: {user_id}")
        print(f"🎯 Mode: {chat_mode}, Input: {user_input[:50]}...")
        print(f"🔍 DEBUG: conversation_id = {conversation_id}")
        
        try:
            # Build user memory context
            user_memory_context = memory_service.build_user_context(user_id, conversation_id)
            
            # Prepare conversation state
            initial_state = {
                "messages": [HumanMessage(content=user_input)],
                "user_id": user_id,
                "user_input": user_input,
                "conversation_context": {"user_id": user_id, "chat_mode": chat_mode, "conversation_id": conversation_id},
                "user_memory_context": user_memory_context,
                "chat_mode": chat_mode
            }
            
            # Run simplified workflow
            result = self.app.invoke(initial_state)
            
            # Extract final response
            final_message = result["messages"][-1]
            response_content = final_message.content if hasattr(final_message, 'content') else str(final_message)
            
            # Get personalized suggestions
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
                    "chat_mode": chat_mode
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
                    "response": f"I apologize, but I encountered an error while processing your request. Let me try to help you in a different way. Could you rephrase your question?",
                    "error_message": f"System error: {str(e)}",
                    "chat_mode": chat_mode
                },
                "next_action": "error",
                "next_tool": None,
                "error": str(e),
                "human_feedback": None
            }