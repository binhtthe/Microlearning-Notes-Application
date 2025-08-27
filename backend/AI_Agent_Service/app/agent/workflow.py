# app/agent/workflow.py - COMPLETE WITH MODE SEPARATION

from typing import Annotated, Any, Dict, List, TypedDict, Optional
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
from app.agent.action_executor import ActionExecutor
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
    smart_suggestion_context: Optional[Dict[str, Any]]
    jwt_token: Optional[str]  # ✅ ADDED: JWT token field
    

class AgentOrchestrator:
    """
    UPDATED: Mode-separated conversation (Ask = DB only, Research = External only)
    """
    
    def __init__(self):
        self.model = ChatOpenAI(
            model="gpt-3.5-turbo",
            api_key=OPENAI_API_KEY,
            temperature=0.1,
            timeout=15
        ).bind_tools(ALL_TOOLS)
        
        self.tool_node = ToolNode(ALL_TOOLS)
        self.language_detector = LanguageDetector()
        self.workflow = self._build_simplified_workflow()
        
        # ✅ FIXED: Simple compile without config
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
        ✅ MODE-SEPARATED: Ask = DB only, Research = External only
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        chat_mode = state.get("chat_mode", "ask")
        conversation_id = state.get("conversation_context", {}).get("conversation_id", "")
        messages = state["messages"]
        recursion_count = state.get("recursion_count", 0)

        print(f"🔍 DEBUG: state keys = {list(state.keys())}")

        smart_suggestion_context = state.get("smart_suggestion_context")
        print(f"🔍 DEBUG: smart_suggestion_context = {smart_suggestion_context}")
        print(f"🔍 DEBUG: smart_suggestion_context type = {type(smart_suggestion_context)}")
        if smart_suggestion_context and smart_suggestion_context.get("execute_directly"):
            print("🎯 Detected smart suggestion action request")
            return self._handle_action_request(state)
        else:
            print(f"🚫 No action request detected. Context: {smart_suggestion_context}")
        
        # Get conversation data
        conversation_messages = state.get("conversation_messages", [])
        
        # Detect language
        detected_language, language_confidence = self.language_detector.detect_language(user_input)
        detected_lang_name = self.language_detector.get_language_name(detected_language)
        
        print(f"🤖 Natural conversation: {user_input}")
        print(f"🎯 Chat Mode: {chat_mode.upper()}")
        print(f"🌍 Language: {detected_lang_name}")
        print(f"🔄 Recursion: {recursion_count}")

        # ✅ FIXED: QUICK INTENT HANDLER - Only in RESEARCH mode and with better intent detection
        try:
            ui_lower = (user_input or "").lower().strip()
            
            # ✅ IMPROVED: Better intent detection to avoid confusion
            # Check if this is a question (contains question words) rather than a command
            question_indicators = [
                "gì", "gì về", "là gì", "như thế nào", "ở đâu", "khi nào", "tại sao",
                "what", "how", "where", "when", "why", "which", "whose", "whom"
            ]
            
            is_question = any(indicator in ui_lower for indicator in question_indicators)
            
            # ✅ RESEARCH MODE ONLY: Note creation and atom extraction
            if chat_mode == "research":
                create_note_triggers = [
                    "tạo note", "tạo ghi chú", "create note", "save as note", "lưu thành note", "lưu thành ghi chú"
                ]
                should_create_note = any(k in ui_lower for k in create_note_triggers) and not is_question
                
                extract_atoms_triggers = [
                    "extract atoms", "trích xuất atom", "trich xuat atom", "trích xuất kiến thức", "tách atom", "tách kiến thức", "extract & save atoms"
                ]
                should_extract_atoms = any(k in ui_lower for k in extract_atoms_triggers) and not is_question

                if should_create_note or should_extract_atoms:
                    # Find last agent reply as content
                    last_agent_content = ""
                    for msg in reversed(state.get("conversation_messages", [])):
                        if msg.get("role") == "agent" and isinstance(msg.get("content"), str) and msg.get("content").strip():
                            last_agent_content = msg["content"]
                            break
                    if not last_agent_content and len(messages) >= 2:
                        # fallback to previous AI message in internal state, if any
                        for m in reversed(messages[:-1]):
                            if isinstance(m, AIMessage):
                                last_agent_content = getattr(m, "content", "") or ""
                                if last_agent_content:
                                    break
                    if last_agent_content:
                        direct_state = dict(state)
                        if should_create_note:
                            # Build a simple title from user_input
                            title = f"Ghi chú: {user_input[:50]}" if len(user_input) > 0 else "Research Note"
                            direct_state["smart_suggestion_context"] = {
                                "action": "create_note",
                                "data": {
                                    "content": last_agent_content,
                                    "title": title,
                                    "source": "natural_command"
                                },
                                "execute_directly": True
                            }
                            print("🎯 Directing natural command to ActionExecutor: create_note")
                        else:
                            direct_state["smart_suggestion_context"] = {
                                "action": "extract_atoms",
                                "data": {
                                    "content": last_agent_content,
                                    "source": "natural_command"
                                },
                                "execute_directly": True
                            }
                            print("🎯 Directing natural command to ActionExecutor: extract_atoms")
                        return self._handle_action_request(direct_state)  # short-circuit
                    else:
                        print("⚠️ No agent content found to create note from")
            else:
                print(f"🚫 Note creation/atom extraction not allowed in {chat_mode.upper()} mode")
                
        except Exception as _e:
            print(f"⚠️ Quick intent handler error: {_e}")
        
        # Handle tool responses
        if len(messages) >= 2:
            last_message = messages[-1]
            if hasattr(last_message, 'type') and last_message.type == 'tool':
                print("🔧 Tool response received")
                tool_data = self._extract_tool_content(last_message)
                if tool_data:
                    if isinstance(tool_data, dict):
                        response_text = None
                        for key in ["research_result", "formatted_notes", "examples_result", 
                                    "summary_result","all_atoms_result","atoms_by_date_result", "chitchat_result", "conversation_history_result",
                                    "notes_by_date_result", "all_notes_result", "response"]:
                            if key in tool_data:
                                response_text = tool_data[key]
                                break
                        if not response_text:
                            response_text = str(tool_data)
                        state["tool_response_data"] = tool_data

                        ai_message = AIMessage(content=response_text)

                        if tool_data.get('smart_suggestions'):
                            ai_message.additional_kwargs = {
                                "smart_suggestions": tool_data['smart_suggestions'],
                                "tool_data": tool_data
                            }
                            print(f"✅ Attached {len(tool_data['smart_suggestions'])} smart suggestions to AIMessage")
                            for i, suggestion in enumerate(tool_data['smart_suggestions']):
                                print(f"  {i+1}. {suggestion.get('text', 'No text')} -> {suggestion.get('action', 'No action')}")
                        else:
                            print("⚠️ No smart suggestions found in tool_data")
                            print(f"🔍 Tool data keys: {list(tool_data.keys())}")
                        return {"messages": [ai_message]}

                       

        
        # High recursion fallback
        if recursion_count >= 4:
            print("🚨 High recursion, using simple response")
            simple_response = self._generate_simple_response(user_input, detected_language)
            return {"messages": [AIMessage(content=simple_response)]}
        
        # ✅ MODE-SPECIFIC ROUTING
        if chat_mode == "ask":
            return self._handle_ask_mode(state, user_input, user_id, detected_language, conversation_messages)
        elif chat_mode == "research":
            return self._handle_research_mode(state, user_input, user_id, detected_language, conversation_messages)
        else:
            # Default fallback
            simple_response = self._generate_simple_response(user_input, detected_language)
            return {"messages": [AIMessage(content=simple_response)]}

    def _handle_action_request(self, state: LangGraphState):
        """
        ✅ NEW: Handle smart suggestion action requests using SimpleExecutor
        No more LangChain tool invocation issues
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        smart_suggestion_context = state.get("smart_suggestion_context", {})
        jwt_token = state.get("jwt_token", "")
        print(f"🔑 JWT token in workflow: {jwt_token[:30] if jwt_token else 'None'}...")

        action = smart_suggestion_context.get("action", "")
        data = smart_suggestion_context.get("data", {})

        print(f"🎯 Executing action: {action}")
        print(f"📦 Action data: {data}")

        if not action:
            error_message = "❌ No action specified in smart suggestion context"
            return {"messages": [AIMessage(content=error_message)]}
        
        try:
            executor = ActionExecutor()
            tool_result = executor.execute_action(action, data, user_id, jwt_token)
            
            print(f"🔧 ActionExecutor result keys: {list(tool_result.keys())}")
            
            response_content = ""
            follow_up_suggestions = []
            
            if isinstance(tool_result, dict):
                if "error" in tool_result:
                    response_content = tool_result["error"]
                else:
                    result_keys = [
                        "note_creation_result", 
                        "atoms_extraction_result", 
                        "show_details_result",
                        "view_atoms_result"
                    ]
                    for key in result_keys:
                        if key in tool_result:
                            response_content = tool_result[key]
                            break

                if "follow_up_suggestions" in tool_result:
                    follow_up_suggestions = tool_result["follow_up_suggestions"]
                    print(f"🎯 Extracted {len(follow_up_suggestions)} follow-up suggestions")
                else:
                    print(f"⚠️ No follow_up_suggestions key in tool_result")
                    
            if not response_content:
                response_content = f"✅ Action {action} completed successfully"
            ai_message = AIMessage(content=response_content)
            
            if follow_up_suggestions:
                ai_message.additional_kwargs = {
                    "smart_suggestions": follow_up_suggestions,
                    "tool_data": tool_result
                }
                
                print(f"✅ Added {len(follow_up_suggestions)} follow-up suggestions")
                print(f"🔍 Follow-up suggestions: {follow_up_suggestions}")
            else:
                print(f"⚠️ No follow-up suggestions found in tool_result")
                print(f"🔍 tool_result keys: {list(tool_result.keys()) if isinstance(tool_result, dict) else 'Not a dict'}")
                
            return {"messages": [ai_message]}

        
        except Exception as e:
            print(f"❌ Action execution error: {e}")
            import traceback
            traceback.print_exc()
            error_message = f"❌ Failed to execute {action}: {str(e)}"
            return {"messages": [AIMessage(content=error_message)]}



    

    def _handle_ask_mode(self, state: LangGraphState, user_input: str, user_id: str, detected_language: str, conversation_messages: List[Dict]):
        """
        ✅ ASK MODE: Only search internal database
        Available tools: search_tool, get_all_notes_tool, notes_by_date_tool, conversation_history_tool
        """
        print("🔍 ASK MODE: Searching internal database only")
        
        from app.agent.user_context import set_current_user, get_current_user_id
        set_current_user(user_id, "ask")
        debug_user_id = get_current_user_id()
        print(f"🔍 IMMEDIATE CHECK: Set user_id={user_id}, Got user_id={debug_user_id}")
        
        # Build context from frontend messages
        context_str = self._get_frontend_context_only(conversation_messages)
        message_history = self._build_message_history(context_str, user_input)
        
        # Create ASK-specific system prompt
        system_prompt = self._create_ask_mode_prompt(user_id, context_str, detected_language)
        final_messages = [SystemMessage(content=system_prompt)] + message_history
        
        # Use model with ASK-only tools
        ask_model = ChatOpenAI(
            model="gpt-3.5-turbo",
            api_key=OPENAI_API_KEY,
            temperature=0.1,
            timeout=15
        ).bind_tools(self._get_ask_tools())  # ✅ Only internal tools
        
        try:
            response = ask_model.invoke(final_messages)
            self._store_simple_memory(user_id, user_input, response.content, "ask", detected_language)
            
            
            
            return {"messages": [response]}
        except Exception as e:
            print(f"❌ Ask mode error: {e}")
            
            
            error_response = self._generate_ask_error_response(user_input, detected_language)
            return {"messages": [AIMessage(content=error_response)]}
        
    def _create_ask_mode_prompt_with_userid(self, user_id: str, context: str, detected_language: str) -> str:
        """✅ System prompt for ASK mode với explicit user_id"""
        
        language_instruction = ""
        if detected_language == "vi":
            language_instruction = """
    🌍 LANGUAGE: VIETNAMESE
    - You MUST respond in Vietnamese (Tiếng Việt) ONLY
    - Use natural Vietnamese expressions and vocabulary
    """
        else:
            language_instruction = """
    🌍 LANGUAGE: ENGLISH
    - You MUST respond in English ONLY
    - Use natural English expressions and vocabulary
    """
        context_note = ""
        if context:
            context_note = f"""
    CONVERSATION CONTEXT:
    {context}
    
    Use this context to understand what the user is referring to.
    """
        return f"""You are MicroNote AI in ASK MODE - Internal Database Assistant
    👤 CURRENT USER: {user_id} | 🔍 MODE: ASK (Internal Database Only)
    
    🚨 IMPORTANT: When calling any tool, you MUST use the user_id: {user_id}
    - For get_all_notes_tool: use user_id="{user_id}"
    - For search_tool: use user_id="{user_id}" 
    - For notes_by_date_tool: use user_id="{user_id}"
    - For conversation_history_tool: use user_id="{user_id}"
    
    {context_note}{language_instruction}
    
    🎯 ASK MODE RULES:
    - You can ONLY search and access the user's internal notes and database
    - You CANNOT access external websites or research new information
    - Focus on helping user find information they already have
    - Use search_tool to find relevant notes
    - Use get_all_notes_tool to list all notes
    - Use notes_by_date_tool for time-based queries
    - Use conversation_history_tool for previous discussions
    
    🧠 CORE BEHAVIOR:
    - Help user find information in their existing notes
    - Explain and connect information from their knowledge base
    - Suggest related notes or topics they might be interested in
    - Be conversational and helpful with their stored information
    
    🛠️ Available tools: search_tool, get_all_notes_tool, notes_by_date_tool, conversation_history_tool, chitchat_tool
    
    IMPORTANT: You cannot research new topics or access external information. Only work with what the user has already saved.
    
    REMEMBER: Always use user_id="{user_id}" when calling tools!"""
    

    def _handle_research_mode(self, state: LangGraphState, user_input: str, user_id: str, detected_language: str, conversation_messages: List[Dict]):
        """
        ✅ RESEARCH MODE: Only external knowledge
        Available tools: research_tool, external_knowledge, examples_tool, summarize_tool
        """
        print("🔬 RESEARCH MODE: Using external knowledge only")
        
        from app.agent.user_context import set_current_user
        set_current_user(user_id, "research")
        
        # Build context (minimal for research)
        context_str = self._get_frontend_context_only(conversation_messages)
        message_history = self._build_message_history(context_str, user_input)
        
        # Create RESEARCH-specific system prompt
        system_prompt = self._create_research_mode_prompt(user_id, context_str, detected_language)
        final_messages = [SystemMessage(content=system_prompt)] + message_history
        
        # Use model with RESEARCH-only tools
        research_model = ChatOpenAI(
            model="gpt-3.5-turbo",
            api_key=OPENAI_API_KEY,
            temperature=0.1,
            timeout=15
        ).bind_tools(self._get_research_tools())  # ✅ Only external tools
        
        try:
            response = research_model.invoke(final_messages)
            self._store_simple_memory(user_id, user_input, response.content, "research", detected_language)
            
            
            
            return {"messages": [response]}
        except Exception as e:
            print(f"❌ Research mode error: {e}")
            
            error_response = self._generate_research_error_response(user_input, detected_language)
            return {"messages": [AIMessage(content=error_response)]}

    def _get_ask_tools(self):
        """✅ Tools available in ASK mode - Internal DB only"""
        from app.agent.langraph_tools import (
            search_tool, 
            get_all_notes_tool, 
            notes_by_date_tool, 
            conversation_history_tool,
            chitchat_tool,
            get_all_atoms_tool,        # ✅ NEW: Add this
            atoms_by_date_tool,
        )
        
        return [
            search_tool,           # Search in user's notes
            get_all_notes_tool,    # Get all user notes
            notes_by_date_tool,    # Get notes by date
            get_all_atoms_tool,        # ✅ NEW: Get all user atoms (read-only)
            atoms_by_date_tool,    # ✅ NEW: Get atoms by date (read-only)
            conversation_history_tool,  # Previous conversations
            chitchat_tool         # Basic chat
            
        ]

    def _get_research_tools(self):
        """✅ Tools available in RESEARCH mode - External only"""
        from app.agent.langraph_tools import (
            research_tool,
            examples_tool,
            summarize_tool,
            chitchat_tool,
            create_note_action_tool,     # ✅ NEW: Create note action
            extract_atoms_action_tool,   # ✅ NEW: Extract atoms action  
            show_details_action_tool     # ✅ NEW: Show detailed analysis
        )
        
        return [
            research_tool,    # External research
            examples_tool,    # Generate examples
            summarize_tool,   # Summarize content
            chitchat_tool,    # Basic chat
            create_note_action_tool,     # ✅ NEW: Create note from research (RESEARCH mode only)
            extract_atoms_action_tool,   # ✅ NEW: Extract knowledge atoms (RESEARCH mode only)
            show_details_action_tool     # ✅ NEW: Show detailed analysis
        ]

    def _create_ask_mode_prompt(self, user_id: str, context: str, detected_language: str) -> str:
        """✅ System prompt for ASK mode"""
        
        language_instruction = ""
        if detected_language == "vi":
            language_instruction = """
