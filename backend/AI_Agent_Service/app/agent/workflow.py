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
        ENHANCED: Handle conversation with proper context awareness
        """
        messages = state["messages"]
        user_id = state.get("user_id", "default")
        user_input = state.get("user_input", "")
        chat_mode = state.get("chat_mode", "ask")
        conversation_id = state.get("conversation_context", {}).get("conversation_id", "")
        
        print(f"🤖 Processing with context awareness: {user_input[:50]}...")
        
        # ✅ NEW: Load conversation history for context
        conversation_history = self._load_conversation_history(user_id, conversation_id)
        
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
        
        # ✅ ENHANCED: Build context-aware system prompt
        system_prompt = self._create_context_aware_system_prompt(
            user_id, chat_mode, messages, conversation_history
        )
        
        # Ensure system message with full context
        if not messages or not isinstance(messages[0], SystemMessage):
            messages = [SystemMessage(content=system_prompt)] + messages
        else:
            # Update system message with current context
            messages[0] = SystemMessage(content=system_prompt)
        
        # Get AI response
        response = self.model.invoke(messages)
        
        # Store in memory
        self._store_simple_memory(user_id, user_input, response.content, chat_mode)
        
        return {"messages": [response]}
    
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
            api_url = f"https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/chat/history/{conversation_id}"
            
            response = requests.get(api_url, timeout=5)
            if response.status_code == 200:
                history_data = response.json()
                
                # Format recent history for context
                context_parts = []
                for item in history_data[-4:]:  # Last 4 exchanges
                    if item.get("userMessage"):
                        context_parts.append(f"User: {item['userMessage']}")
                    if item.get("agentReply"):
                        # Get first 200 chars of reply for context
                        reply_preview = item['agentReply'][:200] + "..." if len(item['agentReply']) > 200 else item['agentReply']
                        context_parts.append(f"Assistant: {reply_preview}")
                
                return "\n".join(context_parts) if context_parts else ""
            
        except Exception as e:
            print(f"Could not load conversation history: {e}")
        
        return ""

    def _create_context_aware_system_prompt(self, user_id: str, chat_mode: str, current_messages: List, conversation_history: str) -> str:
        """
        ✅ ENHANCED: Context-aware system prompt that understands references
        """
        
        # Get user context
        try:
            user_context = memory_service.build_user_context(user_id)
            recent_topics = user_context.get("recent_activity", {}).get("recent_topics", [])[:2]
            notes_count = len(user_context.get("related_notes", []))
        except:
            recent_topics = []
            notes_count = 0
        
        # Build conversation context section
        context_section = ""
        if conversation_history:
            context_section = f"""
**📝 RECENT CONVERSATION CONTEXT:**
{conversation_history}

**🎯 CONTEXT AWARENESS RULES:**
- When user says "this content", "nội dung này", "the information above", they refer to content from recent conversation
- When user says "create note", "tạo note", "save this", understand what specific content they want to save
- When user says "that topic", "chủ đề đó", look at recent conversation to understand which topic
- Remember what you just discussed and respond accordingly
- If user asks to save/create note about recent content, extract the relevant information from conversation history
"""
        
        # Recent topics context
        topics_section = ""
        if recent_topics:
            topics_section = f"\n**Recent topics discussed:** {', '.join(recent_topics)}"
        if notes_count > 0:
            topics_section += f"\n**Available notes:** {notes_count} related notes in knowledge base"
        
        # Mode-specific behavior
        mode_instruction = ""
        if chat_mode == "ask":
            mode_instruction = "Priority: Search user's existing notes and knowledge base first."
        else:
            mode_instruction = "Priority: Research new information and external knowledge."
        
        return f"""You are a conversational AI assistant for a microlearning system.

**🎯 MISSION: BE CONTEXTUALLY AWARE LIKE GPT**
- Remember what we just discussed in this conversation
- Understand references to previous content
- When user wants to save/create notes, know exactly what content they mean
- Maintain natural conversation flow with perfect context awareness

**Current Mode:** {chat_mode.upper()} - {mode_instruction}

{context_section}

{topics_section}

**Available Tools:**
- research_tool: Research external knowledge  
- search_tool: Search user's notes and knowledge base
- summarize_tool: Summarize content
- examples_tool: Provide examples
- chitchat_tool: Casual conversation
- conversation_history_tool: Check previous conversations
- notes_by_date_tool: Find notes by date
- get_all_notes_tool: Get all user notes
- smart_note_creator_tool: Create notes from conversation context

**🔧 SMART ACTION DETECTION:**
- "save this", "tạo note", "create note" → Use smart_note_creator_tool with recent conversation content
- "research more", "tìm hiểu thêm" → Continue research on current topic
- "summarize", "tóm tắt" → Summarize recent discussion
- "what did we discuss", "nói về gì" → Reference conversation history

**Guidelines:**
- Be conversational and contextually aware like ChatGPT
- Always pass user_id="{user_id}" when calling tools
- When creating notes, extract content from recent conversation context
- Remember: Context is king - always understand what user is referring to

CRITICAL: When user refers to "this", "that", "the information", "nội dung này" - look at recent conversation to understand exactly what they mean!"""
    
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