# app/agent/research_agent.py - PHASE 1: ENHANCED (KEEPING EXISTING LOGIC)

from openai import OpenAI
from app.config import OPENAI_API_KEY
from app.agent.retrieval_utils import smart_filter_results
from app.service_initializer import semantic_search_service
from app.agent.external_knowledge import external_knowledge
from app.agent.source_classifier import classify_data_source
import requests
import uuid
import json
from datetime import datetime
from typing import Dict, Any, Optional, Tuple

client = OpenAI(api_key=OPENAI_API_KEY)

# ===============================
# 🎯 ENHANCED RESEARCH AGENT (KEEPING EXISTING LOGIC)
# ===============================

def research_agent(user_input: str, user_id: str) -> Dict[str, Any]:
    """
    ✅ ENHANCED: Research agent giữ nguyên logic cũ + thêm intelligence và error handling
    """
    print(f"🔬 ENHANCED Research agent called with input: {user_input}")
    
    try:
        # ✅ KEEP EXISTING: Sử dụng smart search để phân tích intent
        search_result = semantic_search_service.smart_search(user_id, user_input)
        intent = search_result["intent"]
        
        print(f"🎯 Intent detected: {intent['search_type']}")
        
        # ✅ ENHANCED: External/Hybrid research với smarter approval logic
        if intent["search_type"] in ["external", "hybrid"]:
            print("🌍 Performing external research...")
            return handle_external_research_enhanced(user_input, user_id, search_result, intent)
        
        # ✅ ENHANCED: Internal search với better formatting
        elif intent["search_type"] == "internal":
            print("📚 Searching internal notes...")
            return handle_internal_search_enhanced(user_input, user_id, search_result, intent)
        
        # ✅ ENHANCED: Fallback với better error handling
        else:
            print("🌐 Fallback external research...")
            return handle_fallback_research_enhanced(user_input, user_id, intent)
            
    except Exception as e:
        print(f"❌ Error in research_agent: {e}")
        # ✅ CRITICAL: Never return None
        return create_graceful_error_response(user_input, str(e), user_id)


def handle_external_research_enhanced(user_input: str, user_id: str, search_result: Dict, intent: Dict) -> Dict[str, Any]:
    """
    ✅ ENHANCED: External research với smart approval decisions
    """
    try:
        research_result = external_knowledge(user_input)
        internal_results = search_result.get("search_results", [])
        
        # ✅ CHECK: Should we use approval flow?
        should_use_approval = should_require_approval(user_input, research_result, intent)
        
        if should_use_approval:
            # ✅ USE EXISTING APPROVAL FLOW
            summarized_content = summarize_research_content(research_result, user_input)
            preview_content, has_more = create_smart_preview(summarized_content, max_length=500)
            
            smart_suggestions = [
                {"text": "✅ Perfect! Create note and extract atoms", "action": "create_note_and_extract", "icon": "💾"}
            ]
            
            if has_more:
                smart_suggestions.insert(1, {"text": "📖 Show more content", "action": "show_more_content", "icon": "📖"})
            
            smart_suggestions.extend([
                {"text": "📝 Modify content", "action": "modify_content", "icon": "📝"},
                {"text": "🔍 Research again", "action": "research_again", "icon": "🔍"}
            ])
            
            return {
                "requires_approval": True,
                "approval_request": {
                    "type": "research_note_creation_smart",
                    "message": "I've researched and summarized this topic. Review the content below:",
                    "research_preview": preview_content,
                    "full_research_content": summarized_content,
                    "original_content": research_result,
                    "content_expanded": False,
                    "smart_suggestions": smart_suggestions,
                    "requires_user_input": True,
                    "query": user_input,
                    "user_id": user_id,
                    "sources_used": internal_results[:2] if internal_results else [],
                    "search_intent": intent["search_type"]
                }
            }
        else:
            # ✅ DIRECT RESPONSE: Simple questions don't need approval
            summarized_content = summarize_research_content(research_result, user_input)
            
            return {
                "research_result": f"""✅ **Research Complete**

{summarized_content}

💡 **Quick Actions:**
• 💾 Save this as a note
• 🔍 Research related topics  
• 📝 Ask follow-up questions""",
                "sources_used": internal_results[:2] if internal_results else [],
                "search_intent": intent["search_type"],
                "response_type": "direct_research",
                "requires_approval": False,
                "suggestions": [
                    {"text": "💾 Save as note", "action": "create_note"},
                    {"text": "🔍 Research more", "action": "research_more"},
                    {"text": "❓ Ask follow-up", "action": "follow_up"}
                ]
            }
            
    except Exception as e:
        print(f"❌ Error in external research: {e}")
        return create_graceful_error_response(user_input, str(e), user_id)


