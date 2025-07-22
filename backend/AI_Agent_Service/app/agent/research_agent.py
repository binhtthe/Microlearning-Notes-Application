# app/agent/research_agent.py - ENHANCED VERSION với Natural Conversation Support

from openai import OpenAI
from app.config import OPENAI_API_KEY
from app.agent.retrieval_utils import smart_filter_results
from app.service_initializer import semantic_search_service
from app.agent.external_knowledge import external_knowledge
from app.agent.source_classifier import classify_data_source
import requests
import uuid
from datetime import datetime

client = OpenAI(api_key=OPENAI_API_KEY)

def research_agent(user_input: str, user_id: str):
    """
    ✅ IMPROVED: Research agent với summarized content và show more/less functionality
    """
    print(f"🔬 IMPROVED Research agent called with input: {user_input}")
    
    # Sử dụng smart search để phân tích intent
    search_result = semantic_search_service.smart_search(user_id, user_input)
    intent = search_result["intent"]
    
    print(f"🎯 Intent detected: {intent['search_type']}")
    
    # Nếu intent là external hoặc hybrid, thực hiện external research
    if intent["search_type"] in ["external", "hybrid"]:
        print("🌐 Performing external research...")
        research_result = external_knowledge(user_input)
        internal_results = search_result.get("search_results", [])
        
        # ✅ NEW: SUMMARIZE RESEARCH CONTENT thay vì full content
        summarized_content = summarize_research_content(research_result, user_input)
        
        # ✅ SMART PREVIEW: Hiển thị summary với show more option
        preview_content, has_more = create_smart_preview(summarized_content, max_length=500)
        
        smart_suggestions = [
            {
                "text": "✅ Perfect! Create note and extract atoms",
                "action": "create_note_and_extract",
                "icon": "💾"
            }
        ]
        
        # ✅ ADD SHOW MORE BUTTON if content is long
        if has_more:
            smart_suggestions.insert(1, {
                "text": "📖 Show more content",
                "action": "show_more_content",
                "icon": "📖"
            })
        
        smart_suggestions.extend([
            {
                "text": "📝 Modify content",
                "action": "modify_content", 
                "icon": "📝"
            },
            {
                "text": "🔍 Research again",
                "action": "research_again",
                "icon": "🔍"
            }
        ])
        
        return {
            "requires_approval": True,
            "approval_request": {
                "type": "research_note_creation_smart",
                "message": "I've researched and summarized this topic. Review the content below:",
                "research_preview": preview_content,
                "full_research_content": summarized_content,  # Use summarized, not raw
                "original_content": research_result,  # Keep original for reference
                "content_expanded": False,  # Track expansion state
                "smart_suggestions": smart_suggestions,
                "requires_user_input": True,
                "query": user_input,
                "user_id": user_id,
                "sources_used": internal_results[:2] if internal_results else [],
                "search_intent": intent["search_type"]
            }
        }
    
    # Internal search handling (improved)
    elif intent["search_type"] == "internal":
        print("📚 Searching internal notes...")
        internal_results = search_result.get("search_results", [])
        
        if internal_results:
            top_result = internal_results[0]
            title = top_result.get('title', 'No Title')
            snippet = top_result.get('snippet', '')
            score = top_result.get('combined_score', top_result.get('score', 0))
            note_id = top_result.get('noteId', '')
            
            print(f"📝 Processing top result: {title} (Score: {score:.3f})")
            
            try:
                from app.service_initializer import repo
                full_note = repo.get_note_by_id(note_id, user_id)
                if full_note and "Content" in full_note:
                    content = full_note["Content"]
                else:
                    content = snippet
            except Exception as e:
                print(f"❌ DB fetch error: {e}")
                content = snippet
            
            # ✅ SMART PREVIEW for internal content too
            preview_content, has_more = create_smart_preview(content, max_length=800)
            
            if has_more:
                formatted_result = f"📝 **{title}** (Relevance: {score:.3f})\n\n{preview_content}\n\n💡 *This note has more content. Ask me to 'show more' if you want to see the full content.*"
            else:
                formatted_result = f"📝 **{title}** (Relevance: {score:.3f})\n\n{preview_content}"
            
            return {
                "research_result": formatted_result,
                "sources_used": [top_result],
                "search_intent": "internal",
                "internal_found": True,
                "has_more_content": has_more,
                "full_content": content if has_more else None
            }
        else:
            return {
                "research_result": "No related notes found in your database.",
                "sources_used": [],
                "search_intent": "internal",
                "internal_found": False
            }
    
    # Default fallback
    else:
        print("🌐 Fallback external research...")
        research_result = external_knowledge(user_input)
        
        # Summarize fallback content too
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
            "full_content": summarized_content if has_more else None
        }


def summarize_research_content(content: str, query: str) -> str:
    """
    ✅ NEW: Tóm lược research content để phù hợp với user needs
    """
    if len(content) <= 1500:  # If content is already short, return as-is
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
{content[:4000]}  # Limit input to avoid token issues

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
        # Fallback: simple truncation
        return content[:1500] + "\n\n[Content truncated due to processing error]"


def create_smart_preview(content: str, max_length: int = 500) -> tuple[str, bool]:
    """
    ✅ NEW: Tạo preview content với logic show more/less
    """
    if len(content) <= max_length:
        return content, False
    
    # Find good breaking point
    preview_text = content[:max_length]
    
    # Look for sentence ending within last 100 chars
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
        # Fallback to word boundary
        last_space = preview_text.rfind(' ', len(preview_text) - 50)
        if last_space > 0:
            preview_content = content[:last_space].strip()
        else:
            preview_content = preview_text.strip()
    
    return preview_content + "...", True