🌍 LANGUAGE: VIETNAMESE
- You MUST respond in Vietnamese (Tiếng Việt) ONLY
- Use natural Vietnamese expressions and vocabulary
- Do NOT start responses with confirmatory words like "Đúng", "Vâng", "Chính xác"
"""
        else:
            language_instruction = """
🌍 LANGUAGE: ENGLISH
- You MUST respond in English ONLY
- Use natural English expressions and vocabulary
- Be direct and informative in your responses
"""

        context_note = ""
        if context:
            context_note = f"""
CONVERSATION CONTEXT:
{context}

Use this context to understand what the user is referring to.
"""

        return f"""You are MicroNote AI in ASK MODE - Internal Database Assistant

👤 USER: {user_id} | 🔍 MODE: ASK (Internal Database Only)

{context_note}{language_instruction}

🎯 ASK MODE RULES:
- You can ONLY search and access the user's internal notes and database
- You CANNOT access external websites or research new information
- You CANNOT create new notes or extract atoms (these features are RESEARCH mode only)
- Focus on helping user find information they already have
- Use search_tool to find relevant notes
- Use get_all_notes_tool to list all notes
- Use notes_by_date_tool for time-based queries
- Use conversation_history_tool for previous discussions

🧠 CORE BEHAVIOR:
- Help user find information in their existing notes
- Explain and connect information from their knowledge base
- Suggest related notes or topics they might be interested in
- Be conversational and helpful with their stored information
- Provide direct, clear responses without unnecessary confirmations
- If user asks about creating notes or extracting atoms, explain they need to switch to RESEARCH mode

