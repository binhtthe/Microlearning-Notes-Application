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
        SINGLE NODE: Handle conversation logic with direct responses
        """
        messages = state["messages"]
        user_id = state.get("user_id", "default")
        user_input = state.get("user_input", "")
        chat_mode = state.get("chat_mode", "ask")
        
        print(f"🤖 Conversational node processing: {user_input[:50]}...")
        
        # Handle tool responses first
        if len(messages) >= 2:
            last_message = messages[-1]
            if hasattr(last_message, 'content') and last_message.content:
                try:
                    # Check if it's a tool response
                    if hasattr(last_message, 'tool_calls') or 'tool_results' in str(last_message.content):
                        tool_content = self._extract_tool_content(last_message)
                        if tool_content:
                            # Return direct response from tool
                            response = AIMessage(content=tool_content)
                            return {"messages": [response]}
                except:
                    pass
        
        # Build conversational system prompt
        system_prompt = self._create_simple_system_prompt(user_id, chat_mode)
        
        # Ensure system message
        if not messages or not isinstance(messages[0], SystemMessage):
            messages = [SystemMessage(content=system_prompt)] + messages
        
        # Get AI response
        response = self.model.invoke(messages)
        
        # Store in memory
        self._store_simple_memory(user_id, user_input, response.content, chat_mode)
        
        return {"messages": [response]}
    
    def _create_simple_system_prompt(self, user_id: str, chat_mode: str) -> str:
        """
        SIMPLIFIED: Natural conversation prompt
        """
        
        # Get basic user context
        try:
            user_context = memory_service.build_user_context(user_id)
            recent_topics = user_context.get("recent_activity", {}).get("recent_topics", [])[:2]
            notes_count = len(user_context.get("related_notes", []))
        except:
            recent_topics = []
            notes_count = 0
        
        context_section = ""
        if recent_topics:
            context_section = f"\n**Context:** User recently discussed: {', '.join(recent_topics)}"
        if notes_count > 0:
            context_section += f"\n**Available:** {notes_count} related notes in knowledge base"
        
        mode_instruction = ""
        if chat_mode == "ask":
            mode_instruction = "Focus on searching user's existing notes and knowledge base first."
        else:
            mode_instruction = "Focus on researching new information and external knowledge."
        
        return f"""You are a helpful AI assistant for a microlearning system.

**Current Mode:** {chat_mode.upper()} mode - {mode_instruction}

**Your Role:**
- Have natural conversations like ChatGPT
- Provide direct, helpful responses
- Use tools when needed but don't interrupt conversation flow
- Remember context and be conversational

{context_section}

**Available Tools:**
- research_tool: Research external knowledge
- search_tool: Search user's notes and knowledge base  
- summarize_tool: Summarize content
- examples_tool: Provide examples
- chitchat_tool: Casual conversation
- conversation_history_tool: Check previous conversations
- notes_by_date_tool: Find notes by date
- get_all_notes_tool: Get all user notes

**Guidelines:**
- Be conversational and natural
- Provide direct answers when possible
- Use tools to enhance responses, not replace conversation
- Always pass user_id="{user_id}" when calling tools
- Keep responses helpful and engaging

Remember: You're having a natural conversation, not just executing tools."""
    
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
                "conversation_context": {"user_id": user_id, "chat_mode": chat_mode},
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