# app/agent/langraph_tools.py - UPDATED with Atom Learning Tools

from langchain_core.tools import tool
from openai import OpenAI
from app.config import OPENAI_API_KEY
from app.service_initializer import semantic_search_service
from app.agent.research_agent import research_agent
from app.agent.note_quality_agent import note_quality_agent
from app.agent.retrieval_utils import smart_filter_results
from app.agent.external_knowledge import external_knowledge
from app.agent.source_classifier import classify_data_source
from app.agent.atom_service import AtomService
from datetime import datetime

client = OpenAI(api_key=OPENAI_API_KEY)
atom_service = AtomService() 

# ✅ EXISTING TOOLS (unchanged)
@tool
def get_all_notes_tool(user_input: str, user_id: str = "default") -> dict:
    """
    📚 Get ALL notes from user's database
    Use when user asks for "all notes", "tất cả ghi chú", "show all my notes", "list all notes"
    """
    print(f"📚 Getting ALL notes for user: {user_id}")
    
    try:
        from app.service_initializer import repo
        
        # Get ALL notes without filtering
        all_notes = repo.get_all_notes_by_user(user_id)
        
        if not all_notes:
            return {
                "all_notes_result": "📚 You don't have any notes yet. Create your first note!",
                "notes_count": 0,
                "found_notes": False
            }
        
        print(f"✅ Found {len(all_notes)} total notes")
        
        # Format all notes
        formatted_notes = []
        response_parts = [f"📚 **All Your Notes ({len(all_notes)} total):**\n"]
        
        for i, note in enumerate(all_notes, 1):
            title = note.get("Title", "Untitled")
            content = note.get("Content", "")
            created_at = note.get("CreatedAt", "Unknown date")
            note_id = note.get("NoteId", "")
            
            # Content preview (first 150 chars)
            content_preview = content[:150] + "..." if len(content) > 150 else content
            
            # Format each note
            note_info = f"**{i}. {title}**\n"
            note_info += f"   📅 Created: {created_at[:10] if created_at != 'Unknown date' else created_at}\n"
            note_info += f"   📝 Preview: {content_preview}\n"
            
            
            response_parts.append(note_info)
            
            # Store for structured data
            formatted_notes.append({
                "title": title,
                "content": content,
                "content_preview": content_preview,
                "created_at": created_at,
                "note_id": note_id,
                "index": i
            })
        
        # Add summary
        response_parts.append(f"\n**📊 Summary:**")
        response_parts.append(f"- Total Notes: {len(all_notes)}")
        response_parts.append(f"- Average Length: {sum(len(note.get('Content', '')) for note in all_notes) // len(all_notes)} characters")
        
        # Calculate tags if available
        all_tags = set()
        for note in all_notes:
            tags = note.get("Tags", [])
            if isinstance(tags, list):
                all_tags.update(tags)
        
        if all_tags:
            response_parts.append(f"- Tags Used: {', '.join(list(all_tags)[:5])}")
            if len(all_tags) > 5:
                response_parts.append(f"  ... and {len(all_tags) - 5} more")
        
        final_response = "\n".join(response_parts)
        
        return {
            "all_notes_result": final_response,
            "notes_count": len(all_notes),
            "found_notes": True,
            "structured_notes": formatted_notes[:10],  # Limit structured data
            "total_notes": len(all_notes),
            "has_more": len(all_notes) > 10
        }
        
    except Exception as e:
        print(f"❌ Error getting all notes: {e}")
        return {
            "all_notes_result": f"Sorry, I couldn't retrieve your notes. Error: {str(e)}",
            "notes_count": 0,
            "found_notes": False
        }
@tool
def smart_note_creator_tool(user_request: str, user_id: str = "default") -> dict:
    """
    🧠 Smart tool to create notes from conversation context
    Automatically detects when user wants to save content and extracts relevant information
    """
    print(f"🧠 Smart note creator processing: {user_request}")
    
    # This tool is called when AI detects note creation intent
    # The AI should pass the actual content to be saved, not just the request
    
    # Extract title from user request or content
    title = _extract_title_from_request(user_request)
    
    # If user_request contains actual content (passed by AI), use it
    # Otherwise, this is a fallback
    if len(user_request) > 100:  # Likely contains content
        content = user_request
    else:
        content = f"Content requested by user: {user_request}\n\nNote: This note was created from conversation context."
    
    # Create note and extract atoms
    result = create_note_and_extract_atoms(content, title, user_id)
    
    if result.get("success"):
        return {
            "note_creation_result": result["result"],
            "note_created": True,
            "title": title,
            "note_id": result.get("note_id"),
            "atoms_count": result.get("atoms_count", 0)
        }
    else:
        return {
            "note_creation_result": f"❌ Could not create note: {result.get('result', 'Unknown error')}",
            "note_created": False
        }