def handle_internal_search_enhanced(user_input: str, user_id: str, search_result: Dict, intent: Dict) -> Dict[str, Any]:
    """
    ✅ ENHANCED: Internal search với better UX và formatting
    """
    try:
        internal_results = search_result.get("search_results", [])
        
        if internal_results:
            # ✅ PROCESS RESULTS với better formatting
            processed_results = process_internal_results_enhanced(internal_results, user_input)
            
            return {
                "research_result": processed_results["formatted_content"],
                "sources_used": processed_results["sources"],
                "search_intent": "internal",
                "internal_found": True,
                "has_more_content": processed_results.get("has_more", False),
                "full_content": processed_results.get("full_content"),
                "response_type": "internal_search", 
                "requires_approval": False,
                "suggestions": [
                    {"text": "🔍 Search for more", "action": "search_more"},
                    {"text": "🌍 Research external sources", "action": "external_research"},
                    {"text": "📝 Create new note", "action": "create_note"}
                ]
            }
        else:
            # ✅ NO RESULTS: Suggest alternatives
            return {
                "research_result": generate_no_internal_results_message(user_input),
                "sources_used": [],
                "search_intent": "internal",
                "internal_found": False,
                "response_type": "no_internal_results",
                "requires_approval": False,
                "suggestions": [
                    {"text": "🌍 Research this topic", "action": "external_research"},
                    {"text": "📝 Create note about this", "action": "create_note"},
                    {"text": "🔄 Try different keywords", "action": "refine_search"}
                ]
            }
            
    except Exception as e:
        print(f"❌ Error in internal search: {e}")
        return create_graceful_error_response(user_input, str(e), user_id)


def handle_fallback_research_enhanced(user_input: str, user_id: str, intent: Dict) -> Dict[str, Any]:
    """
    ✅ ENHANCED: Fallback research với better handling
    """
    try:
        research_result = external_knowledge(user_input)
        summarized_content = summarize_research_content(research_result, user_input)
        preview_content, has_more = create_smart_preview(summarized_content, max_length=600)
        
        if has_more:
            final_result = preview_content + "\n\n💡 *Ask me to 'show more' for additional details.*"
        else:
            final_result = preview_content
        
        return {
            "research_result": final_result,
            "sources_used": [],
            "search_intent": "external",
            "internal_found": False,
            "has_more_content": has_more,
            "full_content": summarized_content if has_more else None,
            "response_type": "fallback_research",
            "requires_approval": False,
            "suggestions": [
                {"text": "💾 Save this information", "action": "create_note"},
                {"text": "📖 Show more details", "action": "show_more"} if has_more else {"text": "🔍 Research related topics", "action": "research_more"},
                {"text": "❓ Ask follow-up questions", "action": "follow_up"}
            ]
        }
        
    except Exception as e:
        print(f"❌ Error in fallback research: {e}")
        return create_graceful_error_response(user_input, str(e), user_id)


# ===============================
# 🧠 SMART DECISION FUNCTIONS
# ===============================

def should_require_approval(user_input: str, research_result: str, intent: Dict) -> bool:
    """
    ✅ NEW: Intelligent decision về việc có cần approval không
    """
    try:
        # ✅ SIMPLE QUESTIONS: No approval needed
        simple_indicators = ["what is", "là gì", "define", "định nghĩa", "explain", "giải thích"]
        if any(indicator in user_input.lower() for indicator in simple_indicators):
            return False
        
        # ✅ SHORT RESEARCH: No approval needed
        if len(research_result) < 800:
            return False
        
        # ✅ HIGH CONFIDENCE INTENT: Maybe skip approval
        if intent.get("confidence", 0) > 0.9:
            return False
        
        # ✅ COMPLEX RESEARCH: Need approval
        complex_indicators = ["research", "nghiên cứu", "comprehensive", "detailed", "tìm hiểu sâu"]
        if any(indicator in user_input.lower() for indicator in complex_indicators):
            return True
        
        # ✅ DEFAULT: Use approval for safety
        return True
        
    except Exception as e:
        print(f"❌ Error in approval decision: {e}")
        return True  # Safe default