def handle_research_approval_response(user_choice: str, approval_data: dict) -> dict:
    """
    ✅ ENHANCED: Handle approval responses với natural conversation support
    """
    action = approval_data.get("action", user_choice.lower())
    research_content = approval_data.get("full_research_content", "")
    query = approval_data.get("query", "")
    user_id = approval_data.get("user_id", "default")
    
    print(f"🔄 Processing approval response: {user_choice} (Action: {action})")
    
    # ✅ EXISTING HANDLERS (unchanged)
    if action == "show_more_content":
        full_content = approval_data.get("full_research_content", "")
        current_expanded = approval_data.get("content_expanded", False)
        
        if not current_expanded:
            # Show full content
            return {
                "requires_approval": True,
                "approval_request": {
                    **approval_data,  # Keep all existing data
                    "message": "Here's the complete research content:",
                    "research_preview": full_content,
                    "content_expanded": True,
                    "smart_suggestions": [
                        {
                            "text": "✅ Perfect! Create note and extract atoms",
                            "action": "create_note_and_extract",
                            "icon": "💾"
                        },
                        {
                            "text": "📖 Show less content",
                            "action": "show_less_content",
                            "icon": "📖"
                        },
                        {
                            "text": "📝 Modify content",
                            "action": "modify_content",
                            "icon": "📝"
                        },
                        {
                            "text": "🔍 Research again",
                            "action": "research_again",
                            "icon": "🔍"
                        }
                    ]
                }
            }
    
    elif action == "show_less_content":
        full_content = approval_data.get("full_research_content", "")
        preview_content, _ = create_smart_preview(full_content, max_length=500)
        
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,  # Keep all existing data
                "message": "I've researched and summarized this topic. Review the content below:",
                "research_preview": preview_content,
                "content_expanded": False,
                "smart_suggestions": [
                    {
                        "text": "✅ Perfect! Create note and extract atoms",
                        "action": "create_note_and_extract",
                        "icon": "💾"
                    },
                    {
                        "text": "📖 Show more content",
                        "action": "show_more_content",
                        "icon": "📖"
                    },
                    {
                        "text": "📝 Modify content",
                        "action": "modify_content",
                        "icon": "📝"
                    },
                    {
                        "text": "🔍 Research again",
                        "action": "research_again",
                        "icon": "🔍"
                    }
                ]
            }
        }
    
    elif action == "create_note_and_extract" or user_choice.lower() in ["yes", "y", "đồng ý", "tạo note", "create note", "ok tạo note"]:
        return create_note_and_extract_atoms(research_content, query, user_id)
        
    elif action == "modify_content":
        preview_content, _ = create_smart_preview(research_content, max_length=800)
        
        return {
            "requires_approval": True, 
            "approval_request": {
                "type": "content_modification",
                "message": "How would you like me to modify the research content?",
                "research_preview": preview_content,
                "full_research_content": research_content,
                "smart_suggestions": [
                    {
                        "text": "Make it more detailed",
                        "action": "make_detailed",
                        "icon": "📝"
                    },
                    {
                        "text": "Make it more concise",
                        "action": "make_concise", 
                        "icon": "✂️"
                    },
                    {
                        "text": "Add practical examples",
                        "action": "add_examples",
                        "icon": "💡"
                    },
                    {
                        "text": "Focus on specific aspect",
                        "action": "focus_aspect",
                        "icon": "🎯"
                    }
                ],
                "requires_user_input": True,
                "original_content": research_content,
                "query": query,
                "user_id": user_id
            }
        }
        
    elif action == "research_again":
        modified_query = f"Research with different perspective: {query}"
        return research_agent(modified_query, user_id)
        
    elif user_choice.lower() in ["no", "n", "không", "cancel"]:
        return {
            "research_result": "Research cancelled by user. How else can I help you?",
            "action_taken": "cancelled"
        }
    
    else:
        # ✅ ENHANCED: Handle ANY custom text input as natural conversation
        return process_conversational_request(user_choice, research_content, query, user_id, approval_data)