def _extract_title_from_request(content: str) -> str:
    """Extract meaningful title from content or request"""
    
    # Common patterns to extract topics
    content_lower = content.lower()
    
    # Vietnamese patterns
    if "định lý" in content_lower:
        if "pythagoras" in content_lower or "pytago" in content_lower:
            return "Định lý Pythagoras"
    
    # English patterns  
    if "pythagorean theorem" in content_lower:
        return "Pythagorean Theorem"
    
    if "machine learning" in content_lower:
        return "Machine Learning"
    
    # Generic extraction - take first meaningful phrase
    words = content.split()[:8]  # First 8 words
    title = " ".join(words)
    
    # Clean up title
    if len(title) > 100:
        title = title[:100] + "..."
    
    return title if title else "AI Generated Note"
@tool
def conversation_history_tool(user_input: str, user_id: str = "default") -> dict:
    """
    ✅ Handle conversation history queries
    Use when user asks about previous conversations, what they discussed yesterday/today/etc.
    """
    print(f"🕒 Conversation history tool called with input: {user_input}")
    
    try:
        from app.service_initializer import memory_service
        
        # Detect timeframe from user input
        timeframe = "yesterday"  # default
        user_input_lower = user_input.lower()
        
        if "today" in user_input_lower:
            timeframe = "today"
        elif "yesterday" in user_input_lower:
            timeframe = "yesterday"
        elif "last week" in user_input_lower or "week" in user_input_lower:
            timeframe = "last_week"
        elif "recent" in user_input_lower or "lately" in user_input_lower:
            timeframe = "last_week"
        
        print(f"🕒 Detected timeframe: {timeframe}")
        
        # Get conversation history for timeframe
        history_summary = memory_service.get_conversation_history_summary(user_id, timeframe)
        
        if not history_summary["conversations"]:
            return {
                "conversation_history_result": f"No conversations found for {timeframe}. {history_summary['summary']}",
                "timeframe": timeframe,
                "found_conversations": False
            }
        
        # Format the response
        response_parts = [f"**Conversation History - {timeframe.title()}:**\n"]
        response_parts.append(history_summary["summary"])
        
        if history_summary["topics_discussed"]:
            response_parts.append(f"\n**Topics we discussed:** {', '.join(history_summary['topics_discussed'][:5])}")
        
        if history_summary["tools_used"]:
            response_parts.append(f"\n**Tools you used:** {', '.join(history_summary['tools_used'][:5])}")
        
        response_parts.append(f"\n**Total interactions:** {history_summary['total_interactions']}")
        
        # Add recent conversation details
        if history_summary["conversations"]:
            response_parts.append(f"\n**Recent conversations:**")
            for conv in history_summary["conversations"][-3:]:  # Last 3 conversations
                timestamp = datetime.fromisoformat(conv["timestamp"]).strftime("%H:%M")
                response_parts.append(f"- {timestamp}: {conv['topic']} (using {conv['tool_used']})")
        
        final_response = "\n".join(response_parts)
        
        return {
            "conversation_history_result": final_response,
            "timeframe": timeframe,
            "found_conversations": True,
            "topics_discussed": history_summary["topics_discussed"],
            "tools_used": history_summary["tools_used"],
            "total_interactions": history_summary["total_interactions"]
        }
        
    except Exception as e:
        print(f"❌ Error in conversation history tool: {e}")
        return {
            "conversation_history_result": f"Sorry, I couldn't retrieve conversation history for {timeframe}. Error: {str(e)}",
            "timeframe": timeframe,
            "found_conversations": False
        }

@tool
def research_tool(user_input: str, user_id: str = "default") -> dict:
    """
    ✅ Research tool với approval workflow
    Sử dụng khi user muốn tìm hiểu kiến thức mới hoặc nghiên cứu từ ghi chú đã có.
    """
    print(f"🔬 Research tool called with input: {user_input}")
    result = research_agent(user_input, user_id)
    
    # Log để debug
    if result.get("requires_approval"):
        print(f"✅ Research completed, requires approval")
    else:
        print(f"✅ Research completed, direct result")
    
    return result