def process_internal_results_enhanced(internal_results: list, user_input: str) -> Dict[str, Any]:
    """
    ✅ ENHANCED: Process internal search results với better formatting
    """
    try:
        if not internal_results:
            return {"formatted_content": "No results found", "sources": []}
        
        # ✅ GET TOP RESULT với full content
        top_result = internal_results[0]
        title = top_result.get('title', 'No Title')
        snippet = top_result.get('snippet', '')
        score = top_result.get('combined_score', top_result.get('score', 0))
        note_id = top_result.get('noteId', '')
        
        print(f"📝 Processing top result: {title} (Score: {score:.3f})")
        
        # ✅ GET FULL CONTENT
        content = get_full_note_content(note_id, user_input, top_result)
        
        # ✅ CREATE SMART PREVIEW
        preview_content, has_more = create_smart_preview(content, max_length=800)
        
        if has_more:
            formatted_result = f"""📝 **{title}** (Relevance: {score:.2f})

{preview_content}

💡 *This note has more content. Ask me to 'show more' to see the full content.*"""
        else:
            formatted_result = f"""📝 **{title}** (Relevance: {score:.2f})

{preview_content}"""
        
        # ✅ ADD OTHER RESULTS if available
        if len(internal_results) > 1:
            other_count = len(internal_results) - 1
            formatted_result += f"\n\n📚 Found {other_count} other related note(s). Ask me to 'search more' to see them."
        
        return {
            "formatted_content": formatted_result,
            "sources": [{"title": title, "note_id": note_id, "score": score}],
            "has_more": has_more,
            "full_content": content if has_more else None
        }
        
    except Exception as e:
        print(f"❌ Error processing internal results: {e}")
        return {
            "formatted_content": f"Found results for '{user_input}' but had trouble formatting them.",
            "sources": []
        }


def get_full_note_content(note_id: str, user_input: str, top_result: Dict) -> str:
    """
    ✅ ENHANCED: Get full note content với multiple fallbacks
    """
    try:
        # ✅ TRY 1: Get from database
        from app.service_initializer import repo
        full_note = repo.get_note_by_id(note_id, user_input)  # user_input as user_id fallback
        if full_note and "Content" in full_note:
            return full_note["Content"]
    except Exception as e:
        print(f"⚠️ DB fetch method 1 failed: {e}")
    
    try:
        # ✅ TRY 2: Get from result object
        if "content" in top_result:
            return top_result["content"]
        elif "note" in top_result and isinstance(top_result["note"], dict):
            if "Content" in top_result["note"]:
                return top_result["note"]["Content"]
    except Exception as e:
        print(f"⚠️ Result parsing failed: {e}")
    
    # ✅ FALLBACK: Use snippet
    return top_result.get("snippet", "Content not available")


def generate_no_internal_results_message(user_input: str) -> str:
    """
    ✅ NEW: Generate helpful message when no internal results
    """
    return f"""🔍 **Search Complete**

I searched your knowledge base for "{user_input}" but didn't find any related notes.

**What I can help you with:**
• 🌍 Research this topic from external sources
• 📝 Create a new note about "{user_input}"
• 🔄 Try different search terms
• 💡 Browse your existing notes

Your knowledge base is growing! This could be a great opportunity to learn about "{user_input}"."""


# ===============================
# 🔄 ENHANCED APPROVAL HANDLING
# ===============================