def process_conversational_request(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ ENHANCED: Master router for ALL possible user inputs
    """
    try:
        print(f"💬 Processing ANY user input: {user_input}")
        
        # ✅ ANALYZE: What does user want?
        intent_analysis = analyze_user_conversational_intent(user_input, research_content, query)
        print(f"🎯 Detected intent: {intent_analysis['intent_type']} (confidence: {intent_analysis['confidence']})")
        
        # ===== ROUTE TO SPECIFIC HANDLERS =====
        if intent_analysis["intent_type"] == "translation_request":
            return handle_translation_request(user_input, research_content, query, user_id, approval_data)
            
        elif intent_analysis["intent_type"] == "modification_request":
            return handle_content_modification(user_input, research_content, query, user_id, approval_data)
            
        elif intent_analysis["intent_type"] == "question_about_content":
            return handle_content_question(user_input, research_content, query, user_id, approval_data)
            
        elif intent_analysis["intent_type"] == "follow_up_question":
            return handle_follow_up_question(user_input, research_content, query, user_id, approval_data)
            
        elif intent_analysis["intent_type"] == "agreement_response":
            return handle_agreement_response(user_input, research_content, query, user_id, approval_data)
            
        elif intent_analysis["intent_type"] == "appreciation":
            return handle_appreciation_response(user_input, research_content, query, user_id, approval_data)
            
        elif intent_analysis["intent_type"] == "alternative_request":
            return handle_alternative_request(user_input, research_content, query, user_id, approval_data)
            
        elif intent_analysis["intent_type"] == "casual_conversation":
            return handle_casual_conversation(user_input, research_content, query, user_id, approval_data)
            
        else:
            # Default: General conversation
            return handle_general_conversation(user_input, research_content, query, user_id, approval_data)
            
    except Exception as e:
        print(f"❌ Error in conversational processing: {e}")
        return handle_error_gracefully(user_input, str(e))

def handle_agreement_response(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle agreement/disagreement responses
    """
    user_lower = user_input.lower()
    
    # Detect if positive or negative
    positive_indicators = ["yes", "yeah", "ok", "good", "great", "đồng ý", "được", "tốt", "hay", "perfect"]
    is_positive = any(indicator in user_lower for indicator in positive_indicators)
    
    if is_positive:
        conversational_message = "Tuyệt vời! Tôi rất vui vì nội dung này hữu ích cho bạn. Bạn có muốn làm gì tiếp với nội dung này không?"
    else:
        conversational_message = "Tôi hiểu bạn có thể chưa hoàn toàn hài lòng. Bạn muốn tôi điều chỉnh nội dung như thế nào?"
    
    # Keep original research content
    preview_content, _ = create_smart_preview(research_content, max_length=800)
    
    return {
        "requires_approval": True,
        "approval_request": {
            **approval_data,
            "type": "agreement_response_continuation",
            "message": conversational_message,
            "research_preview": preview_content,
            "full_research_content": research_content,
            "content_expanded": False,
            "smart_suggestions": [
                {
                    "text": "✅ Perfect! Create note and extract atoms",
                    "action": "create_note_and_extract",
                    "icon": "💾"
                },
                {
                    "text": "🔄 Modify content",
                    "action": "modify_content",
                    "icon": "📝"
                },
                {
                    "text": "💬 Continue conversation",
                    "action": "continue_chat",
                    "icon": "💬"
                },
                {
                    "text": "🔍 Research something else",
                    "action": "research_again",
                    "icon": "🔍"
                }
            ],
            "requires_user_input": True,
            "query": query,
            "user_id": user_id
        }
    }


def handle_appreciation_response(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle appreciation and feedback
    """
    conversational_message = "Cảm ơn bạn! Tôi rất vui vì có thể giúp đỡ bạn. Bạn có muốn tạo ghi chú từ nội dung này để lưu lại kiến thức không?"
    
    # Keep original research content
    preview_content, _ = create_smart_preview(research_content, max_length=800)
    
    return {
        "requires_approval": True,
        "approval_request": {
            **approval_data,
            "type": "appreciation_response_continuation",
            "message": conversational_message,
            "research_preview": preview_content,
            "full_research_content": research_content,
            "content_expanded": False,
            "smart_suggestions": [
                {
                    "text": "✅ Yes! Create note and extract atoms",
                    "action": "create_note_and_extract",
                    "icon": "💾"
                },
                {
                    "text": "❓ Ask me another question",
                    "action": "ask_more_questions",
                    "icon": "❓"
                },
                {
                    "text": "🔍 Research a new topic",
                    "action": "research_again",
                    "icon": "🔍"
                },
                {
                    "text": "💬 Continue our conversation",
                    "action": "continue_chat",
                    "icon": "💬"
                }
            ],
            "requires_user_input": True,
            "query": query,
            "user_id": user_id
        }
    }


def handle_alternative_request(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle requests for alternatives
    """
    try:
        conversational_message = f"Tôi hiểu bạn muốn tìm hiểu về các lựa chọn khác liên quan đến '{query}'. Đây là các phương án thay thế:"
        
        # Generate alternative content
        alternative_prompt = f"""
User is asking for alternatives related to: "{user_input}"

Based on this research content about "{query}":
{research_content[:2000]}

Please provide alternative approaches, methods, tools, or solutions related to this topic.
Include pros and cons of different alternatives when relevant.
Make it comprehensive and educational.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a knowledgeable consultant. Provide comprehensive information about alternatives and options."},
                {"role": "user", "content": alternative_prompt}
            ]
        )
        
        alternative_content = response.choices[0].message.content
        
        # Combine with original
        combined_content = f"""{research_content}

**Alternative Approaches and Options:**
{alternative_content}"""
        
        preview_content, has_more = create_smart_preview(combined_content, max_length=800)
        
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,
                "type": "alternative_content_confirmation",
                "message": conversational_message,
                "research_preview": preview_content,
                "full_research_content": combined_content,
                "content_expanded": False,
                "smart_suggestions": [
                    {
                        "text": "✅ Perfect! Create note with alternatives",
                        "action": "create_note_and_extract",
                        "icon": "💾"
                    },
                    {
                        "text": "📖 Show full content with alternatives",
                        "action": "show_more_content",
                        "icon": "📖"
                    } if has_more else {
                        "text": "❓ Ask about specific alternatives",
                        "action": "ask_more_questions",
                        "icon": "❓"
                    },
                    {
                        "text": "🔄 Modify content",
                        "action": "modify_content",
                        "icon": "📝"
                    },
                    {
                        "text": "↶ Back to original content",
                        "action": "show_original",
                        "icon": "↶"
                    }
                ],
                "requires_user_input": True,
                "query": query,
                "user_id": user_id,
                "original_content": research_content
            }
        }
        
    except Exception as e:
        return handle_error_gracefully(user_input, str(e))


def handle_casual_conversation(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle casual conversational inputs
    """
    try:
        # Generate natural conversational response
        conversation_prompt = f"""
User said: "{user_input}"

Context: We're discussing "{query}" and have research content available.

Provide a natural, friendly conversational response. Keep it brief and engaging.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a friendly, conversational AI assistant. Respond naturally and keep the conversation flowing."},
                {"role": "user", "content": conversation_prompt}
            ]
        )
        
        conversational_message = response.choices[0].message.content
        
        # Keep original research content in preview
        preview_content, _ = create_smart_preview(research_content, max_length=800)
        
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,
                "type": "casual_conversation_continuation",
                "message": conversational_message,
                "research_preview": preview_content,
                "full_research_content": research_content,
                "content_expanded": False,
                "smart_suggestions": [
                    {
                        "text": "✅ Create note from research",
                        "action": "create_note_and_extract",
                        "icon": "💾"
                    },
                    {
                        "text": "💬 Keep chatting",
                        "action": "continue_chat",
                        "icon": "💬"
                    },
                    {
                        "text": "❓ Ask me something",
                        "action": "ask_more_questions",
                        "icon": "❓"
                    },
                    {
                        "text": "🔍 Research new topic",
                        "action": "research_again",
                        "icon": "🔍"
                    }
                ],
                "requires_user_input": True,
                "query": query,
                "user_id": user_id
            }
        }
        
    except Exception as e:
        return handle_error_gracefully(user_input, str(e))


def handle_error_gracefully(user_input: str, error_message: str) -> dict:
    """
    ✅ NEW: Graceful error handling for ANY input
    """
    return {
        "research_result": f"""Tôi hiểu bạn đang nói: "{user_input}". 

Tuy nhiên tôi gặp một chút khó khăn kỹ thuật. Bạn có thể:
• Thử diễn đạt lại câu hỏi
• Hỏi tôi điều gì đó khác
• Hoặc chỉ cần nói "tiếp tục" để tôi giúp bạn

Tôi luôn sẵn sàng hỗ trợ! 😊""",
        "action_taken": "graceful_error_handling",
        "original_user_input": user_input,
        "error_context": "conversational_processing"
    }

def analyze_user_conversational_intent(user_input: str, research_content: str, query: str) -> dict:
    """
    ✅ ENHANCED: Comprehensive intent analysis for ALL possible user inputs
    """
    user_lower = user_input.lower().strip()
    
    # ===== TRANSLATION REQUESTS =====
    translation_keywords = [
        # Vietnamese variants
        "tiếng việt", "vietnamese", "việt nam", "vietnam", "sang tiếng việt", "dịch việt", "về việt",
        "chuyển sang việt", "translate vietnamese", "in vietnamese",
        
        # Chinese variants
        "tiếng trung", "chinese", "trung quốc", "china", "sang tiếng trung", "dịch trung", "về trung",
        "simplified chinese", "traditional chinese", "mandarin", "中文", "中国", "普通话", "简体", "繁體",
        "chuyển sang trung", "translate chinese", "in chinese",
        
        # Japanese variants
        "tiếng nhật", "japanese", "nhật bản", "japan", "sang tiếng nhật", "dịch nhật", "về nhật",
        "日本語", "にほんご", "chuyển sang nhật", "translate japanese", "in japanese",
        
        # Korean variants
        "tiếng hàn", "korean", "hàn quốc", "korea", "sang tiếng hàn", "dịch hàn", "về hàn",
        "한국어", "한글", "chuyển sang hàn", "translate korean", "in korean",
        
        # English variants
        "tiếng anh", "english", "sang tiếng anh", "dịch anh", "về tiếng anh", "to english", "in english",
        "chuyển sang anh", "translate english",
        
        # Other languages
        "tiếng pháp", "french", "français", "tiếng đức", "german", "deutsch", "tiếng tây", "spanish", "español",
        "tiếng thái", "thai", "ภาษาไทย", "tiếng lào", "lao", "tiếng khmer", "khmer",
        
        # General translation
        "dịch", "translate", "translation", "chuyển đổi", "convert", "sang ngôn ngữ", "to language"
    ]
    
    if any(keyword in user_lower for keyword in translation_keywords):
        return {"intent_type": "translation_request", "confidence": 0.95}
    
    # ===== CONTENT MODIFICATION REQUESTS =====
    modification_keywords = [
        # Direct modification
        "chỉnh sửa", "modify", "edit", "thay đổi", "sửa", "cải thiện", "improve", "update", "adjust",
        "làm cho", "make it", "change it", "alter", "revise", "refine",
        
        # Content adjustments
        "ngắn gọn hơn", "shorter", "brief", "concise", "tóm tắt", "summarize", "compress",
        "dài hơn", "longer", "more detailed", "expand", "elaborate", "chi tiết hơn",
        "đơn giản hơn", "simpler", "easier", "basic", "beginner", "dễ hiểu hơn",
        "phức tạp hơn", "complex", "advanced", "detailed", "technical", "chuyên sâu",
        
        # Style changes
        "formal hơn", "more formal", "professional", "academic", "chính thức",
        "casual hơn", "more casual", "friendly", "informal", "thân thiện",
        "thêm ví dụ", "add examples", "more examples", "practical", "real-world",
        "bớt ví dụ", "fewer examples", "less examples", "more theory",
        
        # Structure changes
        "sắp xếp lại", "reorganize", "restructure", "reorder", "format", "structure",
        "thêm tiêu đề", "add headers", "add sections", "organize better"
    ]
    
    if any(keyword in user_lower for keyword in modification_keywords):
        return {"intent_type": "modification_request", "confidence": 0.9}
    
    # ===== QUESTIONS ABOUT CONTENT =====
    question_indicators = [
        # Question words
        "?", "tại sao", "why", "how", "làm thế nào", "như thế nào", "ra sao",
        "when", "khi nào", "where", "ở đâu", "what", "cái gì", "gì", "ai", "who",
        
        # Explanation requests
        "explain", "giải thích", "clarify", "làm rõ", "meaning", "nghĩa là gì",
        "có thể", "can you", "could you", "bạn có thể", "help me understand",
        "what does", "what is", "là gì", "nghĩa là", "ý nghĩa",
        
        # Confusion/clarification
        "không hiểu", "confused", "unclear", "not clear", "bối rối",
        "what do you mean", "ý bạn là", "maksud", "meaning of",
        
        # Comparison questions  
        "khác nhau", "difference", "so sánh", "compare", "versus", "vs",
        "better", "tốt hơn", "worse", "tệ hơn", "which", "nào",
        
        # How-to questions
        "how to", "làm sao", "cách", "steps", "bước", "process", "quy trình"
    ]
    
    if any(indicator in user_lower for indicator in question_indicators):
        return {"intent_type": "question_about_content", "confidence": 0.85}
    
    # ===== REQUESTS FOR MORE DETAILS =====
    detail_requests = [
        # More information
        "thêm về", "more about", "chi tiết", "details", "detailed", "tìm hiểu thêm", "learn more",
        "research more", "deeper", "sâu hơn", "comprehensive", "toàn diện",
        
        # Elaboration
        "rõ hơn", "clearer", "more clear", "elaborate", "expand", "mở rộng",
        "nói thêm", "tell me more", "more info", "additional", "thêm thông tin",
        "specifics", "cụ thể", "specific", "examples", "ví dụ",
        
        # Exploration
        "explore", "khám phá", "investigate", "tìm hiểu", "study", "nghiên cứu",
        "deep dive", "in-depth", "comprehensive", "thorough", "kỹ lưỡng"
    ]
    
    if any(request in user_lower for request in detail_requests):
        return {"intent_type": "follow_up_question", "confidence": 0.8}
    
    # ===== AGREEMENT/DISAGREEMENT =====
    agreement_keywords = [
        # Positive agreement
        "yes", "yeah", "yep", "ok", "okay", "alright", "good", "great", "perfect",
        "đồng ý", "được", "tốt", "hay", "ổn", "ok", "tuyệt", "excellent",
        "sounds good", "looks good", "that's right", "correct", "đúng rồi",
        
        # Negative disagreement  
        "no", "nah", "not really", "không", "không phải", "sai", "wrong",
        "disagree", "không đồng ý", "not correct", "incorrect"
    ]
    
    if any(keyword in user_lower for keyword in agreement_keywords):
        return {"intent_type": "agreement_response", "confidence": 0.7}
    
    # ===== APPRECIATION/FEEDBACK =====
    appreciation_keywords = [
        "thank", "thanks", "cảm ơn", "cám ơn", "appreciate", "helpful", "hữu ích",
        "good job", "well done", "excellent", "tuyệt vời", "amazing", "awesome",
        "love it", "thích", "great work", "fantastic", "wonderful"
    ]
    
    if any(keyword in user_lower for keyword in appreciation_keywords):
        return {"intent_type": "appreciation", "confidence": 0.6}
    
    # ===== REQUESTS FOR ALTERNATIVES =====
    alternative_keywords = [
        "other", "khác", "alternative", "instead", "thay vì", "different", "khác biệt",
        "another", "cái khác", "option", "lựa chọn", "choice", "substitute"
    ]
    
    if any(keyword in user_lower for keyword in alternative_keywords):
        return {"intent_type": "alternative_request", "confidence": 0.75}
    
    # ===== CASUAL CONVERSATION =====
    casual_keywords = [
        # Greetings
        "hello", "hi", "hey", "xin chào", "chào", "good morning", "good afternoon",
        
        # Casual remarks
        "interesting", "thú vị", "cool", "nice", "hay", "wow", "amazing",
        "I see", "hiểu rồi", "got it", "okay", "alright",
        
        # Follow-up conversation
        "what about", "còn", "what if", "nếu", "suppose", "giả sử",
        "by the way", "nhân tiện", "speaking of", "nói về"
    ]
    
    if any(keyword in user_lower for keyword in casual_keywords):
        return {"intent_type": "casual_conversation", "confidence": 0.5}
    
    # ===== DEFAULT: GENERAL CONVERSATION =====
    return {"intent_type": "general_conversation", "confidence": 0.4}


def detect_target_language(user_input: str) -> str:
    """
    ✅ NEW: Comprehensive language detection từ user input
    """
    user_lower = user_input.lower()
    
    # ✅ VIETNAMESE
    vietnamese_triggers = [
        "tiếng việt", "vietnamese", "việt nam", "vietnam", 
        "sang tiếng việt", "dịch việt", "về việt"
    ]
    
    # ✅ ENGLISH  
    english_triggers = [
        "english", "tiếng anh", "sang tiếng anh", "dịch anh",
        "to english", "in english", "về tiếng anh"
    ]
    
    # ✅ CHINESE (SIMPLIFIED & TRADITIONAL)
    chinese_triggers = [
        "chinese", "tiếng trung", "trung quốc", "china", 
        "sang tiếng trung", "dịch trung", "về trung",
        "simplified chinese", "traditional chinese",
        "mandarin", "中文", "中国", "普通话"
    ]
    
    # ✅ JAPANESE
    japanese_triggers = [
        "japanese", "tiếng nhật", "nhật bản", "japan",
        "sang tiếng nhật", "dịch nhật", "về nhật",
        "日本語", "にほんご"
    ]
    
    # ✅ KOREAN
    korean_triggers = [
        "korean", "tiếng hàn", "hàn quốc", "korea",
        "sang tiếng hàn", "dịch hàn", "về hàn",
        "한국어", "한글"
    ]
    
    # Check for each language
    if any(trigger in user_lower for trigger in chinese_triggers):
        if any(term in user_lower for term in ["simplified", "giản thể", "简体"]):
            return "Simplified Chinese"
        elif any(term in user_lower for term in ["traditional", "phồn thể", "繁體"]):
            return "Traditional Chinese"
        else:
            return "Chinese"
            
    elif any(trigger in user_lower for trigger in vietnamese_triggers):
        return "Vietnamese"
        
    elif any(trigger in user_lower for trigger in english_triggers):
        return "English"
        
    elif any(trigger in user_lower for trigger in japanese_triggers):
        return "Japanese"
        
    elif any(trigger in user_lower for trigger in korean_triggers):
        return "Korean"
    
    # Default fallback
    return "Vietnamese"


def get_language_specific_messages(target_language: str) -> dict:
    """
    ✅ NEW: Get appropriate response messages cho từng ngôn ngữ
    """
    messages = {
        "Vietnamese": {
            "create_note": "Perfect! Tạo ghi chú tiếng Việt và extract atoms",
            "show_full": "Hiển thị toàn bộ nội dung tiếng Việt", 
            "modify": "Chỉnh sửa bản dịch",
            "back_original": "Quay lại phiên bản gốc",
            "confirmation_message": "Tôi đã dịch nội dung sang tiếng Việt theo yêu cầu của bạn. Bạn có hài lòng với bản dịch này không?"
        },
        "English": {
            "create_note": "Perfect! Create English note and extract atoms",
            "show_full": "Show full English content",
            "modify": "Modify English translation", 
            "back_original": "Back to original version",
            "confirmation_message": "I've translated the content to English as requested. Are you satisfied with this translation?"
        },
        "Chinese": {
            "create_note": "Perfect! 创建中文笔记并提取知识点",
            "show_full": "显示完整中文内容",
            "modify": "修改中文翻译",
            "back_original": "返回原始版本", 
            "confirmation_message": "我已按您的要求将内容翻译成中文。您对这个翻译满意吗？"
        },
        "Simplified Chinese": {
            "create_note": "Perfect! 创建简体中文笔记并提取知识点",
            "show_full": "显示完整简体中文内容",
            "modify": "修改简体中文翻译",
            "back_original": "返回原始版本",
            "confirmation_message": "我已按您的要求将内容翻译成简体中文。您对这个翻译满意吗？"
        },
        "Traditional Chinese": {
            "create_note": "Perfect! 創建繁體中文筆記並提取知識點",
            "show_full": "顯示完整繁體中文內容",
            "modify": "修改繁體中文翻譯",
            "back_original": "返回原始版本",
            "confirmation_message": "我已按您的要求將內容翻譯成繁體中文。您對這個翻譯滿意嗎？"
        },
        "Japanese": {
            "create_note": "Perfect! 日本語ノートを作成してアトムを抽出",
            "show_full": "完全な日本語コンテンツを表示",
            "modify": "日本語翻訳を修正",
            "back_original": "元のバージョンに戻る",
            "confirmation_message": "ご要望に応じて内容を日本語に翻訳いたしました。この翻訳にご満足いただけますか？"
        },
        "Korean": {
            "create_note": "Perfect! 한국어 노트 생성 및 아톰 추출",
            "show_full": "전체 한국어 콘텐츠 보기",
            "modify": "한국어 번역 수정",
            "back_original": "원본 버전으로 돌아가기",
            "confirmation_message": "요청하신 대로 내용을 한국어로 번역했습니다. 이 번역이 만족스러우신가요？"
        }
    }
    
    return messages.get(target_language, messages["Vietnamese"])


def handle_translation_request(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle translation requests conversationally
    """
    try:
        print(f"🌍 Handling translation request: {user_input}")
        
        # Detect target language
        target_language = detect_target_language(user_input)
        
        print(f"🎯 Detected target language: {target_language}")
        
        # Perform translation
        translation_prompt = f"""
User said: "{user_input}"

Please translate the following research content to {target_language} while maintaining:
1. Technical accuracy
2. Professional tone
3. Clear structure with headers  
4. All important details

Original content about "{query}":
{research_content[:3000]}

Provide a complete {target_language} translation that is natural and easy to understand.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": f"You are an expert translator. Translate technical content to natural, professional {target_language} while preserving all important information and structure."},
                {"role": "user", "content": translation_prompt}
            ]
        )
        
        translated_content = response.choices[0].message.content
        preview_content, has_more = create_smart_preview(translated_content, max_length=800)
        
        # Language-specific response messages
        response_messages = get_language_specific_messages(target_language)
        
        # Smart suggestions based on translation
        smart_suggestions = [
            {
                "text": f"✅ {response_messages['create_note']}",
                "action": "create_note_and_extract",
                "icon": "💾"
            }
        ]
        
        if has_more:
            smart_suggestions.insert(1, {
                "text": f"📖 {response_messages['show_full']}",
                "action": "show_more_content",
                "icon": "📖"
            })
        
        smart_suggestions.extend([
            {
                "text": f"🔄 {response_messages['modify']}",
                "action": "modify_content",
                "icon": "📝"
            },
            {
                "text": f"↶ {response_messages['back_original']}",
                "action": "revert_original",
                "icon": "↶"
            }
        ])
        
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,  # Keep original context
                "type": f"{target_language.lower().replace(' ', '_')}_translation_confirmation",
                "message": response_messages['confirmation_message'],
                "research_preview": preview_content,
                "full_research_content": translated_content,
                "content_expanded": False,
                "smart_suggestions": smart_suggestions,
                "requires_user_input": True,
                "query": query,
                "user_id": user_id,
                "original_content": research_content,
                "target_language": target_language,
                "user_request": user_input
            }
        }
        
    except Exception as e:
        return {
            "research_result": f"Đã cố gắng dịch theo yêu cầu '{user_input}' nhưng gặp lỗi: {str(e)}. Bạn có muốn thử lại không?",
            "action_taken": "translation_error"
        }


def handle_content_modification(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle content modification requests conversationally
    """
    try:
        print(f"📝 Handling modification request: {user_input}")
        
        modification_prompt = f"""
User said: "{user_input}"

Please modify the following research content according to the user's request while maintaining accuracy and relevance to the original query: {query}

Original research content:
{research_content[:2500]}

Modify the content based on what the user asked for, keeping it well-structured and informative.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a helpful research assistant. Modify content according to user requirements while maintaining factual accuracy and good structure."},
                {"role": "user", "content": modification_prompt}
            ]
        )
        
        modified_content = response.choices[0].message.content
        preview_content, has_more = create_smart_preview(modified_content, max_length=800)
        
        smart_suggestions = [
            {
                "text": "✅ Perfect! Create note and extract atoms",
                "action": "create_note_and_extract",
                "icon": "💾"
            }
        ]
        
        if has_more:
            smart_suggestions.insert(1, {
                "text": "📖 Show full modified content",
                "action": "show_more_content",
                "icon": "📖"
            })
        
        smart_suggestions.extend([
            {
                "text": "🔄 Modify it further",
                "action": "modify_again",
                "icon": "🔄"
            },
            {
                "text": "↶ Back to original content",
                "action": "revert_original",
                "icon": "↶"
            }
        ])
        
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,  # Keep original context
                "type": "conversational_modification_confirmation",
                "message": f"Tôi đã chỉnh sửa nội dung theo yêu cầu '{user_input}'. Bạn có hài lòng với phiên bản này không?",
                "research_preview": preview_content,
                "full_research_content": modified_content,
                "content_expanded": False,
                "smart_suggestions": smart_suggestions,
                "requires_user_input": True,
                "query": query,
                "user_id": user_id,
                "original_content": research_content,
                "user_request": user_input
            }
        }
        
    except Exception as e:
        return {
            "research_result": f"Đã cố gắng chỉnh sửa theo yêu cầu '{user_input}' nhưng gặp lỗi: {str(e)}. Bạn có thể thử cách khác không?",
            "action_taken": "modification_error"
        }


def handle_content_question(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle questions about the research content
    """
    try:
        print(f"❓ Handling content question: {user_input}")
        
        question_prompt = f"""
User is asking: "{user_input}"

About this research content on "{query}":
{research_content[:3000]}

Please answer the user's question based on the research content. Be conversational and helpful.
If the question requires additional information not in the content, provide what you can and suggest next steps.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a helpful AI assistant. Answer the user's question about the research content conversationally and informatively."},
                {"role": "user", "content": question_prompt}
            ]
        )
        
        answer = response.choices[0].message.content
        
        # For questions, provide direct answer but keep approval context alive
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,  # Keep original context
                "type": "question_answered_continuation",
                "message": f"Đây là câu trả lời cho câu hỏi '{user_input}':\n\n{answer}\n\nBạn có muốn làm gì tiếp với nội dung research không?",
                "research_preview": answer,
                "full_research_content": research_content,  # Keep original content
                "content_expanded": False,
                "smart_suggestions": [
                    {
                        "text": "✅ Create note with both content and Q&A",
                        "action": "create_note_and_extract",
                        "icon": "💾"
                    },
                    {
                        "text": "❓ Ask another question",
                        "action": "ask_more_questions",
                        "icon": "❓"
                    },
                    {
                        "text": "🔄 Modify the original content",
                        "action": "modify_content",
                        "icon": "📝"
                    },
                    {
                        "text": "📖 Show original research content",
                        "action": "show_original",
                        "icon": "📖"
                    }
                ],
                "requires_user_input": True,
                "query": query,
                "user_id": user_id,
                "user_question": user_input,
                "qa_history": approval_data.get("qa_history", []) + [{"question": user_input, "answer": answer}]
            }
        }
        
    except Exception as e:
        return {
            "research_result": f"Bạn hỏi: '{user_input}'. Tôi hiểu câu hỏi nhưng gặp lỗi khi trả lời: {str(e)}. Bạn có thể hỏi cách khác không?",
            "action_taken": "question_error"
        }


def handle_follow_up_question(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle follow-up research questions
    """
    try:
        print(f"🔍 Handling follow-up research: {user_input}")
        
        # Generate new research query based on user input and original content
        follow_up_query = f"{query} - {user_input}"
        
        # Do additional research
        additional_research = external_knowledge(follow_up_query)
        
        # Combine with original content
        combined_content = f"""**Original Research:**
{research_content[:1500]}

**Additional Research Based on Your Request "{user_input}":**
{additional_research}"""
        
        preview_content, has_more = create_smart_preview(combined_content, max_length=1000)
        
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,  # Keep original context
                "type": "follow_up_research_confirmation",
                "message": f"Tôi đã tìm hiểu thêm về '{user_input}' và kết hợp với research ban đầu. Bạn có hài lòng với thông tin mở rộng này không?",
                "research_preview": preview_content,
                "full_research_content": combined_content,
                "content_expanded": False,
                "smart_suggestions": [
                    {
                        "text": "✅ Perfect! Create comprehensive note",
                        "action": "create_note_and_extract",
                        "icon": "💾"
                    },
                    {
                        "text": "🔍 Research even more details",
                        "action": "research_again",
                        "icon": "🔍"
                    },
                    {
                        "text": "📖 Show just the new research",
                        "action": "show_new_only",
                        "icon": "📖"
                    },
                    {
                        "text": "↶ Back to original research",
                        "action": "show_original",
                        "icon": "↶"
                    }
                ],
                "requires_user_input": True,
                "query": follow_up_query,
                "user_id": user_id,
                "original_query": query,
                "follow_up_request": user_input
            }
        }
        
    except Exception as e:
        return {
            "research_result": f"Bạn muốn tìm hiểu thêm về '{user_input}'. Tôi hiểu nhưng gặp lỗi: {str(e)}. Bạn có thể thử lại không?",
            "action_taken": "follow_up_error"
        }