@tool
def note_quality_tool(user_input: str, user_id: str = "default") -> dict:
    """Tool để đánh giá chất lượng ghi chú theo 5 tiêu chí"""
    return note_quality_agent(user_input, user_id)

@tool
def summarize_tool(user_input: str, user_id: str = "default") -> dict:
    """Tool để tóm tắt nội dung ngắn gọn và đầy đủ ý chính."""
    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": "Hãy tóm tắt nội dung sau ngắn gọn và đầy đủ ý chính."},
            {"role": "user", "content": user_input}
        ]
    )
    return {"summary_result": response.choices[0].message.content}

@tool
def examples_tool(user_input: str, user_id: str = "default") -> dict:
    """Tool để cung cấp nhiều ví dụ minh hoạ cho một khái niệm."""
    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": "Hãy đưa ra nhiều ví dụ cụ thể để giải thích khái niệm này."},
            {"role": "user", "content": user_input}
        ]
    )
    return {"examples_result": response.choices[0].message.content}

@tool
def search_tool(user_input: str, user_id: str = "default") -> dict:
    """
    ✅ ENHANCED: Tool tìm kiếm Notes + Atoms - multilingual & relevance-focused
    """
    try:
        print(f"=== SMART SEARCH TOOL (MULTILINGUAL & RELEVANCE-FOCUSED) ===")
        print(f"User ID: {user_id}")
        print(f"Query: {user_input}")
        
        # ✅ DETECT LANGUAGE FIRST
        detected_language = detect_language(user_input)
        print(f"Detected language: {detected_language}")
        
        # ✅ MULTILINGUAL INTENT KEYWORDS
        intent_keywords = {
            "detail_request": {
                "en": ["details", "tell me about", "explain", "what is", "describe", "information about"],
                "vi": ["chi tiết", "giải thích", "nói về", "thông tin về", "mô tả", "là gì"]
            },
            "quick_lookup": {
                "en": ["find", "search", "show me", "lookup", "get"],
                "vi": ["tìm", "tìm kiếm", "có gì về", "cho tôi xem", "lấy"]
            },
            "comparison": {
                "en": ["compare", "difference", "versus", "vs", "contrast"],
                "vi": ["so sánh", "khác nhau", "khác biệt", "đối chiếu"]
            },
            "list_request": {
                "en": ["list", "all", "everything", "show all", "give me all"],
                "vi": ["danh sách", "tất cả", "mọi thứ", "liệt kê", "cho tôi tất cả"]
            }
        }
        
        query_lower = user_input.lower()
        intent_type = "quick_lookup"  # default
        
        # Check intent based on detected language
        for intent, lang_keywords in intent_keywords.items():
            keywords = lang_keywords.get(detected_language, [])
            if any(keyword in query_lower for keyword in keywords):
                intent_type = intent
                break
        
        print(f"Detected intent: {intent_type}")
        
        # Get search results
        if hasattr(semantic_search_service, 'smart_search'):
            print("Using smart_search method...")
            result = semantic_search_service.smart_search(user_id, user_input)
            search_results = result.get("search_results", [])
        else:
            print("Using search method...")
            search_results = semantic_search_service.search(user_id, user_input)
        
        print(f"Found {len(search_results)} initial results")

        print("🧩 Searching atoms...")
        atom_results = atom_service.search_atoms(user_id, user_input)
        print(f"Found {len(atom_results)} atom results")
        
        # NEW: Combine notes and atoms results
        combined_results = search_results + atom_results
        print(f"Total combined results: {len(combined_results)}")
        
        if not search_results:
            no_results_msg = get_localized_message("no_results", detected_language)
            suggestion_msg = get_localized_message("try_different_keywords", detected_language)
            
            return {
                "search_status": "no_results", 
                "structured_results": [],
                "formatted_notes": no_results_msg,
                "suggestion": suggestion_msg,
                "intent_detected": intent_type,
                "language": detected_language,
                "notes_count": len(search_results),
                "atoms_count": len(atom_results)
            }
        
        # ✅ SMART FILTERING: Chỉ lấy notes có relevance score cao + TOKEN LIMIT PROTECTION
        MIN_RELEVANCE_THRESHOLD = 0.4  # Chỉ lấy notes có score >= 0.4
        TOP_RESULTS_COUNT = 2  # ⭐ ALWAYS LIMIT TO 1 RESULT để tránh token limit
        MAX_CONTENT_LENGTH = 2000  # ⭐ LIMIT content length để tránh vượt token
        
        # Filter by relevance threshold
        relevant_results = []

        for res in combined_results:
            score = res.get("combined_score", res.get("relevance_score", res.get("score", 0))) 
            if score >= MIN_RELEVANCE_THRESHOLD:
                relevant_results.append(res)

        
        
        if not relevant_results:
            # Fallback: lấy top 1 result dù score thấp
            print(f"⚠️ No results above threshold {MIN_RELEVANCE_THRESHOLD}, taking top result")
            relevant_results = search_results[:1]
        
        # ALWAYS LIMIT TO 1 RESULT để tránh token overflow
        final_results = relevant_results[:TOP_RESULTS_COUNT]
        print(f"Selected {len(final_results)} most relevant results (token-safe)")
        
        structured_results = []
        formatted_notes = []
        
        for i, res in enumerate(final_results, 1):
            result_type = res.get("type", "note")

            if result_type == "atom":
                formatted_atom = atom_service.format_atom_for_display(res)
                formatted_notes.append(formatted_atom)

                structured_results.append({
                    "title": res.get("title", "Atom"),
                    "content": res.get("content", ""),
                    "display_content": res.get("content", ""),
                    "relevance_score": res.get("relevance_score", 0),
                    "atom_id": res.get("atom_id", ""),
                    "type": "atom",
                    "timestamp": datetime.now().isoformat()
                })
            else:
                # Handle note result (existing logic)
                title = res.get("title", "No Title")
                score = res.get("combined_score", res.get("score", 0))
                note_id = res.get("noteId", "unknown")

            
            
            print(f"=== PROCESSING RESULT {i} ===")
            print(f"Note ID: {note_id}")
            print(f"Title: {title}")
            print(f"Score: {score:.3f}")
            
            # Get content với token limit protection
            content = None
            if "content" in res:
                content = res["content"]
            elif "note" in res and isinstance(res["note"], dict):
                if "Content" in res["note"]:
                    content = res["note"]["Content"]
            elif note_id != "unknown":
                try:
                    from app.service_initializer import repo
                    full_note = repo.get_note_by_id(note_id, user_id)
                    if not full_note:
                        full_note = repo.get_note_by_id(note_id)
                    if full_note and "Content" in full_note:
                        content = full_note["Content"]
                except Exception as e:
                    print(f"DB fetch error: {e}")
            
            if not content:
                content = res.get("snippet", "No content available")
            
            # ⭐ APPLY TOKEN LIMIT PROTECTION
            if len(content) > MAX_CONTENT_LENGTH:
                print(f"⚠️ Content too long ({len(content)} chars), truncating to {MAX_CONTENT_LENGTH}")
                content = smart_truncate_content(content, max_length=MAX_CONTENT_LENGTH, language=detected_language)
            
            display_content = content  # Use (possibly truncated) content
            
            if content and len(content.strip()) > 0:
                structured_results.append({
                    "title": title,
                    "content": content,  # Full or truncated content
                    "display_content": display_content,  # Same as content
                    "relevance_score": score,
                    "note_id": note_id,
                    "timestamp": datetime.now().isoformat()
                })
                
                # Use full content for formatted output
                relevance_label = get_localized_message("relevance", detected_language)
                formatted_notes.append(f"📝 **{title}** ({relevance_label}: {score:.3f})\n{display_content}")
        
        if structured_results:
            formatted_content = "\n\n---\n\n".join(formatted_notes)
            success_msg = get_localized_message("found_results", detected_language, count=len(structured_results))
            
            return {
                "search_status": "success",
                "structured_results": structured_results,
                "formatted_notes": formatted_content,
                "query": user_input,
                "results_count": len(structured_results),
                "intent_detected": intent_type,
                "language": detected_language,
                "message": success_msg
            }
        else:
            no_relevant_msg = get_localized_message("no_relevant_results", detected_language)
            suggestion_msg = get_localized_message("try_specific_keywords", detected_language)
            
            return {
                "search_status": "no_results",
                "structured_results": [],
                "formatted_notes": no_relevant_msg,
                "suggestion": suggestion_msg,
                "intent_detected": intent_type,
                "language": detected_language
            }
        
    except Exception as e:
        print(f"Search tool error: {e}")
        import traceback
        traceback.print_exc()
        return {
            "search_status": "error",
            "error": str(e),
            "formatted_notes": f"Lỗi tìm kiếm: {str(e)}"
        }