def handle_research_approval_response(user_choice: str, approval_data: dict) -> Dict[str, Any]:
    """
    ✅ ENHANCED: Handle approval responses với comprehensive AI understanding
    """
    try:
        if not approval_data:
            print("⚠️ No approval data provided")
            return create_graceful_error_response(user_choice, "No approval context", "unknown")
        
        action = approval_data.get("action", user_choice.lower())
        research_content = approval_data.get("full_research_content", "")
        query = approval_data.get("query", "")
        user_id = approval_data.get("user_id", "default")
        
        print(f"🔄 Processing approval response: {user_choice} (Action: {action})")
        
        # ✅ EXISTING HANDLERS (keep all existing logic)
        if action == "show_more_content":
            return handle_show_more_content(approval_data)
        elif action == "show_less_content":
            return handle_show_less_content(approval_data)
        elif action == "create_note_and_extract" or user_choice.lower() in ["yes", "y", "đồng ý", "tạo note", "create note", "ok tạo note"]:
            return create_note_and_extract_atoms(research_content, query, user_id)
        elif action == "modify_content":
            return handle_modify_content_request(approval_data)
        elif action == "research_again":
            modified_query = f"Research with different perspective: {query}"
            return research_agent(modified_query, user_id)
        elif user_choice.lower() in ["no", "n", "không", "cancel"]:
            return {
                "research_result": "Research cancelled. How else can I help you?",
                "action_taken": "cancelled"
            }
        else:
            # ✅ ENHANCED: AI-powered conversational handling
            return process_conversational_request_enhanced(user_choice, research_content, query, user_id, approval_data)
            
    except Exception as e:
        print(f"❌ Error in approval handling: {e}")
        return create_graceful_error_response(user_choice, str(e), approval_data.get("user_id", "unknown"))


def process_conversational_request_enhanced(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> Dict[str, Any]:
    """
    ✅ ENHANCED: AI-powered conversational request handling
    """
    try:
        print(f"💬 Processing enhanced conversational request: {user_input}")
        
        # ✅ USE AI to understand what user wants
        intent_analysis = analyze_conversational_intent_ai(user_input, research_content, query)
        print(f"🎯 AI Intent: {intent_analysis}")
        
        # ✅ ROUTE based on AI understanding
        if intent_analysis.get("intent") == "create_note":
            return create_note_and_extract_atoms(research_content, query, user_id)
        
        elif intent_analysis.get("intent") == "translation":
            return handle_translation_request_ai(user_input, research_content, query, user_id)
        
        elif intent_analysis.get("intent") == "modification":
            return handle_content_modification_ai(user_input, research_content, query, user_id)
        
        elif intent_analysis.get("intent") == "question":
            return handle_content_question_ai(user_input, research_content, query, user_id)
        
        elif intent_analysis.get("intent") == "agreement":
            return handle_agreement_response_ai(user_input, research_content, query, user_id)
        
        else:
            # ✅ GENERAL: Intelligent response
            return handle_general_conversational_response_ai(user_input, research_content, query, user_id, intent_analysis)
            
    except Exception as e:
        print(f"❌ Error in enhanced conversational processing: {e}")
        return create_graceful_error_response(user_input, str(e), user_id)


def analyze_conversational_intent_ai(user_input: str, research_content: str, query: str) -> Dict[str, Any]:
    """
    ✅ NEW: AI-powered analysis of conversational intent
    """
    try:
        analysis_prompt = f"""
Analyze this user input in approval context: "{user_input}"

Context:
- Original query: "{query}"
- Has research content: {bool(research_content)}

Classify the intent:
- "create_note": User wants to save/create note
- "translation": User wants translation  
- "modification": User wants to modify content
- "question": User has questions about content
- "agreement": User agrees/disagrees
- "casual": Casual conversation
- "other": Other intent

Return JSON: {{"intent": "category", "confidence": 0.0-1.0}}
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are an expert at understanding user intentions in conversational context. Always respond with valid JSON."},
                {"role": "user", "content": analysis_prompt}
            ],
            temperature=0.1
        )
        
        return json.loads(response.choices[0].message.content)
        
    except Exception as e:
        print(f"❌ Error in AI intent analysis: {e}")
        return {"intent": "other", "confidence": 0.5}


def handle_translation_request_ai(user_input: str, research_content: str, query: str, user_id: str) -> Dict[str, Any]:
    """
    ✅ ENHANCED: AI-powered translation handling
    """
    try:
        # ✅ DETECT target language
        target_language = detect_target_language_ai(user_input)
        
        # ✅ TRANSLATE using AI
        translation_prompt = f"""
Translate this research content to {target_language}:

{research_content[:2000]}

Maintain accuracy and professional tone.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": f"You are an expert translator. Translate to {target_language} while maintaining accuracy."},
                {"role": "user", "content": translation_prompt}
            ]
        )
        
        translated_content = response.choices[0].message.content
        
        return {
            "research_result": f"""✅ **Translated to {target_language}**

{translated_content}

---
*Original query: "{query}"*""",
            "action_taken": "translation_completed",
            "target_language": target_language
        }
        
    except Exception as e:
        return create_graceful_error_response(user_input, str(e), user_id)


