# app/agent/workflow.py - UPDATED WITH CONVERSATION CONTEXT SUPPORT & LANGUAGE DETECTION

from typing import Annotated, Any, Dict, List, TypedDict
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from app.config import OPENAI_API_KEY
from app.agent.langraph_tools import ALL_TOOLS
from app.agent.models import AgentState as OldAgentState
from app.service_initializer import memory_service
from app.agent.language_detector import LanguageDetector
import json
import uuid
import requests
from datetime import datetime

# Keep existing LangGraph State but simplified
class LangGraphState(TypedDict):
    messages: Annotated[List, add_messages]
    user_id: str
    user_input: str
    conversation_context: Dict
    user_memory_context: Dict
    chat_mode: str
    # NEW: Add conversation fields
    conversation_messages: List[Dict[str, Any]]
    conversation_metadata: Dict[str, Any]
    context_entities: Dict[str, Any]
    previous_context: str
    detected_language: str
    language_confidence: float
    recursion_count: int

class AgentOrchestrator:
    """
    UPDATED: Natural conversation with context awareness & language detection
    """
    
    def __init__(self):
        self.model = ChatOpenAI(
            model="gpt-3.5-turbo",
            api_key=OPENAI_API_KEY,
            temperature=0.1
        ).bind_tools(ALL_TOOLS)
        
        self.tool_node = ToolNode(ALL_TOOLS)
        self.language_detector = LanguageDetector()  # NEW: Language detector
        self.workflow = self._build_simplified_workflow()
        self.app = self.workflow.compile({"recursion_limit": 50})
    
    def _build_simplified_workflow(self):
        """FIXED: Return uncompiled workflow"""
        from langgraph.graph import StateGraph, START, END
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
        config = {"recursion_limit": 10}
        
        return workflow
    
    def _conversational_node(self, state: LangGraphState):
        """
        ✅ UPDATED: Natural conversation processing with context & language detection
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        chat_mode = state.get("chat_mode", "ask")
        conversation_id = state.get("conversation_context", {}).get("conversation_id", "")
        messages = state["messages"]
        
        # NEW: Get conversation data
        conversation_messages = state.get("conversation_messages", [])
        conversation_metadata = state.get("conversation_metadata", {})

        # NEW: Detect language
        detected_language, language_confidence = self.language_detector.detect_language(user_input)
        detected_lang_name = self.language_detector.get_language_name(detected_language)
        
        print(f"🤖 Natural conversation: {user_input}")
        print(f"🔍 Conversation ID: {conversation_id}")
        print(f"📝 Previous messages: {len(conversation_messages)}")
        print(f"🌍 Detected language: {detected_lang_name} (confidence: {language_confidence:.2f})")
        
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
        
        # 1. Load conversation context (combine API + current session)
        context_str = self._load_conversation_history(user_id, conversation_id)
        
        # 2. NEW: Process conversation messages from frontend
        frontend_context = self._process_frontend_conversation(conversation_messages)
        
        # 3. NEW: Merge all context sources
        combined_context = self._merge_conversation_contexts(context_str, frontend_context)
        
        # 4. Build message history with full context
        message_history = self._build_message_history(combined_context, user_input)
        
        # 5. NEW: Create conversation summary for better context
        conversation_summary = self._create_conversation_summary(conversation_messages)
        
        # 6. NEW: Create context-aware system prompt with language detection
        system_prompt = self._create_simple_system_prompt(
            user_id, chat_mode, combined_context, conversation_summary, 
            detected_language, language_confidence
        )
        
        # 7. Combine messages
        final_messages = [SystemMessage(content=system_prompt)] + message_history
        
        # 8. Get AI response naturally
        response = self.model.invoke(final_messages)
        
        # 9. Store memory simply
        self._store_simple_memory(user_id, user_input, response.content, chat_mode, detected_language)
        
        return {"messages": [response]}
    
    def _process_frontend_conversation(self, conversation_messages: List[Dict]) -> str:
        """
        ✅ NEW: Process conversation messages from frontend
        """
        if not conversation_messages:
            return ""
        
        try:
            context_parts = []
            
            # Process recent messages (last 15 for context)
            recent_messages = conversation_messages[-15:] if len(conversation_messages) > 15 else conversation_messages
            
            for msg in recent_messages:
                role = msg.get("role", "unknown")
                content = msg.get("content", "")
                
                if role == "user":
                    context_parts.append(f"User: {content}")
                elif role == "agent":
                    # Truncate long agent responses
                    if len(content) > 200:
                        content = content[:200] + "..."
                    context_parts.append(f"Assistant: {content}")
            
            print(f"✅ Processed {len(recent_messages)} frontend messages")
            return "\n".join(context_parts)
            
        except Exception as e:
            print(f"❌ Error processing frontend conversation: {e}")
            return ""
    
    def _merge_conversation_contexts(self, api_context: str, frontend_context: str) -> str:
        """
        ✅ NEW: Merge context from different sources intelligently
        """
        # Priority: Frontend context (current session) > API context (stored history)
        
        if frontend_context and api_context:
            # If both exist, prefer frontend but include unique parts from API
            return frontend_context
        elif frontend_context:
            return frontend_context
        elif api_context:
            return api_context
        else:
            return ""
    
    def _create_conversation_summary(self, conversation_messages: List[Dict]) -> str:
        """
        ✅ NEW: Create conversation summary for context
        """
        if not conversation_messages or len(conversation_messages) < 2:
            return ""
        
        try:
            # Take last 10 messages for summary
            recent_messages = conversation_messages[-10:]
            
            summary_parts = []
            for msg in recent_messages:
                role = msg.get("role", "unknown")
                content = msg.get("content", "")
                
                if role == "user":
                    summary_parts.append(f"User: {content[:150]}")
                elif role == "agent":
                    summary_parts.append(f"Assistant: {content[:150]}")
            
            if summary_parts:
                return "\n".join(summary_parts[-8:])  # Last 8 exchanges
            
            return ""
            
        except Exception as e:
            print(f"❌ Error creating conversation summary: {e}")
            return ""
    
    def _load_conversation_history(self, user_id: str, conversation_id: str) -> str:
        """
        ✅ UPDATED: Load conversation history with better fallback
        """
        try:
            if not conversation_id:
                return ""
            
            api_url = f"https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/chat/history/{conversation_id}"
            
            print(f"🔍 Loading API history: {conversation_id}")
            
            response = requests.get(api_url, timeout=20)
            
            if response.status_code == 200:
                history_data = response.json()
                
                if not history_data:
                    return ""
                
                print(f"✅ Loaded {len(history_data)} API history items")
                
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
            print(f"❌ API context error: {e}")
        
        return ""
    
    def _build_message_history(self, context_str: str, current_input: str) -> List:
        """
        ✅ UPDATED: Convert context to proper message history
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
        
        # Limit message history to prevent token overflow
        if len(messages) > 20:
            # Keep first message (context) + last 19 messages
            messages = [messages[0]] + messages[-19:]
        
        return messages
    
    def _create_simple_system_prompt(self, user_id: str, chat_mode: str, context: str, conversation_summary: str = "", detected_language: str = "vi", language_confidence: float = 0.5) -> str:
        """
        ✅ UPDATED: Context-aware system prompt with language detection
        """
        context_note = ""
        if context:
            context_note = f"""
CONVERSATION CONTEXT:
You have access to the conversation history above. Use it to understand context and provide natural responses.

KEY CONVERSATION PRINCIPLES:
- When user says "dung rồi", "đúng rồi", "ok", "yes", "correct" → They agree/understand, continue naturally with the same topic
- When user says "ví dụ đi", "lấy ví dụ", "give me examples", "show examples" → They want examples about the current topic
- When user says "giải thích thêm", "explain more", "tell me more" → They want more detailed explanation of current topic
- When user says "tại sao", "làm sao", "cái đó", "nó", "why", "how", "that", "it" → Refer to the previous context to understand what they're asking about
- Always read conversation history to understand what topic they're referring to
- Respond naturally like ChatGPT - don't ask "about what topic?" if context is clear"""

        # NEW: Add conversation summary
        conversation_context = ""
        if conversation_summary:
            conversation_context = f"""

CURRENT CONVERSATION SUMMARY:
{conversation_summary}

IMPORTANT: Use this conversation history to understand references like "it", "that", "this", "why", "how", "cái đó", "tại sao", "nó" in the user's message.
"""

        # NEW: Language-specific instructions
        language_instruction = ""
        language_name = "Vietnamese" if detected_language == "vi" else "English"
        
        if detected_language == "vi":
            language_instruction = f"""

🌍 LANGUAGE DETECTION: VIETNAMESE (Confidence: {language_confidence:.2f})
CRITICAL LANGUAGE RULES:
- User is communicating in VIETNAMESE (Tiếng Việt)
- You MUST respond in Vietnamese (Tiếng Việt) ONLY
- Use natural Vietnamese expressions, grammar, and vocabulary
- Be conversational and friendly in Vietnamese
- Use Vietnamese technical terms when available
- Examples: "Machine Learning" → "Học máy", "AI" → "Trí tuệ nhân tạo"
- NEVER mix English phrases into Vietnamese responses unless it's a proper noun"""
            
        elif detected_language == "en":
            language_instruction = f"""

🌍 LANGUAGE DETECTION: ENGLISH (Confidence: {language_confidence:.2f})
CRITICAL LANGUAGE RULES:
- User is communicating in ENGLISH
- You MUST respond in English ONLY
- Use natural English expressions, grammar, and vocabulary
- Be conversational and friendly in English
- Use proper English technical terms
- NEVER mix Vietnamese phrases into English responses"""
        
        else:
            # Fallback for unknown languages
            language_instruction = f"""

🌍 LANGUAGE DETECTION: UNCERTAIN (Detected: {detected_language}, Confidence: {language_confidence:.2f})
LANGUAGE FALLBACK RULES:
- Default to Vietnamese if uncertain
- Match the user's language style as closely as possible
- If user uses English words, respond in English
- If user uses Vietnamese words, respond in Vietnamese"""

        # Chat mode specific instructions
        mode_instruction = ""
        if chat_mode == "ask":
            mode_instruction = """
🔍 CHAT MODE: ASK
- Focus on searching user's existing notes and knowledge base
- Prioritize internal information over external research
- Help user find and connect information they already have"""
        elif chat_mode == "research":
            mode_instruction = """
🔬 CHAT MODE: RESEARCH  
- Focus on finding new information and external knowledge
- Provide comprehensive research and explanations
- Help user learn new concepts and expand knowledge"""

        return f"""You are MicroNote AI, a helpful multilingual assistant specialized in microlearning and knowledge management.

👤 USER: {user_id} | 🎯 MODE: {chat_mode.upper()} | 🌍 LANGUAGE: {language_name.upper()}

{context_note}{conversation_context}{language_instruction}{mode_instruction}

🧠 CORE BEHAVIOR:
- Respond naturally like ChatGPT with perfect language matching
- Understand conversation context perfectly across multiple turns
- Continue topics when users confirm or agree
- Provide examples when requested (in the user's language)
- Use tools when needed for better responses
- Be conversational, helpful, and educational
- CRITICAL: Always match the user's language exactly - Vietnamese input = Vietnamese response, English input = English response

🛠️ Available tools: research_tool, search_tool, examples_tool, chitchat_tool, summarize_tool

✨ SPECIAL INSTRUCTIONS:
- Never ask "about what topic?" if conversation context clearly shows what the user is referring to
- When user uses pronouns like "it", "that", "nó", "cái đó" - understand from context
- When user asks "why", "how", "tại sao", "làm sao" - know what they're asking about from previous messages
- Maintain natural conversation flow like ChatGPT
- Show understanding of context through your responses

Act exactly like ChatGPT - understand context perfectly and respond naturally in the user's preferred language!"""
    
    def _should_use_tools(self, state: LangGraphState):
        """Check if tools are needed with recursion protection"""
        messages = state["messages"]
        recursion_count = state.get("recursion_count", 0)

        if recursion_count >= 5:
            print(f"⚠️ Recursion limit reached: {recursion_count}, ending workflow")
            return "end"
        if not messages:
            print("📝 No messages, ending workflow")
            return "end"
       
        last_message = messages[-1]
        
        if hasattr(last_message, 'tool_calls') and last_message.tool_calls:
            print(f"🛠️ Tool calls detected, recursion count: {recursion_count}")
            state["recursion_count"] = recursion_count + 1
            return "tools"
        print("✅ No tool calls needed, ending workflow")
        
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
    
    def _store_simple_memory(self, user_id: str, user_input: str, response: str, chat_mode: str, detected_language: str = "vi"):
        """
        ✅ UPDATED: Simple memory storage with language info
        """
        try:
            memory_service.store_conversation_memory(
                conversation_id=f"conv_{user_id}_{datetime.now().strftime('%Y%m%d')}",
                user_id=user_id,
                interaction_data={
                    "user_question": user_input,
                    "agent_response": response[:200] if response else "",
                    "chat_mode": chat_mode,
                    "detected_language": detected_language,  # NEW: Store language
                    "timestamp": datetime.now().isoformat(),
                    "tool_used": "conversation",
                    "success": True
                }
            )
            print(f"✅ Memory stored for user: {user_id} (Language: {detected_language})")
        except Exception as e:
            print(f"❌ Memory storage error: {e}")
    
    def invoke(self, state: OldAgentState):
        """
        ✅ UPDATED: Main invoke method with conversation support & language detection
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        conversation_id = state.get("conversation_id", str(uuid.uuid4()))
        chat_mode = state.get("chat_mode", "ask")
        
        # NEW: Get conversation data from state
        conversation_messages = state.get("conversation_messages", [])
        conversation_metadata = state.get("conversation_metadata", {})
        
        # NEW: Detect language early for logging
        detected_language, language_confidence = self.language_detector.detect_language(user_input)
        detected_lang_name = self.language_detector.get_language_name(detected_language)
        
        print(f"🚀 Starting conversation for user: {user_id}")
        print(f"🎯 Input: {user_input[:50]}...")
        print(f"📝 Conversation messages: {len(conversation_messages)}")
        print(f"🌍 Language: {detected_lang_name} (confidence: {language_confidence:.2f})")
        
        try:
            # Build user context
            user_memory_context = memory_service.build_user_context(user_id, conversation_id)
            
            # NEW: Prepare state with conversation data & language info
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
                "chat_mode": chat_mode,
                # NEW: Add conversation fields
                "conversation_messages": conversation_messages,
                "conversation_metadata": conversation_metadata,
                "context_entities": {},
                "previous_context": "",
                # NEW: Add language fields
                "detected_language": detected_language,
                "language_confidence": language_confidence,
                "recursion_count": 0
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
                    "natural_conversation": True,
                    # NEW: Add conversation context info
                    "conversation_messages_processed": len(conversation_messages),
                    "has_conversation_context": len(conversation_messages) > 0,
                    # NEW: Add language info
                    "detected_language": detected_language,
                    "language_confidence": language_confidence,
                    "language_name": detected_lang_name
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
            
            # ERROR response should also match user language
            error_message = "Xin lỗi, tôi gặp lỗi khi xử lý yêu cầu. Hãy thử lại nhé!" if detected_language == "vi" else "Sorry, I encountered an error processing your request. Please try again!"
            
            return {
                "user_input": user_input,
                "user_id": user_id,
                "conversation_id": conversation_id,
                "confirmed": True,
                "intents": [],
                "tool_results": {
                    "response": error_message,
                    "error_message": f"System error: {str(e)}",
                    "chat_mode": chat_mode,
                    "detected_language": detected_language,
                    "language_name": detected_lang_name
                },
                "next_action": "error",
                "next_tool": None,
                "error": str(e),
                "human_feedback": None
            }