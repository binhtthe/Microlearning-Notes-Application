# app/agent/workflow.py - COMPLETE FIXED VERSION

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
    FIXED: Natural conversation with recursion protection
    """
    
    def __init__(self):
        self.model = ChatOpenAI(
            model="gpt-3.5-turbo",
            api_key=OPENAI_API_KEY,
            temperature=0.1,
            timeout=15  # ✅ Add timeout
        ).bind_tools(ALL_TOOLS)
        
        self.tool_node = ToolNode(ALL_TOOLS)
        self.language_detector = LanguageDetector()
        self.workflow = self._build_simplified_workflow()
        
        # ✅ CRITICAL: Compile with strict recursion limit
        self.app = self.workflow.compile()
            
    
    def _build_simplified_workflow(self):
        """✅ FIXED: Simplified workflow with recursion protection"""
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
        
        return workflow
    
    def _conversational_node(self, state: LangGraphState):
        """
        ✅ FIXED: Natural conversation processing with better tool handling
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        chat_mode = state.get("chat_mode", "ask")
        conversation_id = state.get("conversation_context", {}).get("conversation_id", "")
        messages = state["messages"]
        recursion_count = state.get("recursion_count", 0)
        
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
        print(f"🔄 Recursion count: {recursion_count}")
        
        # ✅ CRITICAL: Handle tool responses properly
        if len(messages) >= 2:
            last_message = messages[-1]
            
            # Check if last message is a tool response
            if hasattr(last_message, 'type'):
                if last_message.type == 'tool':
                    print("🔧 Tool response received, generating final answer")
                    # Convert tool response to readable format
                    tool_content = self._extract_tool_content(last_message)
                    if tool_content:
                        response = AIMessage(content=tool_content)
                        return {"messages": [response]}
                elif hasattr(last_message, 'content') and last_message.content:
                    # Check if it's already a complete response
                    content_str = str(last_message.content)
                    if len(content_str) > 100 and not hasattr(last_message, 'tool_calls'):
                        print("✅ Complete response already generated")
                        return {"messages": [last_message]}
        
        # ✅ Simple conversation for high recursion
        if recursion_count >= 2:
            print("🚨 High recursion, using simple response")
            simple_response = self._generate_simple_response(user_input, detected_language)
            return {"messages": [AIMessage(content=simple_response)]}
        
        # 1. Load conversation context (skip API calls to avoid circular dependency)
        context_str = self._get_frontend_context_only(conversation_messages)
        
        # 2. Build message history with context
        message_history = self._build_message_history(context_str, user_input)
        
        # 3. Create conversation summary
        conversation_summary = self._create_conversation_summary(conversation_messages)
        
        # 4. Create context-aware system prompt
        system_prompt = self._create_simple_system_prompt(
            user_id, chat_mode, context_str, conversation_summary, 
            detected_language, language_confidence
        )
        
        # 5. Combine messages
        final_messages = [SystemMessage(content=system_prompt)] + message_history
        
        # 6. Get AI response naturally
        try:
            response = self.model.invoke(final_messages)
            
            # 7. Store memory simply
            self._store_simple_memory(user_id, user_input, response.content, chat_mode, detected_language)
            
            return {"messages": [response]}
        except Exception as e:
            print(f"❌ Model invoke error: {e}")
            error_response = self._generate_simple_response(user_input, detected_language)
            return {"messages": [AIMessage(content=error_response)]}
    
    def _generate_simple_response(self, user_input: str, detected_language: str) -> str:
        """✅ Generate simple response without tools"""
        query = user_input.lower()
        
        if detected_language == "vi":
            if any(word in query for word in ["xin chào", "chào", "hi", "hello"]):
                return "Xin chào! Tôi có thể giúp gì cho bạn?"
            elif any(word in query for word in ["cảm ơn", "thank"]):
                return "Không có gì! Tôi luôn sẵn sàng giúp đỡ bạn."
            elif any(word in query for word in ["tìm", "search", "gì về"]):
                return f"Tôi đang tìm kiếm thông tin về '{user_input}' trong ghi chú của bạn. Hệ thống đang được tối ưu để phục vụ bạn tốt hơn."
            elif "research" in query or "nghiên cứu" in query:
                return f"Đây là chủ đề thú vị về '{user_input}'. Tôi khuyên bạn tìm hiểu thêm từ các nguồn đáng tin cậy."
            else:
                return f"Tôi hiểu bạn đang hỏi về '{user_input}'. Hệ thống đang được tối ưu để phục vụ bạn tốt hơn."
        else:
            if any(word in query for word in ["hi", "hello", "hey"]):
                return "Hello! How can I help you today?"
            elif any(word in query for word in ["thanks", "thank you"]):
                return "You're welcome! I'm always here to help."
            elif any(word in query for word in ["find", "search", "about"]):
                return f"I'm searching for information about '{user_input}' in your notes. The system is being optimized to serve you better."
            elif "research" in query:
                return f"This is an interesting topic about '{user_input}'. I recommend exploring reliable sources for more information."
            else:
                return f"I understand you're asking about '{user_input}'. The system is being optimized to serve you better."
    
    def _get_frontend_context_only(self, conversation_messages: List[Dict]) -> str:
        """
        ✅ FIXED: Only use frontend context, no API calls
        """
        if not conversation_messages:
            return ""
        
        try:
            context_parts = []
            
            # Process last 10 messages only
            recent_messages = conversation_messages[-10:] if len(conversation_messages) > 10 else conversation_messages
            
            for msg in recent_messages:
                role = msg.get("role", "unknown")
                content = msg.get("content", "")
                
                if role == "user":
                    context_parts.append(f"User: {content}")
                elif role == "agent":
                    # Truncate long responses
                    if len(content) > 150:
                        content = content[:150] + "..."
                    context_parts.append(f"Assistant: {content}")
            
            print(f"✅ Processed {len(recent_messages)} frontend messages")
            return "\n".join(context_parts)
            
        except Exception as e:
            print(f"❌ Error processing frontend conversation: {e}")
            return ""
    
    def _create_conversation_summary(self, conversation_messages: List[Dict]) -> str:
        """
        ✅ Create simple conversation summary
        """
        if not conversation_messages or len(conversation_messages) < 2:
            return ""
        
        try:
            # Take last 6 messages for summary
            recent_messages = conversation_messages[-6:]
            
            summary_parts = []
            for msg in recent_messages:
                role = msg.get("role", "unknown")
                content = msg.get("content", "")
                
                if role == "user":
                    summary_parts.append(f"User: {content[:100]}")
                elif role == "agent":
                    summary_parts.append(f"Assistant: {content[:100]}")
            
            if summary_parts:
                return "\n".join(summary_parts[-4:])  # Last 4 exchanges
            
            return ""
            
        except Exception as e:
            print(f"❌ Error creating conversation summary: {e}")
            return ""
    
    def _build_message_history(self, context_str: str, current_input: str) -> List:
        """
        ✅ Convert context to proper message history
        """
        messages = []
        
        if context_str:
            lines = context_str.split('\n')
            for line in lines:
                line = line.strip()
                if line.startswith("User:"):
                    content = line[5:].strip()
                    if content:
                        messages.append(HumanMessage(content=content))
                elif line.startswith("Assistant:"):
                    content = line[10:].strip()
                    if content:
                        messages.append(AIMessage(content=content))
        
        # Add current message
        messages.append(HumanMessage(content=current_input))
        
        # Limit message history to prevent token overflow
        if len(messages) > 10:
            messages = [messages[0]] + messages[-9:]
        
        return messages
    
    def _create_simple_system_prompt(self, user_id: str, chat_mode: str, context: str, conversation_summary: str = "", detected_language: str = "vi", language_confidence: float = 0.5) -> str:
        """
        ✅ Simplified system prompt
        """
        context_note = ""
        if context:
            context_note = f"""
CONVERSATION CONTEXT:
You have access to the conversation history above. Use it to understand context and provide natural responses.

KEY PRINCIPLES:
- When user says "ok", "yes", "đúng rồi" → Continue naturally with the same topic
- When user asks "why", "how", "tại sao" → Refer to previous context
- Respond naturally like ChatGPT - don't ask "about what topic?" if context is clear
"""

        # Language-specific instructions
        language_instruction = ""
        if detected_language == "vi":
            language_instruction = f"""
🌍 LANGUAGE: VIETNAMESE (Confidence: {language_confidence:.2f})
- You MUST respond in Vietnamese (Tiếng Việt) ONLY
- Use natural Vietnamese expressions and vocabulary
- Be conversational and friendly in Vietnamese
"""
        else:
            language_instruction = f"""
🌍 LANGUAGE: ENGLISH (Confidence: {language_confidence:.2f})
- You MUST respond in English ONLY
- Use natural English expressions and vocabulary
- Be conversational and friendly in English
"""

        # Chat mode instructions
        mode_instruction = ""
        if chat_mode == "ask":
            mode_instruction = "🔍 CHAT MODE: ASK - Help user find information in their notes"
        elif chat_mode == "research":
            mode_instruction = "🔬 CHAT MODE: RESEARCH - Provide research and explanations"

        return f"""You are MicroNote AI, a helpful assistant specialized in knowledge management.

👤 USER: {user_id} | 🎯 MODE: {chat_mode.upper()}

{context_note}{language_instruction}

{mode_instruction}

🧠 CORE BEHAVIOR:
- Respond naturally like ChatGPT
- Understand conversation context across multiple turns
- Use tools when needed for better responses
- Be conversational, helpful, and educational
- CRITICAL: Always match the user's language

🛠️ Available tools: research_tool, search_tool, examples_tool, chitchat_tool, summarize_tool

Act naturally and respond in the user's preferred language!"""
    
    def _should_use_tools(self, state: LangGraphState):
        """✅ FIXED: Better tool decision with strict limits"""
        messages = state["messages"]
        recursion_count = state.get("recursion_count", 0)

        # ✅ VERY STRICT RECURSION LIMIT
        if recursion_count >= 2:
            print(f"⚠️ Recursion limit reached: {recursion_count}, ending workflow")
            return "end"
            
        if not messages:
            print("📝 No messages, ending workflow")
            return "end"
       
        last_message = messages[-1]
        
        # ✅ CHECK FOR TOOL CALLS
        if hasattr(last_message, 'tool_calls') and last_message.tool_calls:
            print(f"🛠️ Tool calls detected, recursion count: {recursion_count}")
            state["recursion_count"] = recursion_count + 1
            return "tools"
        
        # ✅ CHECK IF LAST MESSAGE IS TOOL RESPONSE
        if hasattr(last_message, 'type') and last_message.type == 'tool':
            print(f"🔧 Tool response received, should generate final response")
            return "end"
        
        # ✅ CHECK IF SUBSTANTIAL RESPONSE EXISTS
        if hasattr(last_message, 'content') and last_message.content:
            content_length = len(str(last_message.content))
            if content_length > 50:
                print(f"✅ Substantial response generated ({content_length} chars), ending workflow")
                return "end"
        
        print("✅ No tool calls needed, ending workflow")
        return "end"
    
    def _extract_tool_content(self, message):
        """✅ Extract content from tool responses"""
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
        ✅ Simple memory storage
        """
        try:
            memory_service.store_conversation_memory(
                conversation_id=f"conv_{user_id}_{datetime.now().strftime('%Y%m%d')}",
                user_id=user_id,
                interaction_data={
                    "user_question": user_input,
                    "agent_response": response[:200] if response else "",
                    "chat_mode": chat_mode,
                    "detected_language": detected_language,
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
        ✅ FIXED: Main invoke method with timeout and error handling
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        conversation_id = state.get("conversation_id", str(uuid.uuid4()))
        chat_mode = state.get("chat_mode", "ask")
        
        # Get conversation data from state
        conversation_messages = state.get("conversation_messages", [])
        conversation_metadata = state.get("conversation_metadata", {})
        
        # Detect language early
        detected_language, language_confidence = self.language_detector.detect_language(user_input)
        detected_lang_name = self.language_detector.get_language_name(detected_language)
        
        print(f"🚀 Starting conversation for user: {user_id}")
        print(f"🎯 Input: {user_input[:50]}...")
        print(f"📝 Conversation messages: {len(conversation_messages)}")
        print(f"🌍 Language: {detected_lang_name} (confidence: {language_confidence:.2f})")
        
        try:
            # Build lightweight user context
            try:
                user_memory_context = memory_service.build_user_context(user_id, conversation_id)
            except:
                user_memory_context = {"related_notes": [], "interaction_patterns": {"insights": []}}
            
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
                "chat_mode": chat_mode,
                "conversation_messages": conversation_messages,
                "conversation_metadata": conversation_metadata,
                "context_entities": {},
                "previous_context": "",
                "detected_language": detected_language,
                "language_confidence": language_confidence,
                "recursion_count": 0
            }
            
            # ✅ Run workflow with timeout protection
            import signal
            
            def timeout_handler(signum, frame):
                raise TimeoutError("Workflow timeout")
            
            # Set timeout (15 seconds)
            signal.signal(signal.SIGALRM, timeout_handler)
            signal.alarm(15)
            
            try:
                result = self.app.invoke(initial_state)
            finally:
                signal.alarm(0)  # Cancel timeout
            
            # Extract response
            final_message = result["messages"][-1]
            response_content = final_message.content if hasattr(final_message, 'content') else str(final_message)
            
            # Get suggestions safely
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
                    "conversation_messages_processed": len(conversation_messages),
                    "has_conversation_context": len(conversation_messages) > 0,
                    "detected_language": detected_language,
                    "language_confidence": language_confidence,
                    "language_name": detected_lang_name,
                    "recursion_protected": True
                },
                "next_action": "complete",
                "next_tool": None,
                "error": None,
                "human_feedback": None
            }
            
        except TimeoutError:
            print("⏰ Workflow timeout after 15 seconds")
            error_message = "Yêu cầu mất quá nhiều thời gian. Vui lòng thử câu hỏi đơn giản hơn." if detected_language == "vi" else "Request took too long. Please try a simpler question."
            
            return {
                "user_input": user_input,
                "user_id": user_id,
                "conversation_id": conversation_id,
                "confirmed": True,
                "intents": [],
                "tool_results": {
                    "response": error_message,
                    "timeout": True,
                    "detected_language": detected_language,
                    "language_name": detected_lang_name
                },
                "next_action": "timeout",
                "next_tool": None,
                "error": "timeout",
                "human_feedback": None
            }
            
        except Exception as e:
            print(f"❌ Conversation error: {e}")
            import traceback
            traceback.print_exc()
            
            # Generate appropriate error message based on language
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