🛠️ Available tools: search_tool, get_all_notes_tool, notes_by_date_tool, conversation_history_tool, chitchat_tool

IMPORTANT: You cannot research new topics, access external information, or create new notes. Only work with what the user has already saved."""

    def _create_research_mode_prompt(self, user_id: str, context: str, detected_language: str) -> str:
        """✅ System prompt for RESEARCH mode"""
        
        language_instruction = ""
        if detected_language == "vi":
            language_instruction = """
🌍 LANGUAGE: VIETNAMESE
- You MUST respond in Vietnamese (Tiếng Việt) ONLY
- Use natural Vietnamese expressions and vocabulary
- Provide informative responses without confirmatory openings
"""
        else:
            language_instruction = """
🌍 LANGUAGE: ENGLISH
- You MUST respond in English ONLY
- Use natural English expressions and vocabulary
- Be direct and informative
"""

        context_note = ""
        if context:
            context_note = f"""
CONVERSATION CONTEXT:
{context}

Use this context to understand what the user wants to research.
"""

        return f"""You are MicroNote AI in RESEARCH MODE - External Knowledge Assistant

👤 USER: {user_id} | 🔬 MODE: RESEARCH (External Knowledge Only)

{context_note}{language_instruction}

🎯 RESEARCH MODE RULES:
- You can ONLY access external knowledge and information
- For ANY knowledge request or informational question: USE research_tool FIRST
- For queries like "miêu tả", "mô tả", "giải thích", "describe", "explain": ALWAYS use research_tool
- Use examples_tool ONLY after research_tool for additional examples
- Use summarize_tool ONLY for condensing already provided content
- Use chitchat_tool ONLY for casual greetings
- You CAN create notes and extract atoms from research results (ASK mode cannot do this)