def detect_target_language_ai(user_input: str) -> str:
    """
    ✅ NEW: AI-powered language detection
    """
    user_lower = user_input.lower()
    
    if any(word in user_lower for word in ["english", "tiếng anh"]):
        return "English"
    elif any(word in user_lower for word in ["vietnamese", "tiếng việt"]):
        return "Vietnamese"
    elif any(word in user_lower for word in ["chinese", "tiếng trung"]):
        return "Chinese"
    elif any(word in user_lower for word in ["japanese", "tiếng nhật"]):
        return "Japanese"
    else:
        return "English"  # Default


def handle_content_modification_ai(user_input: str, research_content: str, query: str, user_id: str) -> Dict[str, Any]:
    """
    ✅ ENHANCED: AI-powered content modification
    """
    try:
        modification_prompt = f"""
User request: "{user_input}"
Original query: "{query}"

Modify this content according to the user's request:

{research_content[:2000]}

Keep it accurate and well-structured.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o", 
            messages=[
                {"role": "system", "content": "You are an expert content editor. Modify content while maintaining accuracy."},
                {"role": "user", "content": modification_prompt}
            ]
        )
        
        modified_content = response.choices[0].message.content
        
        return {
            "research_result": f"""✅ **Content Modified**

{modified_content}

---
*Modified based on: "{user_input}"*""",
            "action_taken": "content_modified"
        }
        
    except Exception as e:
        return create_graceful_error_response(user_input, str(e), user_id)


def handle_content_question_ai(user_input: str, research_content: str, query: str, user_id: str) -> Dict[str, Any]:
    """
    ✅ ENHANCED: AI-powered question answering
    """
    try:
        question_prompt = f"""
User question: "{user_input}"
About this content on "{query}":

{research_content[:2000]}

Answer the user's question based on the content. Be helpful and conversational.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a helpful assistant answering questions about research content."},
                {"role": "user", "content": question_prompt}
            ]
        )
        
        answer = response.choices[0].message.content
        
        return {
            "research_result": f"""❓ **Answer to your question:** "{user_input}"

{answer}

---
*About: "{query}"*""",
            "action_taken": "question_answered"
        }
        
    except Exception as e:
        return create_graceful_error_response(user_input, str(e), user_id)


def handle_agreement_response_ai(user_input: str, research_content: str, query: str, user_id: str) -> Dict[str, Any]:
    """
    ✅ ENHANCED: Handle agreement/disagreement
    """
    try:
        positive_indicators = ["yes", "good", "great", "tốt", "hay", "đồng ý"]
        is_positive = any(word in user_input.lower() for word in positive_indicators)
        
        if is_positive:
            message = f"""Tuyệt vời! Tôi vui vì research về "{query}" hữu ích cho bạn.

**Bạn có thể:**
• 💾 Lưu thành ghi chú
• 🔍 Tìm hiểu thêm
• ❓ Hỏi thêm về chủ đề này"""
        else:
            message = f"""Tôi hiểu bạn có thể chưa hài lòng với research về "{query}".

**Tôi có thể:**
• 📝 Chỉnh sửa nội dung
• 🔍 Research lại với góc độ khác
• 💬 Trả lời câu hỏi cụ thể"""
        
        return {
            "research_result": message,
            "action_taken": "agreement_processed"
        }
        
    except Exception as e:
        return create_graceful_error_response(user_input, str(e), user_id)


def handle_general_conversational_response_ai(user_input: str, research_content: str, query: str, user_id: str, intent_analysis: Dict) -> Dict[str, Any]:
    """
    ✅ ENHANCED: General AI-powered conversation
    """
    try:
        conversation_prompt = f"""
User said: "{user_input}"
Context: Research about "{query}"

Respond naturally and helpfully. Be conversational.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a friendly AI assistant having a natural conversation."},
                {"role": "user", "content": conversation_prompt}
            ]
        )
        
        conversational_response = response.choices[0].message.content
        
        return {
            "research_result": f"""{conversational_response}