@tool
def chitchat_tool(user_input: str, user_id: str = "default") -> dict:
    """Tool để trò chuyện xã giao, chào hỏi, cảm ơn."""
    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": "Bạn là trợ lý AI thân thiện, hãy trả lời cuộc trò chuyện xã giao một cách tự nhiên."},
            {"role": "user", "content": user_input}
        ]
    )
    return {"chitchat_result": response.choices[0].message.content}

@tool
def notes_by_date_tool(user_input: str, user_id: str = "default") -> dict:
    """
    🎯 Find notes created on specific dates or timeframes
    
    PRIORITY TOOL for date/time queries. Use this tool when user asks about:
    - "notes created yesterday", "notes from yesterday", "ghi chú hôm qua"
    - "notes created today", "today's notes", "ghi chú hôm nay"
    - "notes from last week", "tuần trước", "last week notes"
    - "notes from last month", "tháng trước", "last month notes"
    - "recent notes", "ghi chú gần đây"
    - Any queries with time indicators: yesterday, today, last week, recent, created, when, date, time
    
    Keywords: yesterday, today, last week, last month, recent, created, when, date, time, hôm qua, hôm nay, tuần trước, tháng trước
    """
    print(f"📅 [DEBUG] notes_by_date_tool called with input: '{user_input}'")
    
    try:
        from app.service_initializer import repo
        from datetime import datetime, timedelta
        import re
        
        # ✅ IMPROVED: Robust timeframe detection with debug logging
        user_input_lower = user_input.lower().strip()
        now = datetime.now()
        
        print(f"🔍 [DEBUG] Analyzing input: '{user_input_lower}'")
        print(f"🕐 [DEBUG] Current time: {now}")
        
        # ✅ Enhanced pattern matching with multilingual support
        timeframe = None
        start_date = None
        end_date = None
        
        # TODAY patterns
        today_patterns = ["today", "hôm nay", "ngày hôm nay", "today's notes", "notes today"]
        if any(pattern in user_input_lower for pattern in today_patterns):
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = now
            timeframe = "today"
            print(f"📅 [DEBUG] Detected: TODAY")
            
        # YESTERDAY patterns  
        elif any(pattern in user_input_lower for pattern in ["yesterday", "hôm qua", "ngày hôm qua", "yesterday's notes"]):
            # ✅ FIXED: Full day range for yesterday
            yesterday = now - timedelta(days=1)
            start_date = yesterday.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = yesterday.replace(hour=23, minute=59, second=59, microsecond=999999)
            timeframe = "yesterday"
            print(f"📅 [DEBUG] Detected: YESTERDAY")
            
        # LAST WEEK patterns
        elif any(pattern in user_input_lower for pattern in ["last week", "tuần trước", "tuần vừa rồi", "week ago", "this week", "tuần này"]):
            start_date = now - timedelta(days=7)
            end_date = now
            timeframe = "last_week"
            print(f"📅 [DEBUG] Detected: LAST WEEK")
            
        # LAST MONTH patterns
        elif any(pattern in user_input_lower for pattern in ["last month", "tháng trước", "tháng vừa rồi", "month ago", "this month", "tháng này"]):
            start_date = now - timedelta(days=30)
            end_date = now
            timeframe = "last_month"
            print(f"📅 [DEBUG] Detected: LAST MONTH")
            
        # RECENT patterns (default for date-related queries)
        elif any(pattern in user_input_lower for pattern in ["recent", "gần đây", "lately", "recent notes", "latest", "mới nhất"]):
            start_date = now - timedelta(days=7)
            end_date = now
            timeframe = "recent"
            print(f"📅 [DEBUG] Detected: RECENT")
            
        # ✅ SPECIFIC DATE patterns (bonus feature)
        elif re.search(r'\d{1,2}[-/]\d{1,2}[-/]\d{2,4}', user_input_lower):
            # Handle specific dates like "notes from 24/07/2024"
            try:
                date_match = re.search(r'(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})', user_input_lower)
                if date_match:
                    day, month, year = date_match.groups()
                    if len(year) == 2:
                        year = "20" + year
                    
                    specific_date = datetime(int(year), int(month), int(day))
                    start_date = specific_date.replace(hour=0, minute=0, second=0, microsecond=0)
                    end_date = specific_date.replace(hour=23, minute=59, second=59, microsecond=999999)
                    timeframe = f"specific_date_{specific_date.strftime('%Y-%m-%d')}"
                    print(f"📅 [DEBUG] Detected: SPECIFIC DATE - {specific_date.date()}")
            except Exception as e:
                print(f"⚠️ [DEBUG] Error parsing specific date: {e}")
                # Fallback to recent
                start_date = now - timedelta(days=7)
                end_date = now
                timeframe = "recent"
        
        # ✅ Fallback for any other date-related queries
        else:
            print(f"⚠️ [DEBUG] No specific timeframe detected, defaulting to recent (last 7 days)")
            start_date = now - timedelta(days=7)
            end_date = now
            timeframe = "recent"
        
        print(f"📅 [DEBUG] Final timeframe: {timeframe}")
        print(f"🗓️ [DEBUG] Date range: {start_date.strftime('%Y-%m-%d %H:%M:%S')} to {end_date.strftime('%Y-%m-%d %H:%M:%S')}")
        
        # ✅ Get all notes for user
        all_notes = repo.get_all_notes_by_user(user_id)
        print(f"📊 [DEBUG] Total notes found: {len(all_notes)}")
        
        if not all_notes:
            return {
                "notes_by_date_result": f"You don't have any notes yet. Create your first note!",
                "timeframe": timeframe,
                "found_notes": False,
                "note_count": 0
            }
        
        # ✅ IMPROVED: Better date filtering with multiple field support
        filtered_notes = []
        for note in all_notes:
            try:
                # ✅ Try multiple date field formats
                note_date = None
                date_fields = ["CreatedAt", "createdAt", "Timestamp", "timestamp", "created_at", "UpdatedAt"]
                
                for field in date_fields:
                    if field in note and note[field]:
                        try:
                            date_str = str(note[field])
                            
                            # ✅ Handle different date formats
                            if date_str.endswith('Z'):
                                date_str = date_str[:-1] + '+00:00'
                            elif '+' not in date_str and 'T' in date_str:
                                date_str = date_str + '+00:00'
                            
                            note_date = datetime.fromisoformat(date_str)
                            
                            # ✅ Convert to local timezone for comparison
                            if note_date.tzinfo:
                                note_date = note_date.replace(tzinfo=None)
                            
                            print(f"📅 [DEBUG] Note '{note.get('Title', 'Untitled')[:30]}...' created: {note_date}")
                            break
                            
                        except Exception as field_error:
                            print(f"⚠️ [DEBUG] Error parsing {field}: {field_error}")
                            continue
                
                if note_date:
                    print(f"🔍 [DEBUG] Checking if {note_date} is between {start_date} and {end_date}")
                    
                    if start_date <= note_date <= end_date:
                        print(f"✅ [DEBUG] Note matches timeframe!")
                        
                        content = note.get("Content", "")
                        # ✅ Clean HTML tags for preview
                        if content.startswith('<') and content.endswith('>'):
                            import re
                            content_preview = re.sub(r'<[^>]+>', '', content)
                        else:
                            content_preview = content
                        
                        # Truncate preview
                        if len(content_preview) > 200:
                            content_preview = content_preview[:200] + "..."
                        
                        filtered_notes.append({
                            "note": note,
                            "created_date": note_date,
                            "title": note.get("Title", "Untitled"),
                            "content_preview": content_preview,
                            "note_id": note.get("NoteId", ""),
                            "word_count": note.get("WordCount", 0)
                        })
                    else:
                        print(f"❌ [DEBUG] Note outside timeframe")
                else:
                    print(f"⚠️ [DEBUG] Could not parse date for note: {note.get('NoteId', 'unknown')}")
                        
            except Exception as e:
                print(f"❌ [DEBUG] Error processing note {note.get('NoteId', 'unknown')}: {e}")
                continue
        
        # ✅ Sort by date (newest first)
        filtered_notes.sort(key=lambda x: x["created_date"], reverse=True)
        
        print(f"📊 [DEBUG] Filtered notes count: {len(filtered_notes)}")
        
        if not filtered_notes:
            # ✅ Better no-results messages based on timeframe
            timeframe_messages = {
                "today": "No notes found for today. You have {total} total notes, but none were created today.",
                "yesterday": "No notes found for yesterday. You have {total} total notes, but none were created yesterday.",
                "last_week": "No notes found for the last week. You have {total} total notes, but none were created in the past 7 days.",
                "last_month": "No notes found for the last month. You have {total} total notes, but none were created in the past 30 days.",
                "recent": "No recent notes found. You have {total} total notes, but none were created in the past 7 days."
            }
            
            message_template = timeframe_messages.get(timeframe, "No notes found for the specified timeframe. You have {total} total notes.")
            no_results_message = message_template.format(total=len(all_notes))
            
            return {
                "notes_by_date_result": no_results_message,
                "timeframe": timeframe,
                "found_notes": False,
                "note_count": 0,
                "total_notes": len(all_notes),
                "date_range": f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}"
            }
        
        # ✅ Format response with better structure
        timeframe_display = {
            "today": "Today",
            "yesterday": "Yesterday", 
            "last_week": "Last Week",
            "last_month": "Last Month",
            "recent": "Recent"
        }
        
        if timeframe.startswith("specific_date_"):
            timeframe_display[timeframe] = timeframe.replace("specific_date_", "").replace("_", "/")
        
        display_name = timeframe_display.get(timeframe, timeframe.title())
        response_parts = [f"**Notes Created {display_name}:**\n"]
        
        # ✅ Show notes with enhanced formatting
        for i, note_info in enumerate(filtered_notes[:15], 1):  # Limit to 15 notes
            note = note_info["note"]
            created_date = note_info["created_date"].strftime("%Y-%m-%d %H:%M")
            title = note_info["title"]
            content_preview = note_info["content_preview"]
            word_count = note_info.get("word_count", 0)
            
            response_parts.append(f"**{i}. {title}**")
            response_parts.append(f"   📅 Created: {created_date}")
            
            if word_count and word_count > 0:
                response_parts.append(f"   📝 Preview ({word_count} words): {content_preview}")
            else:
                response_parts.append(f"   📝 Preview: {content_preview}")
            response_parts.append("")  # Empty line
        
        if len(filtered_notes) > 15:
            response_parts.append(f"... and {len(filtered_notes) - 15} more notes")
        
        # ✅ Add summary statistics
        response_parts.append(f"\n**📊 Summary:**")
        response_parts.append(f"- Total notes found: {len(filtered_notes)}")
        response_parts.append(f"- Date range: {start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}")
        response_parts.append(f"- Average words per note: {sum(note.get('word_count', 0) for note in filtered_notes) // len(filtered_notes) if filtered_notes else 0}")
        
        # ✅ Calculate time distribution
        if len(filtered_notes) > 1:
            dates = [note["created_date"].date() for note in filtered_notes]
            unique_dates = len(set(dates))
            response_parts.append(f"- Spread across {unique_dates} day(s)")
        
        final_response = "\n".join(response_parts)
        
        return {
            "notes_by_date_result": final_response,
            "timeframe": timeframe,
            "found_notes": True,
            "note_count": len(filtered_notes),
            "notes": filtered_notes[:5],  # Return first 5 for further processing
            "date_range": f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}",
            "total_notes_in_db": len(all_notes),
            "has_more": len(filtered_notes) > 15
        }
        
    except Exception as e:
        print(f"❌ [DEBUG] Error in notes by date tool: {e}")
        import traceback
        traceback.print_exc()
        
        return {
            "notes_by_date_result": f"Sorry, I couldn't search for notes from {timeframe}. Error: {str(e)}",
            "timeframe": timeframe if 'timeframe' in locals() else "unknown",
            "found_notes": False,
            "error": str(e)
        }