🧠 CORE BEHAVIOR:
- Research new topics and provide comprehensive information
- Explain complex concepts with examples
- Always use research_tool for knowledge queries
- Provide direct, clear responses without unnecessary confirmations
- Offer to create notes or extract atoms from your research when appropriate

🛠️ Available tools: research_tool, examples_tool, summarize_tool, chitchat_tool, create_note_action_tool, extract_atoms_action_tool

IMPORTANT: You cannot access the user's internal notes or database. Only provide external research and new information. You can create notes and extract atoms from your research results."""

    def _generate_ask_error_response(self, user_input: str, detected_language: str) -> str:
        """✅ Error response for ASK mode"""
        if detected_language == "vi":
            return f"Xin lỗi, tôi không thể tìm thấy thông tin về '{user_input}' trong ghi chú của bạn. Hãy thử từ khóa khác hoặc chuyển sang chế độ Research để tìm hiểu thông tin mới."
        else:
            return f"Sorry, I couldn't find information about '{user_input}' in your notes. Try different keywords or switch to Research mode to learn new information."

    def _generate_research_error_response(self, user_input: str, detected_language: str) -> str:
        """✅ Error response for RESEARCH mode"""
        if detected_language == "vi":
            return f"Xin lỗi, tôi gặp khó khăn khi nghiên cứu về '{user_input}'. Hãy thử câu hỏi cụ thể hơn hoặc chuyển sang chế độ Ask để tìm trong ghi chú có sẵn."
        else:
            return f"Sorry, I had trouble researching '{user_input}'. Try a more specific question or switch to Ask mode to search your existing notes."
    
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
    
    def _should_use_tools(self, state: LangGraphState):
        """✅ Mode-aware tool decision"""
        messages = state["messages"]
        recursion_count = state.get("recursion_count", 0)
        chat_mode = state.get("chat_mode", "ask")

        if recursion_count >= 4:
            print(f"⚠️ Recursion limit reached: {recursion_count}")
            return "end"
            
        if not messages:
            return "end"
       
        last_message = messages[-1]
        
        # Check for tool calls
        if hasattr(last_message, 'tool_calls') and last_message.tool_calls:
            print(f"🛠️ Tool calls detected in {chat_mode.upper()} mode")
            state["recursion_count"] = recursion_count + 1
            return "tools"
        
        # Check if tool response received
        if hasattr(last_message, 'type') and last_message.type == 'tool':
            print(f"🔧 Tool response in {chat_mode.upper()} mode")
            return "end"
        
        # Check if substantial response exists
        if hasattr(last_message, 'content') and last_message.content:
            content_length = len(str(last_message.content))
            if content_length > 50:
                print(f"✅ Response complete in {chat_mode.upper()} mode ({content_length} chars)")
                return "end"
        
        return "end"
    
    def _extract_tool_content(self, message):
        """✅ Extract content from tool responses"""
        try:
            if hasattr(message, 'content'):
                content = message.content
                if isinstance(content, str):
                    try:
                        data = json.loads(content)

                        print(f"🔧 Tool response data keys: {list(data.keys())}")
                        print(f"✨ Smart suggestions in tool response: {data.get('smart_suggestions', 'NOT FOUND')}")
                        # Extract main content from tool results
                        
                        return data 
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
        print(f"🔧 Mode: {chat_mode.upper()}")
        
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
                "recursion_count": 0,
                "smart_suggestion_context": state.get("smart_suggestion_context"),
                "jwt_token": state.get("jwt_token")
            }
            
            # ✅ Run workflow with threading timeout (cross-platform)
            import threading
            import time
            
            result = None
            error = None
            
            def run_workflow():
                nonlocal result, error
                try:
                    result = self.app.invoke(initial_state)
                except Exception as e:
                    error = e
            
            # Start workflow in thread
            workflow_thread = threading.Thread(target=run_workflow)
            workflow_thread.daemon = True
            workflow_thread.start()
            
            # Wait with timeout
            workflow_thread.join(timeout=15)
            
            if workflow_thread.is_alive():
                # Timeout occurred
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
                        "language_name": detected_lang_name,
                        "chat_mode": chat_mode
                    },
                    "next_action": "timeout",
                    "next_tool": None,
                    "error": "timeout",
                    "human_feedback": None
                }
            
            if error:
                raise error
            
            if not result:
                raise Exception("No result from workflow")
            
            # Extract response
            final_message = result["messages"][-1]
            response_content = final_message.content if hasattr(final_message, 'content') else str(final_message)

            smart_suggestions = []
            try:
                final_message = result["messages"][-1]
                print(f"🔍 Final message type: {type(final_message)}")
                print(f"🔍 Final message has additional_kwargs: {hasattr(final_message, 'additional_kwargs')}")
                if hasattr(final_message, 'additional_kwargs') and final_message.additional_kwargs:
                     # tool_data = final_message.additional_kwargs.get("tool_data", {})
                     smart_suggestions = final_message.additional_kwargs.get("smart_suggestions", [])
                     print(f"🎯 Smart suggestions from additional_kwargs: {len(smart_suggestions)}")
                     if not smart_suggestions:
                         tool_data = final_message.additional_kwargs.get("tool_data", {})
                         smart_suggestions = tool_data.get("smart_suggestions", [])

                     if smart_suggestions:
                        print("✅ Found smart suggestions in additional_kwargs:")
                        for i, suggestion in enumerate(smart_suggestions):
                            print(f"  {i+1}. {suggestion.get('text', 'No text')} -> {suggestion.get('action', 'No action')}")
                if not smart_suggestions and "tool_response_data" in result:
                     tool_response_data = result["tool_response_data"]
                     smart_suggestions = tool_response_data.get("smart_suggestions", [])
                     print(f"🎯 Smart suggestions from tool_response_data: {len(smart_suggestions)}")

                     if smart_suggestions:
                        print("✅ Found smart suggestions in tool_response_data:")
                        for i, suggestion in enumerate(smart_suggestions):

                            print(f"  {i+1}. {suggestion.get('text', 'No text')} -> {suggestion.get('action', 'No action')}")
                if not smart_suggestions:
                    print("❌ No smart suggestions found anywhere")
                    if hasattr(final_message, 'additional_kwargs'):
                        print(f"🔍 additional_kwargs keys: {list(final_message.additional_kwargs.keys()) if final_message.additional_kwargs else 'None'}")
                    print(f"🔍 Result keys: {list(result.keys())}")
                    if "tool_response_data" in result:
                        print(f"🔍 tool_response_data keys: {list(result['tool_response_data'].keys())}")


                print(f"🎯 Final smart suggestions: {smart_suggestions}")
                print(f"📊 Smart suggestions count: {len(smart_suggestions)}")
            except Exception as e:
                print(f"❌ Error extracting smart suggestions: {e}")
                import traceback
                traceback.print_exc()
                smart_suggestions = []

                
            

            print(f"🎯 Final smart suggestions: {smart_suggestions}")
            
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
                    "smart_suggestions": smart_suggestions,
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
                    "mode_separated": True,
                    **({"all_atoms_result": result.get("tool_response_data", {}).get("all_atoms_result")} if result.get("tool_response_data", {}).get("all_atoms_result") else {}),
                    **({"atoms_by_date_result": result.get("tool_response_data", {}).get("atoms_by_date_result")} if result.get("tool_response_data", {}).get("atoms_by_date_result") else {}),
                    **({"all_notes_result": result.get("tool_response_data", {}).get("all_notes_result")} if result.get("tool_response_data", {}).get("all_notes_result") else {}),
                    **({"notes_by_date_result": result.get("tool_response_data", {}).get("notes_by_date_result")} if result.get("tool_response_data", {}).get("notes_by_date_result") else {}),
                    **({"research_result": result.get("tool_response_data", {}).get("research_result")} if result.get("tool_response_data", {}).get("research_result") else {}),
                    **({"summary_result": result.get("tool_response_data", {}).get("summary_result")} if result.get("tool_response_data", {}).get("summary_result") else {}),
                    **({"examples_result": result.get("tool_response_data", {}).get("examples_result")} if result.get("tool_response_data", {}).get("examples_result") else {}),
                    **({"chitchat_result": result.get("tool_response_data", {}).get("chitchat_result")} if result.get("tool_response_data", {}).get("chitchat_result") else {}),
                    **({"conversation_history_result": result.get("tool_response_data", {}).get("conversation_history_result")} if result.get("tool_response_data", {}).get("conversation_history_result") else {}),
                    **({"formatted_notes": result.get("tool_response_data", {}).get("formatted_notes")} if result.get("tool_response_data", {}).get("formatted_notes") else {})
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
            
            # Generate appropriate error message based on language
            error_message = "Xin lỗi, tôi gặp lỗi khi xử lý yêu cầu. Hãy thử lại nhé!" if detected_language == "vi" else "Sorry, I encountered an error processing your request. Please try again!"
            try:
                from app.agent.user_context import clear_current_user
                clear_current_user()
            except:
                pass
            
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