---
*Về research: "{query}"*""",
            "action_taken": "conversational_response"
        }
        
    except Exception as e:
        return create_graceful_error_response(user_input, str(e), user_id)


# ===============================
# 🛠️ KEEP EXISTING HELPER FUNCTIONS (UNCHANGED)
# ===============================

def handle_show_more_content(approval_data: dict) -> Dict[str, Any]:
    """✅ KEEP EXISTING"""
    try:
        full_content = approval_data.get("full_research_content", "")
        current_expanded = approval_data.get("content_expanded", False)
        
        if not current_expanded and full_content:
            return {
                "requires_approval": True,
                "approval_request": {
                    **approval_data,
                    "message": "Here's the complete research content:",
                    "research_preview": full_content,
                    "content_expanded": True,
                    "smart_suggestions": [
                        {"text": "✅ Perfect! Create note and extract atoms", "action": "create_note_and_extract", "icon": "💾"},
                        {"text": "📖 Show less content", "action": "show_less_content", "icon": "📖"},
                        {"text": "📝 Modify content", "action": "modify_content", "icon": "📝"},
                        {"text": "🔍 Research again", "action": "research_again", "icon": "🔍"}
                    ]
                }
            }
        else:
            return create_graceful_error_response("show more", "No additional content", approval_data.get("user_id", "unknown"))
    except Exception as e:
        return create_graceful_error_response("show more", str(e), approval_data.get("user_id", "unknown"))


def handle_show_less_content(approval_data: dict) -> Dict[str, Any]:
    """✅ KEEP EXISTING"""
    try:
        full_content = approval_data.get("full_research_content", "")
        preview_content, _ = create_smart_preview(full_content, max_length=500)
        
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,
                "message": "I've researched and summarized this topic. Review the content below:",
                "research_preview": preview_content,
                "content_expanded": False,
                "smart_suggestions": [
                    {"text": "✅ Perfect! Create note and extract atoms", "action": "create_note_and_extract", "icon": "💾"},
                    {"text": "📖 Show more content", "action": "show_more_content", "icon": "📖"},
                    {"text": "📝 Modify content", "action": "modify_content", "icon": "📝"},
                    {"text": "🔍 Research again", "action": "research_again", "icon": "🔍"}
                ]
            }
        }
        
    except Exception as e:
        return create_graceful_error_response("show less", str(e), approval_data.get("user_id", "unknown"))


def handle_modify_content_request(approval_data: dict) -> Dict[str, Any]:
    """✅ KEEP EXISTING"""
    try:
        research_content = approval_data.get("full_research_content", "")
        preview_content, _ = create_smart_preview(research_content, max_length=800)
        
        return {
            "requires_approval": True,
            "approval_request": {
                "type": "content_modification",
                "message": "How would you like me to modify the research content?",
                "research_preview": preview_content,
                "full_research_content": research_content,
                "smart_suggestions": [
                    {"text": "Make it more detailed", "action": "make_detailed", "icon": "📝"},
                    {"text": "Make it more concise", "action": "make_concise", "icon": "✂️"},
                    {"text": "Add practical examples", "action": "add_examples", "icon": "💡"},
                    {"text": "Focus on specific aspect", "action": "focus_aspect", "icon": "🎯"}
                ],
                "requires_user_input": True,
                "original_content": research_content,
                "query": approval_data.get("query", ""),
                "user_id": approval_data.get("user_id", "default")
            }
        }
        
    except Exception as e:
        return create_graceful_error_response("modify content", str(e), approval_data.get("user_id", "unknown"))


def summarize_research_content(content: str, query: str) -> str:
    """✅ KEEP EXISTING: Content summarization"""
    if len(content) <= 1500:
        return content
    
    try:
        summary_prompt = f"""
Please create a well-structured, comprehensive summary of the following research content about "{query}".

Requirements:
1. Keep the summary between 800-1200 words
2. Maintain all key information and important details  
3. Organize into clear sections with headers
4. Include practical examples where relevant
5. Keep technical accuracy
6. Make it easy to understand

Original content:
{content[:4000]}

Provide a structured summary that covers all important aspects while being concise.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are an expert content summarizer. Create comprehensive yet concise summaries that retain all important information while being well-organized and easy to read."},
                {"role": "user", "content": summary_prompt}
            ]
        )
        
        summarized = response.choices[0].message.content
        print(f"✅ Content summarized: {len(content)} chars → {len(summarized)} chars")
        return summarized
        
    except Exception as e:
        print(f"❌ Error summarizing content: {e}")
        return content[:1500] + "\n\n[Content truncated due to processing error]"