# ✅ HELPER FUNCTIONS for search tool
def smart_truncate_content(content: str, max_length: int = 300, language: str = "vi") -> str:
    """
    ✅ MULTILINGUAL: Smart truncation - cắt ở câu hoàn chỉnh theo ngôn ngữ
    """
    if len(content) <= max_length:
        return content
    
    # Truncate và tìm câu hoàn chỉnh gần nhất
    truncated = content[:max_length]
    
    # Tìm dấu kết thúc câu cuối cùng
    sentence_endings = ['.', '!', '?', '。', '！', '？']  # Include Asian punctuation
    sentence_end = -1
    
    for ending in sentence_endings:
        pos = truncated.rfind(ending)
        if pos > sentence_end:
            sentence_end = pos
    
    # Localized continuation message
    continuation_msg = get_localized_message("see_more", language)
    
    if sentence_end > max_length * 0.7:  # Nếu có câu hoàn chỉnh trong 70% đầu
        return truncated[:sentence_end + 1] + f"\n\n{continuation_msg}"
    else:
        # Fallback: cắt ở từ hoàn chỉnh
        last_space = truncated.rfind(' ')
        if last_space > max_length * 0.8:
            return truncated[:last_space] + f"...\n\n{continuation_msg}"
        else:
            return truncated + f"...\n\n{continuation_msg}"

