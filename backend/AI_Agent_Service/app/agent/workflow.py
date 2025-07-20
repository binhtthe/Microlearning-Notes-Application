# app/agent/workflow.py - MEMORY-ENHANCED VERSION WITH CHAT MODE SUPPORT

from typing import Annotated, Any, Dict, List
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage, ToolMessage, SystemMessage
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from app.config import OPENAI_API_KEY
from app.agent.langraph_tools import ALL_TOOLS
from app.agent.models import AgentState as OldAgentState
from app.service_initializer import memory_service  # NEW IMPORT
import json
import uuid
from datetime import datetime

# LangGraph State
class LangGraphState(Dict):
    messages: Annotated[List, add_messages]
    user_id: str
    user_input: str
    conversation_context: Dict
    user_memory_context: Dict  # NEW: User memory context
    chat_mode: str  # ✅ NEW: Chat mode context

class AgentOrchestrator:
    """
    ✅ MEMORY-ENHANCED: LangGraph-based Agent với Cross-Session Memory và Chat Mode Support
    """
    
    def __init__(self):
        self.model = ChatOpenAI(
            model="gpt-4o",
            api_key=OPENAI_API_KEY,
            temperature=0.1
        ).bind_tools(ALL_TOOLS)
        
        self.tool_node = ToolNode(ALL_TOOLS)
        self.workflow = self._build_workflow()
        self.app = self.workflow.compile()
        self.conversation_memory = {}  # Local conversation cache
    
    def _build_workflow(self):
        """Xây dựng LangGraph workflow với memory và chat mode"""
        workflow = StateGraph(LangGraphState)
        
        workflow.add_node("agent", self._agent_node)
        workflow.add_node("tools", self.tool_node)
        
        workflow.add_edge(START, "agent")
        
        workflow.add_conditional_edges(
            "agent",
            self._should_continue,
            {
                "continue": "tools",
                "end": END
            }
        )
        
        workflow.add_edge("tools", "agent")
        
        return workflow
    
    def _agent_node(self, state: LangGraphState):
        """
        ✅ MEMORY-ENHANCED: Agent node với user context awareness và chat mode
        """
        messages = state["messages"]
        user_id = state.get("user_id", "default")
        context = state.get("conversation_context", {})
        user_memory = state.get("user_memory_context", {})  # NEW
        chat_mode = state.get("chat_mode", "ask")  # ✅ NEW: Get chat mode
        
        print(f"🎯 Agent processing in {chat_mode} mode for user {user_id}")
        
        # ✅ HANDLE APPROVAL RESPONSES (existing logic with mode awareness)
        if len(messages) >= 2:
            last_message = messages[-1]
            prev_message = messages[-2]
            
            if (isinstance(last_message, ToolMessage) and 
                hasattr(prev_message, 'tool_calls') and 
                prev_message.tool_calls):
                
                tool_name = prev_message.tool_calls[0]['name']
                
                # Handle research tool approval responses (existing logic)
                if tool_name == 'research_tool':
                    try:
                        tool_result = json.loads(last_message.content)
                        
                        if tool_result.get("requires_approval") and tool_result.get("approval_request"):
                            print(f"🔔 Research requires approval in {chat_mode} mode")
                            
                            conversation_id = context.get("conversation_id", "default")
                            if conversation_id not in self.conversation_memory:
                                self.conversation_memory[conversation_id] = {}
                            
                            self.conversation_memory[conversation_id]["pending_approval"] = tool_result["approval_request"]
                            
                            approval_message = AIMessage(
                                content=json.dumps({
                                    "requires_approval": True,
                                    "approval_request": tool_result["approval_request"],
                                    "chat_mode": chat_mode  # ✅ NEW: Include mode in approval
                                })
                            )
                            return {"messages": [approval_message]}
                        
                        elif tool_result.get("research_result"):
                            research_content = tool_result["research_result"]
                            
                            # ✅ NEW: Store research interaction in memory with mode
                            self._store_interaction_memory(user_id, context.get("conversation_id"), {
                                "tool_used": "research_tool",
                                "topic": self._extract_topic_from_messages(messages),
                                "success": True,
                                "user_question": state.get("user_input", ""),
                                "agent_response": research_content,
                                "key_insight": f"Research completed on topic",
                                "chat_mode": chat_mode  # ✅ NEW: Include mode
                            })
                            
                            direct_response = AIMessage(content=research_content)
                            return {"messages": [direct_response]}
                            
                    except Exception as e:
                        print(f"Error processing research tool result: {e}")
                
                # ✅ ENHANCED: Handle other tools with mode awareness
                elif tool_name in ['note_quality_tool', 'summarize_tool', 'examples_tool', 'chitchat_tool', 'search_tool',
                                  'conversation_history_tool', 'notes_by_date_tool']:
                    try:
                        tool_result = json.loads(last_message.content)
                        
                        # ✅ ENHANCED: Map tool results including new atom learning tools
                        result_key_map = {
                            'note_quality_tool': 'evaluation_result',
                            'summarize_tool': 'summary_result', 
                            'examples_tool': 'examples_result',
                            'chitchat_tool': 'chitchat_result',
                            'search_tool': 'search_status',
                            'browse_atoms_by_topic_tool': 'browse_result',
                            'conversation_history_tool': 'conversation_history_result',
                            'notes_by_date_tool': 'notes_by_date_result'
                        }
                        
                        result_key = result_key_map.get(tool_name)
                        content = None
                        
                        # ✅ ENHANCED: Handle different tool result formats
                        if tool_name == 'search_tool':
                            if tool_result.get("formatted_notes"):
                                content = tool_result["formatted_notes"]
                        elif tool_name in ['browse_atoms_by_topic_tool']:
                            # Handle atom learning tools with special processing
                            if result_key in tool_result:
                                content = tool_result[result_key]
                                
                                # Add learning context to messages for frontend
                                if tool_name == 'start_learning_session_tool' and tool_result.get("session_active"):
                                    learning_context = {
                                        "session_active": tool_result.get("session_active"),
                                        "atoms_count": tool_result.get("atoms_count"),
                                        "current_atom": tool_result.get("current_atom"),
                                        "requires_interaction": tool_result.get("requires_interaction")
                                    }
                                    # Store learning context for frontend
                                    context["learning_context"] = learning_context
                                    
                        elif result_key and result_key in tool_result:
                            content = tool_result[result_key]
                        
                        if content:
                            # ✅ NEW: Store tool interaction in memory with mode
                            self._store_interaction_memory(user_id, context.get("conversation_id"), {
                                "tool_used": tool_name,
                                "topic": self._extract_topic_from_messages(messages),
                                "success": True,
                                "user_question": state.get("user_input", ""),
                                "agent_response": content[:200] + "..." if len(content) > 200 else content,
                                "chat_mode": chat_mode  # ✅ NEW: Include mode
                            })
                            
                            # ✅ ENHANCED: Create response with mode-aware formatting
                            mode_prefix = f"🔍 [ASK]" if chat_mode == "ask" else f"🌍 [RESEARCH]"
                            formatted_content = f"{mode_prefix} {content}"
                            
                            direct_response = AIMessage(content=formatted_content)
                            return {"messages": [direct_response]}
                            
                    except Exception as e:
                        print(f"Bypass error for {tool_name}: {e}")
        
        # ✅ MEMORY-ENHANCED SYSTEM PROMPT với chat mode
        if not messages or not isinstance(messages[0], SystemMessage):
            system_prompt = self._create_memory_aware_system_prompt(user_id, context, user_memory, chat_mode)
            messages = [SystemMessage(content=system_prompt)] + messages
        
        response = self.model.invoke(messages)
        return {"messages": [response]}
    
    def _create_memory_aware_system_prompt(self, user_id: str, context: Dict, user_memory: Dict, chat_mode: str) -> str:
        """
        ✅ ENHANCED: Memory-aware system prompt với comprehensive chat mode support
        """
        
        # Build user context section (giữ nguyên existing logic)
        user_context_section = ""
        if user_memory:
            preferences = user_memory.get("preferences", {})
            recent_activity = user_memory.get("recent_activity", {})
            patterns = user_memory.get("interaction_patterns", {}).get("patterns", {})
            
            # User preferences
            if preferences:
                comm_style = preferences.get("communication_style", "balanced")
                response_length = preferences.get("response_length", "medium")
                expertise_level = preferences.get("expertise_level", "intermediate")
                
                user_context_section += f"""
✅ **USER PREFERENCES:**
- Communication Style: {comm_style}
- Response Length: {response_length}  
- Expertise Level: {expertise_level}
- Content Format: {preferences.get("content_format", "mixed")}
"""
            
            # Recent activity
            if recent_activity.get("recent_topics"):
                topics = ", ".join(recent_activity["recent_topics"][:3])
                user_context_section += f"""
📚 **RECENT ACTIVITY:**
- Recent Topics: {topics}
- Recent Tools Used: {", ".join(recent_activity.get("recent_tools", [])[:3])}
- Total Interactions: {recent_activity.get("interaction_count", 0)}
"""
            
            # User patterns
            if patterns:
                if patterns.get("most_used_tools"):
                    top_tool = max(patterns["most_used_tools"], key=patterns["most_used_tools"].get)
                    user_context_section += f"- Favorite Tool: {top_tool}\n"
                
                if patterns.get("time_patterns"):
                    peak_time = max(patterns["time_patterns"], key=patterns["time_patterns"].get)
                    user_context_section += f"- Most Active Time: {peak_time}\n"

        # Build notes context section (giữ nguyên)
        notes_context = ""
        if context.get("retrieved_notes"):
            notes_context = "\n\n**RELATED NOTES FROM USER'S KNOWLEDGE BASE:**\n"
            for note in context["retrieved_notes"][-3:]:
                title = note.get('title', 'Không có tiêu đề')
                content_preview = note.get('content', '')[:200] + "..." if len(note.get('content', '')) > 200 else note.get('content', '')
                notes_context += f"- **{title}**: {content_preview}\n"

        # ✅ ENHANCED: Mode-specific instructions với comprehensive tool mapping
        mode_instructions = ""
        if chat_mode == "ask":
            mode_instructions = """
🔍 **ASK MODE ACTIVATED - INTERNAL KNOWLEDGE FOCUS:**

**PRIMARY MISSION:** Help user explore, search, and learn from their existing knowledge base.

**TOOL PRIORITY MATRIX:**
🏆 **TIER 1 - PRIMARY ASK TOOLS:**
- search_tool: Tìm kiếm trong ghi chú của user ⭐ TOP PRIORITY
- browse_atoms_by_topic_tool: Duyệt atoms theo chủ đề ⭐ TOP PRIORITY  

📋 **TIER 2 - SECONDARY ASK TOOLS:**
- conversation_history_tool: Lịch sử cuộc trò chuyện
- notes_by_date_tool: Tìm notes theo ngày tạo
- answer_atom_tool: Trả lời câu hỏi atoms trong learning session

💬 **TIER 3 - SUPPORT TOOLS:**
- chitchat_tool: Trò chuyện xã giao khi cần

⛔ **AVOID IN ASK MODE:**
- research_tool: Chỉ dùng khi user YÊU CẦU cụ thể external research
- external knowledge tools: Ưu tiên internal trước

**ASK MODE BEHAVIORS:**
✅ When user asks about "my notes/atoms/progress": USE internal tools FIRST
✅ Suggest learning sessions and atom reviews frequently  
✅ Reference user's existing knowledge and learning patterns
✅ Promote knowledge consolidation và review workflows
✅ Always check internal sources before suggesting external research
"""
        else:  # research mode
            mode_instructions = """
🌍 **RESEARCH MODE ACTIVATED - EXTERNAL KNOWLEDGE FOCUS:**

**PRIMARY MISSION:** Help user discover new knowledge and create comprehensive research.

**TOOL PRIORITY MATRIX:**
🏆 **TIER 1 - PRIMARY RESEARCH TOOLS:**
- research_tool: External knowledge research với approval workflow ⭐ TOP PRIORITY
- summarize_tool: Tóm tắt research findings ⭐ HIGH PRIORITY
- examples_tool: Practical illustrations cho concepts ⭐ HIGH PRIORITY  

📋 **TIER 2 - SECONDARY RESEARCH TOOLS:**
- note_quality_tool: Đánh giá research quality và structure
- external_knowledge: Supplementary information gathering

💬 **TIER 3 - SUPPORT TOOLS:**
- chitchat_tool: Clarification và follow-up questions

⛔ **MINIMIZE IN RESEARCH MODE:**
- search_tool: Only if combining với external research
- Internal tools: Use only for comparison hoặc building on existing knowledge

**RESEARCH MODE BEHAVIORS:**
✅ ALWAYS use research_tool với approval workflow cho new topics
✅ Create comprehensive, well-structured research reports
✅ Suggest note creation và atom extraction after research
✅ Focus on NEW knowledge discovery, not existing notes
✅ Encourage knowledge expansion và exploration
✅ After research: suggest "create note and extract atoms"
"""

        # Build conversation context (giữ nguyên)
        conversation_context = ""
        if context.get("current_topic"):
            conversation_context = f"\n**CURRENT CONVERSATION:** {context['current_topic']}\n"

        # Build personalized suggestions (giữ nguyên)
        suggestions_context = ""
        if user_memory.get("personalized_suggestions"):
            suggestions = user_memory["personalized_suggestions"][:2]
            if suggestions:
                suggestions_context = "\n**PROACTIVE SUGGESTIONS:**\n"
                for suggestion in suggestions:
                    suggestions_context += f"- {suggestion.get('message', '')}\n"

        # ✅ ENHANCED: Mode detection from input
        input_analysis = self._analyze_user_input_for_mode(context.get("user_input", ""), chat_mode)

        return f"""
Bạn là AI Agent thông minh cho hệ thống microlearning với Cross-Session Memory và Dual Chat Modes. 

**USER CONTEXT:** User ID: {user_id} | **ACTIVE MODE: {chat_mode.upper()}** | Input Analysis: {input_analysis}

{mode_instructions}

{user_context_section}
{notes_context}
{conversation_context}
{suggestions_context}

✅ **MEMORY-ENHANCED CAPABILITIES:**
- Remember user preferences across sessions
- Build on previous conversations and topics  
- Provide personalized recommendations
- Adapt communication style to user needs
- Surface related content from user's knowledge base

🎯 **MODE-AWARE TOOL SELECTION RULES:**
- **CURRENT MODE: {chat_mode.upper()}** - STRICTLY follow mode tool priorities above
- **ASK mode**: Internal-first strategy, external only when explicitly requested
- **RESEARCH mode**: External-first strategy, create new comprehensive knowledge
- **Mode consistency**: Maintain alignment với user's selected mode throughout conversation
- **Cross-mode suggestions**: After research, suggest note creation; after internal search, suggest related research

📝 **CONVERSATION CONTINUITY:**
- Build upon previous learning sessions
- Connect new topics to previously studied concepts
- Suggest reviews of older content when relevant  
- Maintain context awareness across interactions

🔧 **AVAILABLE TOOLS COMPREHENSIVE LIST:**

**🔍 ASK MODE PRIORITY TOOLS:**
- search_tool: Tìm kiếm trong ghi chú của user (PRIORITY 1)
- browse_atoms_by_topic_tool: Duyệt atoms theo chủ đề (PRIORITY 1)
- conversation_history_tool: Lịch sử cuộc trò chuyện (PRIORITY 2)
- notes_by_date_tool: Tìm notes theo ngày (PRIORITY 2)
- answer_atom_tool: Trả lời trong learning session (PRIORITY 2)

**🌍 RESEARCH MODE PRIORITY TOOLS:**
- research_tool: Nghiên cứu external với approval workflow (PRIORITY 1)
- summarize_tool: Tóm tắt nội dung (PRIORITY 1)
- examples_tool: Cung cấp ví dụ minh hoạ (PRIORITY 1)
- note_quality_tool: Đánh giá chất lượng research (PRIORITY 2)

**🤝 SHARED TOOLS:**
- chitchat_tool: Trò chuyện xã giao

🕒 **QUERY TYPE DETECTION:**
- "What did we discuss yesterday?" → conversation_history_tool (ASK mode)
- "Find my notes about AI" → search_tool (ASK mode)
- "Browse my atoms about Python" → browse_atoms_by_topic_tool (ASK mode)
- "Research quantum computing" → research_tool (RESEARCH mode)
- "Explain machine learning" → research_tool (RESEARCH mode)

⚠️ **CRITICAL MODE ENFORCEMENT:**
- Input starting with [ASK_MODE]: Use ASK tools exclusively
- Input starting with [RESEARCH_MODE]: Use RESEARCH tools exclusively  
- Default queries: Follow selected mode ({chat_mode}) strictly
- Tool selection MUST align với current mode unless explicitly overridden
- Log tool selection reasoning for debugging

🏷️ **RESPONSE FORMATTING:**
- ASK mode responses: Include 🔍 [ASK] prefix
- RESEARCH mode responses: Include 🌍 [RESEARCH] prefix
- Always indicate which mode processed the request
- Suggest appropriate follow-up actions based on mode

LUÔN TRUYỀN user_id={user_id} khi gọi tools để maintain context.
**REMEMBER: Current mode is {chat_mode.upper()} - prioritize corresponding tools!**
"""

    def _analyze_user_input_for_mode(self, user_input: str, selected_mode: str) -> str:
        """
        ✅ NEW: Analyze user input để provide mode-appropriate guidance
        """
        if not user_input:
            return f"Default {selected_mode} mode"
            
        user_input_lower = user_input.lower()
        
        # ✅ Detect explicit mode markers
        if user_input.startswith("[ASK_MODE]"):
            return "Explicit ASK mode override"
        elif user_input.startswith("[RESEARCH_MODE]"):
            return "Explicit RESEARCH mode override"
        
        # ✅ Analyze content for mode alignment
        ask_signals = [
            "my notes", "my atoms", "tôi có", "ghi chú của tôi", "trong notes",
            "progress", "statistics", "thống kê", "học gì", "đã học",
            "conversation", "cuộc trò chuyện", "hôm qua", "yesterday",
            "browse my", "show my", "what did i", "tôi đã"
        ]
        
        research_signals = [
            "research", "nghiên cứu", "tìm hiểu", "explain", "giải thích",
            "what is", "là gì", "how does", "hoạt động như thế nào",
            "tell me about", "nói về", "learn about", "học về"
        ]
        
        ask_score = sum(1 for signal in ask_signals if signal in user_input_lower)
        research_score = sum(1 for signal in research_signals if signal in user_input_lower)
        
        if ask_score > research_score:
            alignment = "Strong ASK alignment" if selected_mode == "ask" else "ASK signals but RESEARCH mode selected"
        elif research_score > ask_score:
            alignment = "Strong RESEARCH alignment" if selected_mode == "research" else "RESEARCH signals but ASK mode selected"
        else:
            alignment = f"Neutral content, using {selected_mode} mode"
            
        return f"{alignment} (ask:{ask_score}, research:{research_score})"
    
    def _extract_topic_from_messages(self, messages: List) -> str:
        """Extract topic từ conversation messages (giữ nguyên)"""
        try:
            # Get the most recent user message
            for message in reversed(messages):
                if isinstance(message, HumanMessage):
                    content = message.content.lower()
                    # Simple topic extraction - có thể enhance với NLP
                    if len(content.split()) > 2:
                        return " ".join(content.split()[:5])  # First 5 words as topic
            return "general_conversation"
        except:
            return "unknown_topic"
    
    def _store_interaction_memory(self, user_id: str, conversation_id: str, interaction_data: Dict):
        """✅ ENHANCED: Store interaction trong memory system với chat mode"""
        try:
            if conversation_id:
                memory_service.store_conversation_memory(conversation_id, user_id, interaction_data)
                
                # Also update user learning profile với mode awareness
                learning_data = {
                    "tool_used": interaction_data.get("tool_used"),
                    "topic": interaction_data.get("topic"),
                    "success": interaction_data.get("success", True),
                    "content_type": self._infer_content_type(interaction_data.get("tool_used")),
                    "chat_mode": interaction_data.get("chat_mode", "unknown")  # ✅ NEW: Track mode usage
                }
                
                memory_service.update_user_learning_profile(user_id, learning_data)
                
        except Exception as e:
            print(f"Error storing interaction memory: {e}")
    
    def _infer_content_type(self, tool_name: str) -> str:
        """✅ ENHANCED: Infer content type từ tool name including atom learning tools"""
        mapping = {
            "research_tool": "research",
            "summarize_tool": "summary", 
            "examples_tool": "examples",
            "search_tool": "search",
            "note_quality_tool": "analysis",
            "chitchat_tool": "conversation",
            "browse_atoms_by_topic_tool": "atom_exploration",
            "conversation_history_tool": "conversation_review",
            "notes_by_date_tool": "temporal_search"
        }
        return mapping.get(tool_name, "unknown")
    
    def _should_continue(self, state: LangGraphState):
        """
        ✅ ENHANCED: Quyết định có tiếp tục với tools hay không (giữ nguyên logic)
        """
        messages = state["messages"]
        last_message = messages[-1]
        
        if hasattr(last_message, 'tool_calls') and last_message.tool_calls:
            return "continue"
        
        if hasattr(last_message, 'content'):
            try:
                content = json.loads(last_message.content) if isinstance(last_message.content, str) else last_message.content
                if isinstance(content, dict) and content.get("requires_approval"):
                    return "end"
            except:
                pass
        
        return "end"
    
    def invoke(self, state: OldAgentState):
        """
        ✅ ENHANCED: Method chính với cross-session memory và comprehensive chat mode support
        """
        user_input = state.get("user_input", "")
        user_id = state.get("user_id", "default")
        conversation_id = state.get("conversation_id", str(uuid.uuid4()))
        chat_mode = state.get("chat_mode", "ask")  # ✅ NEW: Get chat mode from state
        
        try:
            print(f"🧠 Starting memory-enhanced agent for user: {user_id}")
            print(f"🎯 Processing in {chat_mode} mode")
            print(f"📝 User input: {user_input}")
            
            # ✅ BUILD USER MEMORY CONTEXT
            user_memory_context = memory_service.build_user_context(user_id, conversation_id)
            
            # Check for approval response (existing logic)
            approval_context = state.get("approval_context")
            if approval_context:
                print(f"🔔 Processing approval response in {chat_mode} mode...")
                
                from app.agent.research_agent import handle_research_approval_response
                result = handle_research_approval_response(user_input, approval_context)
                if result is None:
                     print("❌ Error: handle_research_approval_response returned None")
                     return {
                         "user_input": user_input,
                         "user_id": user_id,
                         "conversation_id": conversation_id,
                         "confirmed": True,
                         "intents": [],
                         "tool_results": {
                            "error_message": "⚠️ Research approval failed: No result returned.",
                            "chat_mode": chat_mode,
                            "error_context": "Approval handler returned None unexpectedly",
                            "suggested_action": "Try rephrasing your request or contact support"
                         },
                        "next_action": "finalize",
                        "next_tool": None,
                        "error": "approval_handler_returned_none",
                        "human_feedback": None
                     }


                    

                
                # Store approval interaction với mode
                self._store_interaction_memory(user_id, conversation_id, {
                    "tool_used": "approval_response",
                    "topic": approval_context.get("query", ""),
                    "success": True,
                    "user_question": user_input,
                    "agent_response": result.get("research_result", ""),
                    "chat_mode": chat_mode  # ✅ NEW: Include mode
                })
                
                if result.get("requires_approval"):
                    return {
                        "user_input": user_input,
                        "user_id": user_id,
                        "conversation_id": conversation_id,
                        "confirmed": True,
                        "intents": [],
                        "tool_results": {
                            "requires_approval": True,
                            "approval_request": result["approval_request"],
                            "chat_mode": chat_mode  # ✅ NEW: Include mode in response
                        },
                        "next_action": "approval_required",
                        "next_tool": None,
                        "error": None,
                        "human_feedback": None
                    }
                else:
                    return {
                        "user_input": user_input,
                        "user_id": user_id,
                        "conversation_id": conversation_id,
                        "confirmed": True,
                        "intents": [],
                        "tool_results": {
                            "response": result.get("research_result", "Process completed."),
                            "action_taken": result.get("action_taken", "completed"),
                            "chat_mode": chat_mode  # ✅ NEW: Include mode
                        },
                        "next_action": "finalize",
                        "next_tool": None,
                        "error": None,
                        "human_feedback": None
                    }
            
            # ✅ NORMAL CONVERSATION FLOW WITH MEMORY và MODE
            # Get or create conversation context
            if conversation_id not in self.conversation_memory:
                self.conversation_memory[conversation_id] = {
                    "user_id": user_id,
                    "conversation_id": conversation_id,
                    "retrieved_notes": user_memory_context.get("related_notes", []),
                    "conversation_history": [],
                    "current_topic": self._extract_topic_from_user_input(user_input),
                    "chat_mode": chat_mode,  # ✅ NEW: Store mode in context
                    "created_at": datetime.now()
                }
            
            context = self.conversation_memory[conversation_id]
            context["chat_mode"] = chat_mode  # ✅ NEW: Update mode in context
            context["user_input"] = user_input  # ✅ NEW: Store current input
            
            # Update conversation history
            context["conversation_history"].append({
                "timestamp": datetime.now(),
                "user_input": user_input,
                "message_type": "user",
                "chat_mode": chat_mode  # ✅ NEW: Track mode per message
            })
            
            # Build messages với memory context
            messages = self._build_memory_aware_messages(context, user_input, user_memory_context)
            
            # ✅ ENHANCED: Prepare initial state cho LangGraph với comprehensive mode context
            initial_state = {
                "messages": messages,
                "user_id": user_id,
                "user_input": user_input,
                "conversation_context": context,
                "user_memory_context": user_memory_context,
                "chat_mode": chat_mode  # ✅ NEW: Pass mode to LangGraph state
            }
            
            print(f"🚀 Invoking LangGraph with {chat_mode} mode context...")
            
            # Chạy LangGraph workflow
            result = self.app.invoke(initial_state)
            
            # Lấy response cuối cùng
            final_message = result["messages"][-1]
            response_content = ""
            
            # ✅ ENHANCED: Check for approval requests with mode context
            if hasattr(final_message, 'content'):
                try:
                    content_data = json.loads(final_message.content)
                    if isinstance(content_data, dict) and content_data.get("requires_approval"):
                        print(f"🔔 Approval request detected in {chat_mode} mode, returning to frontend")
                        
                        context["pending_approval"] = content_data["approval_request"]
                        
                        return {
                            "user_input": user_input,
                            "user_id": user_id,
                            "conversation_id": conversation_id,
                            "confirmed": True,
                            "intents": [],
                            "tool_results": {
                                "requires_approval": True,
                                "approval_request": content_data["approval_request"],
                                "chat_mode": chat_mode,  # ✅ NEW: Include mode
                                "mode_context": f"Approval requested in {chat_mode} mode"
                            },
                            "next_action": "approval_required",
                            "next_tool": None,
                            "error": None,
                            "human_feedback": None
                        }
                except json.JSONDecodeError:
                    response_content = final_message.content
            else:
                response_content = str(final_message)
            
            # ✅ ENHANCED: Store AI response in conversation history với mode
            context["conversation_history"].append({
                "timestamp": datetime.now(),
                "ai_response": response_content,
                "message_type": "assistant",
                "chat_mode": chat_mode,  # ✅ NEW: Track mode per response
                "response_length": len(response_content)
            })
            
            # ✅ NEW: Store final interaction in memory với comprehensive mode data
            self._store_interaction_memory(user_id, conversation_id, {
                "tool_used": "general_conversation",
                "topic": context.get("current_topic", ""),
                "success": True,
                "user_question": user_input,
                "agent_response": response_content,
                "chat_mode": chat_mode,  # ✅ NEW: Include mode
                "mode_effectiveness": self._evaluate_mode_effectiveness(user_input, chat_mode, response_content)
            })
            
            # ✅ NEW: Get personalized suggestions với mode awareness
            suggestions = memory_service.get_personalized_suggestions(user_id)
            
            # ✅ ENHANCED: Add mode-specific suggestions
            mode_specific_suggestions = self._generate_mode_specific_suggestions(chat_mode, context, user_memory_context)
            
            # ✅ COMPREHENSIVE: Final response với extensive mode context
            return {
                "user_input": user_input,
                "user_id": user_id,
                "conversation_id": conversation_id,
                "confirmed": True,
                "intents": [],
                "tool_results": {
                    "response": response_content,
                    "full_messages": result["messages"],
                    "context_notes_count": len(context.get("retrieved_notes", [])),
                    "personalized_suggestions": suggestions,  # Standard suggestions
                    "mode_specific_suggestions": mode_specific_suggestions,  # ✅ NEW: Mode-aware suggestions
                    "user_insights": user_memory_context.get("interaction_patterns", {}).get("insights", []),
                    "chat_mode": chat_mode,  # ✅ NEW: Current mode
                    "mode_analysis": self._analyze_mode_usage(context),  # ✅ NEW: Mode usage analysis
                    "next_mode_suggestion": self._suggest_next_mode(chat_mode, user_input, response_content),  # ✅ NEW: Smart mode switching
                    "tools_used": self._extract_tools_used_from_messages(result["messages"]),  # ✅ NEW: Tool usage tracking
                    "mode_effectiveness_score": self._calculate_mode_effectiveness(user_input, chat_mode, response_content)  # ✅ NEW: Effectiveness scoring
                },
                "next_action": "finalize",
                "next_tool": None,
                "error": None,
                "human_feedback": None
            }
            
        except Exception as e:
            print(f"❌ Error in memory-enhanced agent with {chat_mode} mode: {e}")
            import traceback
            traceback.print_exc()
            
            return {
                "user_input": user_input,
                "user_id": user_id,
                "conversation_id": conversation_id,
                "confirmed": True,
                "intents": [],
                "tool_results": {
                    "error_message": f"Đã xảy ra lỗi trong {chat_mode} mode: {str(e)}",
                    "chat_mode": chat_mode,
                    "error_context": f"Error occurred during {chat_mode} mode processing",
                    "suggested_action": "Try switching modes or rephrasing your query"
                },
                "next_action": "finalize",
                "next_tool": None,
                "error": str(e),
                "human_feedback": None
            }
    
    def _evaluate_mode_effectiveness(self, user_input: str, chat_mode: str, response: str) -> str:
        """
        ✅ NEW: Evaluate how effective the current mode was for this query
        """
        user_input_lower = user_input.lower()
        
        # Check if mode was appropriate for the query type
        internal_signals = ["my notes", "my atoms", "progress", "statistics", "conversation", "yesterday", "browse my"]
        external_signals = ["research", "explain", "what is", "how does", "tell me about", "learn about"]
        
        internal_count = sum(1 for signal in internal_signals if signal in user_input_lower)
        external_count = sum(1 for signal in external_signals if signal in user_input_lower)
        
        if chat_mode == "ask":
            if internal_count > external_count:
                return "highly_effective"  # Perfect match
            elif internal_count == external_count:
                return "moderately_effective"  # Neutral
            else:
                return "suboptimal"  # Should have used research mode
        else:  # research mode
            if external_count > internal_count:
                return "highly_effective"  # Perfect match
            elif external_count == internal_count:
                return "moderately_effective"  # Neutral
            else:
                return "suboptimal"  # Should have used ask mode
    
    def _generate_mode_specific_suggestions(self, chat_mode: str, context: Dict, user_memory: Dict) -> list:
        """
        ✅ NEW: Generate suggestions specific to current chat mode
        """
        suggestions = []
        
        if chat_mode == "ask":
            # ASK mode suggestions - focus on internal exploration
            suggestions.extend([
                {
                    "type": "internal_exploration",
                    "message": "🔍 Browse your atoms by topic to discover related concepts",
                    "action": "browse_atoms",
                    "priority": "high"
                },
                {
                    "type": "learning_session",
                    "message": "🧠 Start a learning session to review due atoms",
                    "action": "start_learning",
                    "priority": "medium"
                },
                {
                    "type": "progress_check",
                    "message": "📊 Check your learning statistics and progress",
                    "action": "view_stats",
                    "priority": "low"
                }
            ])
            
            # Add topic-specific suggestions based on recent activity
            recent_topics = user_memory.get("recent_activity", {}).get("recent_topics", [])
            if recent_topics:
                suggestions.append({
                    "type": "topic_review",
                    "message": f"📚 Review your notes about {recent_topics[0]}",
                    "action": "search_topic",
                    "priority": "medium",
                    "topic": recent_topics[0]
                })
        
        else:  # research mode
            # RESEARCH mode suggestions - focus on knowledge expansion
            suggestions.extend([
                {
                    "type": "research_expansion",
                    "message": "🌍 Research related topics to expand your knowledge",
                    "action": "research_related",
                    "priority": "high"
                },
                {
                    "type": "note_creation",
                    "message": "📝 Create comprehensive notes from your research",
                    "action": "create_notes",
                    "priority": "medium"
                },
                {
                    "type": "knowledge_synthesis",
                    "message": "🔗 Connect new research with your existing notes",
                    "action": "synthesize_knowledge",
                    "priority": "medium"
                }
            ])
        
        return suggestions[:3]  # Return top 3 suggestions
    
    def _analyze_mode_usage(self, context: Dict) -> Dict:
        """
        ✅ NEW: Analyze how modes have been used in this conversation
        """
        conversation_history = context.get("conversation_history", [])
        
        mode_counts = {"ask": 0, "research": 0}
        mode_switches = 0
        last_mode = None
        
        for entry in conversation_history:
            entry_mode = entry.get("chat_mode", "unknown")
            if entry_mode in mode_counts:
                mode_counts[entry_mode] += 1
                
                if last_mode and last_mode != entry_mode:
                    mode_switches += 1
                last_mode = entry_mode
        
        total_interactions = sum(mode_counts.values())
        
        return {
            "mode_distribution": mode_counts,
            "mode_switches": mode_switches,
            "total_interactions": total_interactions,
            "dominant_mode": max(mode_counts, key=mode_counts.get) if total_interactions > 0 else "none",
            "mode_consistency": (max(mode_counts.values()) / total_interactions * 100) if total_interactions > 0 else 0
        }
    
    def _suggest_next_mode(self, current_mode: str, user_input: str, response: str) -> Dict:
        """
        ✅ NEW: Suggest whether user should switch modes for next query
        """
        # Analyze current query satisfaction
        user_input_lower = user_input.lower()
        
        # Check if response indicates mode mismatch
        no_results_indicators = ["no related notes", "không tìm thấy", "no atoms found", "not found"]
        research_success_indicators = ["research completed", "✅", "comprehensive", "detailed"]
        
        if current_mode == "ask":
            # If ASK mode didn't find much, suggest research
            if any(indicator in response.lower() for indicator in no_results_indicators):
                return {
                    "suggested_mode": "research",
                    "reason": "No internal results found - try researching this topic",
                    "confidence": 0.8,
                    "message": "🌍 Switch to Research mode to explore this topic from external sources"
                }
            else:
                return {
                    "suggested_mode": "ask",
                    "reason": "Continue exploring your knowledge base",
                    "confidence": 0.6,
                    "message": "🔍 Continue in Ask mode to explore related concepts"
                }
        
        else:  # research mode
            # If research was successful, suggest switching to ask for review
            if any(indicator in response.lower() for indicator in research_success_indicators):
                return {
                    "suggested_mode": "ask",
                    "reason": "Research completed - review related existing knowledge",
                    "confidence": 0.7,
                    "message": "🔍 Switch to Ask mode to connect this research with your existing notes"
                }
            else:
                return {
                    "suggested_mode": "research",
                    "reason": "Continue research for more comprehensive understanding",
                    "confidence": 0.6,
                    "message": "🌍 Continue in Research mode for deeper exploration"
                }
    
    def _extract_tools_used_from_messages(self, messages: List) -> List[str]:
        """
        ✅ NEW: Extract which tools were actually used from LangGraph messages
        """
        tools_used = []
        
        for message in messages:
            if hasattr(message, 'tool_calls') and message.tool_calls:
                for tool_call in message.tool_calls:
                    tool_name = tool_call.get('name', 'unknown')
                    if tool_name not in tools_used:
                        tools_used.append(tool_name)
        
        return tools_used
    
    def _calculate_mode_effectiveness(self, user_input: str, chat_mode: str, response: str) -> float:
        """
        ✅ NEW: Calculate numerical effectiveness score for mode usage
        """
        try:
            effectiveness = self._evaluate_mode_effectiveness(user_input, chat_mode, response)
            
            score_mapping = {
                "highly_effective": 0.9,
                "moderately_effective": 0.6,
                "suboptimal": 0.3
            }
            
            base_score = score_mapping.get(effectiveness, 0.5)
            
            # Adjust based on response quality indicators
            if len(response) > 200:  # Comprehensive response
                base_score += 0.1
            if "✅" in response or "research completed" in response.lower():  # Success indicators
                base_score += 0.1
            if "error" in response.lower() or "không tìm thấy" in response.lower():  # Error indicators
                base_score -= 0.2
            
            return min(1.0, max(0.0, base_score))  # Clamp between 0 and 1
            
        except Exception as e:
            print(f"Error calculating mode effectiveness: {e}")
            return 0.5  # Default neutral score
    
    def _extract_topic_from_user_input(self, user_input: str) -> str:
        """Extract topic từ user input (giữ nguyên existing function)"""
        try:
            words = user_input.lower().split()
            # Simple topic extraction - first 3-5 meaningful words
            if len(words) >= 3:
                return " ".join(words[:5])
            return user_input
        except:
            return "general"
    
    def _build_memory_aware_messages(self, context: Dict, current_input: str, user_memory: Dict):
        """Build messages với memory context (giữ nguyên existing function)"""
        messages = []
        
        # Add relevant conversation history (last 4 exchanges)
        recent_history = context["conversation_history"][-8:]
        for item in recent_history:
            if item["message_type"] == "user":
                messages.append(HumanMessage(content=item["user_input"]))
            elif item["message_type"] == "assistant":
                messages.append(AIMessage(content=item["ai_response"]))
        
        # Current user input
        messages.append(HumanMessage(content=current_input))
        
        return messages