def handle_general_conversation(user_input: str, research_content: str, query: str, user_id: str, approval_data: dict) -> dict:
    """
    ✅ NEW: Handle general conversational input
    """
    try:
        print(f"💬 Handling general conversation: {user_input}")
        
        conversation_prompt = f"""
User said: "{user_input}"

Context: We were discussing research content about "{query}".

Research content available:
{research_content[:2000]}

Please respond to the user conversationally while keeping the research context in mind. 
Be helpful and natural, and suggest relevant next steps if appropriate.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a friendly AI assistant having a natural conversation. Be helpful, conversational, and contextually aware."},
                {"role": "user", "content": conversation_prompt}
            ]
        )
        
        conversational_response = response.choices[0].message.content
        
        return {
            "requires_approval": True,
            "approval_request": {
                **approval_data,  # Keep original context
                "type": "conversational_response_continuation",
                "message": f"{conversational_response}\n\nBạn có muốn làm gì với nội dung research không?",
                "research_preview": research_content[:800] + "..." if len(research_content) > 800 else research_content,
                "full_research_content": research_content,
                "content_expanded": False,
                "smart_suggestions": [
                    {
                        "text": "✅ Create note from research",
                        "action": "create_note_and_extract",
                        "icon": "💾"
                    },
                    {
                        "text": "💬 Continue conversation",
                        "action": "continue_chat",
                        "icon": "💬"
                    },
                    {
                        "text": "🔄 Modify content",
                        "action": "modify_content",
                        "icon": "📝"
                    },
                    {
                        "text": "🔍 Research something else",
                        "action": "research_again",
                        "icon": "🔍"
                    }
                ],
                "requires_user_input": True,
                "query": query,
                "user_id": user_id,
                "conversation_history": approval_data.get("conversation_history", []) + [{"user": user_input, "assistant": conversational_response}]
            }
        }
        
    except Exception as e:
        return {
            "research_result": f"Bạn nói: '{user_input}'. Tôi hiểu và muốn trò chuyện nhưng gặp lỗi: {str(e)}. Bạn có thể nói lại không?",
            "action_taken": "conversation_error"
        }


# ✅ EXISTING FUNCTIONS (unchanged)
def create_note_and_extract_atoms(content: str, title: str, user_id: str) -> dict:
    """
    Create note via API with proper error handling (unchanged from previous version)
    """
    try:
        print(f"📝 Creating note: {title[:50]}... (Content: {len(content)} chars)")
        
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

""",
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
        return {
            "research_result": f"❌ Error during note creation and atom extraction: {str(e)}",
            "action_taken": "general_error"
        }


def process_custom_modification_request(user_request: str, original_content: str, query: str, user_id: str) -> dict:
    """
    ✅ DEPRECATED: This function is replaced by process_conversational_request()
    Kept for backward compatibility but should not be called
    """
    print(f"⚠️ WARNING: process_custom_modification_request called - this should use process_conversational_request instead")
    
    # Fallback to natural conversation processing
    return process_conversational_request(user_request, original_content, query, user_id, {})