def detect_language(text: str) -> str:
    """
    ✅ SIMPLE LANGUAGE DETECTION: Detect Vietnamese vs English
    """
    vietnamese_chars = ['à', 'á', 'ả', 'ã', 'ạ', 'ă', 'ằ', 'ắ', 'ẳ', 'ẵ', 'ặ', 
                       'â', 'ầ', 'ấ', 'ẩ', 'ẫ', 'ậ', 'è', 'é', 'ẻ', 'ẽ', 'ẹ', 
                       'ê', 'ề', 'ế', 'ể', 'ễ', 'ệ', 'ì', 'í', 'ỉ', 'ĩ', 'ị',
                       'ò', 'ó', 'ỏ', 'õ', 'ọ', 'ô', 'ồ', 'ố', 'ổ', 'ỗ', 'ộ',
                       'ơ', 'ờ', 'ớ', 'ở', 'ỡ', 'ợ', 'ù', 'ú', 'ủ', 'ũ', 'ụ',
                       'ư', 'ừ', 'ứ', 'ử', 'ữ', 'ự', 'ỳ', 'ý', 'ỷ', 'ỹ', 'ỵ', 'đ']
    
    vietnamese_words = ['của', 'và', 'là', 'có', 'trong', 'với', 'về', 'cho', 'tôi', 'bạn', 
                       'này', 'đó', 'được', 'sẽ', 'đã', 'khi', 'nếu', 'để', 'từ', 'đến',
                       'thông tin', 'chi tiết', 'giải thích', 'tìm kiếm', 'ghi chú']
    
    text_lower = text.lower()
    
    # Check for Vietnamese diacritics
    vietnamese_char_count = sum(1 for char in text_lower if char in vietnamese_chars)
    if vietnamese_char_count > 0:
        return "vi"
    
    # Check for Vietnamese words
    vietnamese_word_count = sum(1 for word in vietnamese_words if word in text_lower)
    if vietnamese_word_count > 0:
        return "vi"
    
    # Default to English if no Vietnamese indicators
    return "en"