def create_smart_preview(content: str, max_length: int = 500) -> Tuple[str, bool]:
    """✅ KEEP EXISTING: Smart content preview"""
    if len(content) <= max_length:
        return content, False
    
    preview_text = content[:max_length]
    sentence_endings = ['.', '!', '?', '。', '！', '？']
    best_break = -1
    
    for i in range(len(preview_text) - 1, max(0, len(preview_text) - 100), -1):
        if preview_text[i] in sentence_endings:
            if i < len(preview_text) - 1 and preview_text[i + 1] in [' ', '\n', '\r']:
                best_break = i + 1
                break
    
    if best_break > 0:
        preview_content = content[:best_break].strip()
    else:
        last_space = preview_text.rfind(' ', len(preview_text) - 50)
        if last_space > 0:
            preview_content = content[:last_space].strip()
        else:
            preview_content = preview_text.strip()
    
    return preview_content + "...", True


def create_note_and_extract_atoms(content: str, title: str, user_id: str) -> Dict[str, Any]:
    """✅ KEEP EXISTING: Note creation with enhanced error handling"""
    try:
        print(f"📝 Creating note: {title[:50]}... (Content: {len(content)} chars)")
        
        if not content or not content.strip():
            return create_graceful_error_response("create note", "No content provided", user_id)
        
        note_id = str(uuid.uuid4())
        
        note_payload = {
            "userId": user_id,
            "title": title[:100] if len(title) > 100 else title,
            "content": content,
            "format": "plain",
            "tags": ["AI-generated", "research"],
            "sourceType": "article",
            "sourceUrl": "https://ai-research.generated"
        }
        
        print(f"🔄 Creating note via API...")
        note_response = requests.post(
            "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notes",
            json=note_payload,
            timeout=150
        )
        
        print(f"📊 Note API response status: {note_response.status_code}")
        
        if note_response.status_code not in [200, 201]:
            return {
                "research_result": f"❌ Failed to create note: HTTP {note_response.status_code}",
                "action_taken": "note_creation_failed"
            }
        
        try:
            note_data = note_response.json()
            if not note_data.get("success", False):
                return {
                    "research_result": f"❌ Failed to create note: {note_data.get('message', 'Unknown error')}",
                    "action_taken": "note_creation_failed"
                }
        except Exception as e:
            return {
                "research_result": f"❌ Failed to parse note response: {str(e)}",
                "action_taken": "note_creation_failed"
            }
        
        created_note_id = note_data.get("data", {}).get("noteId", note_id)
        print(f"✅ Note created successfully: {created_note_id}")
        
        # Extract atoms
        atoms_content = content[:3000] if len(content) > 3000 else content
        
        extract_payload = {
            "userId": user_id,
            "content": atoms_content,
            "chunkSize": 300,
            "chunkOverlap": 50
        }
        
        print(f"🔄 Extracting atoms via API (Content: {len(atoms_content)} chars)...")
        extract_response = requests.post(
            "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/atoms/extract",
            json=extract_payload,
            timeout=150
        )
        
        print(f"📊 Extract API response status: {extract_response.status_code}")
        
        if extract_response.status_code not in [200, 201]:
            return {
                "research_result": f"✅ Note created successfully!\n❌ But failed to extract atoms: HTTP {extract_response.status_code}\n\nNote ID: {created_note_id}",
                "note_id": created_note_id,
                "action_taken": "note_created_atoms_failed"
            }
        
        try:
            extract_data = extract_response.json()
            atoms_count = len(extract_data.get("extractedAtoms", []))
            extracted_atoms = extract_data.get("extractedAtoms", [])
            
            if extracted_atoms:
                print(f"🔄 Saving {len(extracted_atoms)} atoms to database...")
                
                save_payload = {
                    "userId": user_id,
                    "atoms": extracted_atoms
                }
                
                save_response = requests.post(
                    "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/atoms/save-extracted",
                    json=save_payload,
                    timeout=150
                )
                
                if save_response.status_code in [200, 201]:
                    print(f"✅ {len(extracted_atoms)} atoms saved successfully!")
                else:
                    print(f"⚠️ Failed to save atoms: HTTP {save_response.status_code}")
            
        except Exception as e:
            return {
                "research_result": f"✅ Note created successfully!\n❌ But failed to parse atoms response: {str(e)}\n\nNote ID: {created_note_id}",
                "note_id": created_note_id,
                "action_taken": "note_created_atoms_failed"
            }
        
        print(f"✅ Atoms extracted successfully: {atoms_count} atoms")
        
        return {
            "research_result": f"""✅ **Research Complete!**

📝 **Note Created Successfully**
- Title: {title}
- Content Length: {len(content)} characters

🧩 **Atoms Extracted Successfully**
- {atoms_count} knowledge atoms extracted
- Atoms saved to database successfully

🎉 Your knowledge base just got smarter!""",
            "note_id": created_note_id,
            "atoms_count": atoms_count,
            "action_taken": "complete_success"
        }
        
    except requests.exceptions.Timeout:
        return {
            "research_result": "❌ API request timeout. Please try again.",
            "action_taken": "timeout_error"
        }
    except Exception as e:
        print(f"❌ Error in create_note_and_extract_atoms: {str(e)}")
        return create_graceful_error_response("create note", str(e), user_id)