def get_localized_message(key: str, language: str, **kwargs) -> str:
    """
    ✅ LOCALIZED MESSAGES: Get appropriate message based on language
    """
    messages = {
        "no_results": {
            "en": "No related notes found in your database.",
            "vi": "Không tìm thấy ghi chú liên quan trong database."
        },
        "try_different_keywords": {
            "en": "Try different keywords or research new topics.",
            "vi": "Thử từ khóa khác hoặc nghiên cứu chủ đề mới."
        },
        "found_results": {
            "en": f"Found {kwargs.get('count', 0)} most relevant note(s) (threshold: 0.6).",
            "vi": f"Tìm thấy {kwargs.get('count', 0)} ghi chú liên quan nhất (threshold: 0.6)."
        },
        "no_relevant_results": {
            "en": "No sufficiently relevant notes found.",
            "vi": "Không tìm thấy ghi chú đủ liên quan."
        },
        "try_specific_keywords": {
            "en": "Try more specific keywords or create new notes about this topic.",
            "vi": "Thử từ khóa cụ thể hơn hoặc tạo ghi chú mới về chủ đề này."
        },
        "relevance": {
            "en": "Relevance",
            "vi": "Relevance"
        },
        "see_more": {
            "en": "[... see more in full note]",
            "vi": "[... xem thêm trong ghi chú đầy đủ]"
        }
    }
    
    return messages.get(key, {}).get(language, messages.get(key, {}).get("en", f"Missing translation: {key}"))


# ✅ UPDATED: Include ALL tools including Atom Learning Tools
ALL_TOOLS = [
    research_tool,
    note_quality_tool, 
    summarize_tool,
    examples_tool,
    search_tool,
    chitchat_tool,
    conversation_history_tool,
    notes_by_date_tool,
    get_all_notes_tool,
    smart_note_creator_tool, 
]