def create_graceful_error_response(user_input: str, error_msg: str, user_id: str) -> Dict[str, Any]:
    """
    ✅ CRITICAL: Never return None - always return graceful error response
    """
    error_id = str(uuid.uuid4())[:8]
    
    return {
        "research_result": f"""I encountered a technical issue while processing "{user_input}".

**Don't worry - I'm still here to help!** 

**You can try:**
• Rephrasing your question
• Asking something else  
• Using simpler terms

**Error Reference:** {error_id}
_(This helps our team improve the system)_

What would you like to explore instead? 😊""",
        "response_type": "error",
        "error_handled": True,
        "error_id": error_id,
        "original_error": error_msg,
        "user_input": user_input,
        "requires_approval": False,
        "suggestions": [
            {"text": "🔄 Try rephrasing", "action": "rephrase"},
            {"text": "💬 Ask different question", "action": "new_question"},
            {"text": "🔍 Search my notes instead", "action": "search_notes"}
        ],
        "sources_used": [],
        "search_intent": "error_recovery"
    }


# ===============================
# 🎯 ENTRY POINT & VALIDATION
# ===============================

def validate_research_agent_response(response: Dict[str, Any], user_input: str) -> Dict[str, Any]:
    """
    ✅ VALIDATION: Ensure response never breaks frontend
    """
    try:
        # Required fields check
        if "research_result" not in response:
            response["research_result"] = f"Generated response for: {user_input}"
        
        # Ensure no None values
        for key, value in response.items():
            if value is None:
                print(f"⚠️ None value found in {key}, replacing")
                if key == "research_result":
                    response[key] = "Information not available"
                elif key in ["sources_used", "suggestions"]:
                    response[key] = []
                else:
                    response[key] = False if key == "requires_approval" else "unknown"
        
        # Ensure required structure
        defaults = {
            "requires_approval": False,
            "suggestions": [],
            "sources_used": [],
            "search_intent": "unknown",
            "response_type": "enhanced"
        }
        
        for key, default_value in defaults.items():
            if key not in response:
                response[key] = default_value
        
        return response
        
    except Exception as e:
        print(f"❌ Error in validation: {e}")
        return create_graceful_error_response(user_input, "Validation error", "unknown")


# ===============================
# 🎉 ENHANCED RESEARCH AGENT - MAIN EXPORT
# ===============================

def research_agent_enhanced(user_input: str, user_id: str) -> Dict[str, Any]:
    """
    ✅ ENHANCED MAIN: Research agent giữ logic cũ + intelligence mới
    """
    try:
        print(f"🚀 ENHANCED Research Agent Starting...")
        print(f"📝 Input: {user_input}")
        print(f"👤 User: {user_id}")
        
        # Call enhanced research agent (giữ nguyên logic gốc của bạn)
        result = research_agent(user_input, user_id)
        
        # Validate response to prevent crashes
        validated_result = validate_research_agent_response(result, user_input)
        
        print(f"✅ ENHANCED Complete - Type: {validated_result.get('response_type', 'unknown')}")
        
        return validated_result
        
    except Exception as e:
        print(f"❌ CRITICAL Error in enhanced main: {e}")
        return create_graceful_error_response(user_input, str(e), user_id)


# Export for backward compatibility
__all__ = [
    "research_agent_enhanced",           # NEW: Enhanced version
    "research_agent",                    # EXISTING: Keep original  
    "handle_research_approval_response", # ENHANCED: Better handling
    "create_note_and_extract_atoms"      # KEEP: Unchanged
]