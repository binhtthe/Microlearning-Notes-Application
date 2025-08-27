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
    
    from app.agent.user_context import get_current_user_id
    actual_user_id = get_current_user_id()
    
    print(f"📚 Getting ALL notes for user: {actual_user_id}")
    print(f"🔍 [DEBUG] Tool param user_id: {user_id}")
    print(f"🔍 [DEBUG] Global context user_id: {actual_user_id}")
    
    try:
        from app.service_initializer import repo
        
        # Get ALL notes without filtering
        all_notes = repo.get_all_notes_by_user(actual_user_id)
        print(f"📅 [DEBUG] Retrieved {len(all_notes)} notes from repo")
        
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

@tool
def create_note_action_tool(suggestion_data: str, user_id: str = "default") -> dict:
    """📝 Create note from smart suggestion data

    Accepts either a JSON string or a Python dict for suggestion_data.
    """
    try:
        import json
        # Be robust to both dict and JSON string inputs
        if isinstance(suggestion_data, dict):
            data = suggestion_data
        else:
            data = json.loads(suggestion_data)
        
        print(f"📝 Creating note from suggestion for user: {user_id}")
        print(f"📝 Note title: {data.get('title', 'Unknown')[:50]}...")
        
        content = data.get("content", "")
        title = data.get("title", "Research Note")
        
        if len(content) < 20:
            return {
                "note_creation_result": "❌ **Content too short** to create a meaningful note (minimum 20 characters required)",
                "action_completed": False
            }
        
        # Call function to create note (without atom extraction)
        result = create_note_and_extract_atoms(
            content=content,
            title=title,
            user_id=user_id
        )
        
        if result.get("action_completed"):
            note_id = result.get("note_id", "")
            atoms_count = result.get("atoms_count", 0)

            follow_up_suggestions = [
                {
                    "text": "🧩 Extract Atoms from this Note",
                    "action": "extract_atoms",
                    "icon": "🧩",
                    "data": {
                        "content": content,
                        "note_id": note_id,
                        "source": "created_note"
                    }
                },
                {
                    "text": "📖 View Note Details",
                    "action": "show_note_details", 
                    "icon": "📖",
                    "data": {
                        "note_id": note_id,
                        "title": title,
                        "content_length": len(content)
                    }
                }
            ]
            
            return {
                "note_creation_result": f"✅ **Note Created Successfully!**\n\n📝 **Title:** {title}\n📄 **Content Length:** {len(content)} characters\n\n✨ Your research has been saved for future reference!",
                "action_completed": True,
                "note_id": note_id,
                "content_length": len(content),
                "follow_up_suggestions": follow_up_suggestions
            }
        else:
            follow_up_suggestions = [
                {
                    "text": "🔄 Retry Note Creation",
                    "action": "create_note",
                    "icon": "🔄",
                    "data": {
                        "content": content,
                        "title": title
                    }
                }               
            ]
            return {
                "note_creation_result": f"❌ **Failed to create note:**\n\n{result.get('result', 'Unknown error occurred')}",
                "action_completed": False,
                "follow_up_suggestions": follow_up_suggestions
            }
            
    except json.JSONDecodeError:
        return {
            "note_creation_result": "❌ **Error:** Invalid suggestion data format",
            "action_completed": False
        }
    except Exception as e:
        print(f"❌ Create note action error: {e}")
        return {
            "note_creation_result": f"❌ **Error creating note:** {str(e)}",
            "action_completed": False
        }

@tool
def extract_atoms_action_tool(suggestion_data: str, user_id: str = "default") -> dict:
    """🧩 Extract atoms from suggestion data and auto-save

    Accepts either a JSON string or a Python dict for suggestion_data.
    """
    try:
        import json
        import requests
        
        # Be robust to both dict and JSON string inputs
        if isinstance(suggestion_data, dict):
            data = suggestion_data
        else:
            data = json.loads(suggestion_data)
        content = data.get("content", "")
        
        print(f"🧩 Extracting atoms for user: {user_id}")
        print(f"🧩 Content length: {len(content)} characters")
        
        if len(content) < 50:
            return {
                "atoms_extraction_result": "❌ **Content too short** for meaningful atom extraction\n\nMinimum 50 characters required to extract knowledge atoms.",
                "action_completed": False
            }
        
        # Limit content length to prevent timeout
        if len(content) > 3000:
            content = content[:3000] + "\n\n[Content truncated for optimal processing]"
            print(f"⚠️ Content truncated to 3000 characters for processing")
        
        extract_payload = {
            "userId": user_id,
            "content": content,
            "chunkSize": 250,
            "chunkOverlap": 50
        }
        
        print(f"🔄 Calling atoms extraction API...")
        
        response = requests.post(
            "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/atoms/extract",
            json=extract_payload,
            timeout=35
        )
        
        if response.status_code in [200, 201]:
            extract_data = response.json()
            atoms_count = len(extract_data.get("extractedAtoms", []))
            extracted_atoms = extract_data.get("extractedAtoms", [])
            
            print(f"✅ Successfully extracted {atoms_count} atoms")
            
            # Format atoms preview (first 3 atoms)
            atoms_preview = ""
            if extracted_atoms:
                atoms_preview = "\n\n🔍 **Sample Extracted Atoms:**\n"
                for i, atom in enumerate(extracted_atoms[:3], 1):
                    atom_content = atom.get("content", "")[:100]
                    atoms_preview += f"{i}. {atom_content}...\n"
                
                if len(extracted_atoms) > 3:
                    atoms_preview += f"   ... and {len(extracted_atoms) - 3} more atoms\n"
            follow_up_suggestions = [
                {
                    "text": "📖 View Extracted Atoms",
                    "action": "view_atoms",
                    "icon": "📖",
                    "data": {
                        "atoms_count": atoms_count,
                        "content_processed": len(content)
                    }
                }
            ]
            
            return {
                "atoms_extraction_result": f"✅ **Knowledge Atoms Extracted & Saved!**\n\n🧩 **{atoms_count} atoms** successfully extracted and saved to your knowledge base.\n\n💡 **What atoms contain:**\n- Key concepts and definitions\n- Important relationships\n- Structured knowledge chunks\n- Contextual information{atoms_preview}\n\n🚀 These atoms are now ready for future learning and knowledge connections!",
                "action_completed": True,
                "atoms_count": atoms_count,
                "content_processed": len(content)
            }
        else:
            error_msg = f"API returned status {response.status_code}"
            try:
                error_data = response.json()
                if "message" in error_data:
                    error_msg = error_data["message"]
            except:
                pass
                
            return {
                "atoms_extraction_result": f"❌ **Extraction failed**\n\nServer error: {error_msg}\n\nPlease try again in a few moments, or contact support if the issue persists.",
                "action_completed": False
            }
            
    except requests.Timeout:
        return {
            "atoms_extraction_result": "⏰ **Processing timeout**\n\nThe extraction took too long (>25 seconds). This usually happens with very complex content.\n\n💡 **Try:**\n- Breaking content into smaller parts\n- Using shorter research queries\n- Trying again in a few minutes",
            "action_completed": False
        }
    except json.JSONDecodeError:
        return {
            "atoms_extraction_result": "❌ **Error:** Invalid suggestion data format",
            "action_completed": False
        }
    except Exception as e:
        print(f"❌ Extract atoms action error: {e}")
        return {
            "atoms_extraction_result": f"❌ **Error during extraction:** {str(e)}",
            "action_completed": False
        }

@tool
def show_details_action_tool(suggestion_data: str, user_id: str = "default") -> dict:
    """📖 Generate detailed analysis and breakdown of research content

    Accepts either a JSON string or a Python dict for suggestion_data.
    """
    try:
        import json
        from openai import OpenAI
        from app.config import OPENAI_API_KEY
        
        # Be robust to both dict and JSON string inputs
        if isinstance(suggestion_data, dict):
            data = suggestion_data
        else:
            data = json.loads(suggestion_data)
        content = data.get("content", "")
        title = data.get("title", "Research Analysis")
        original_query = data.get("original_query", "research topic")
        
        print(f"📖 Generating detailed analysis for user: {user_id}")
        print(f"📖 Original query: {original_query}")
        
        if len(content) < 50:
            return {
                "show_details_result": "❌ **Content too short** for detailed analysis\n\nNeed more substantial content to generate meaningful insights.",
                "action_completed": False
            }
        
        client = OpenAI(api_key=OPENAI_API_KEY)
        
        # Create detailed analysis prompt
        analysis_prompt = f"""You are an expert analyst. Based on this research content about "{original_query}", create a comprehensive, structured breakdown.

Original Research Content:
{content[:2000]}

Please provide a detailed analysis in this exact format:

📊 **Detailed Analysis: {original_query}**

🎯 **Key Findings:**
[3-4 main findings with explanations]

🔍 **In-Depth Insights:**
[Deeper analysis and context that wasn't in the original summary]

💡 **Important Concepts:**
[Key terms and definitions with explanations]

🏗️ **Structure & Components:**
[Break down the main components or aspects]

💼 **Practical Applications:**
[Real-world uses and implications]

🔗 **Related Areas:**
[Connected topics and interdisciplinary connections]

📚 **Further Learning:**
[What to study next, questions to explore]

⚖️ **Considerations:**
[Limitations, trade-offs, or important caveats]

Make it educational, comprehensive, and well-structured. Use specific examples where possible."""

        print(f"🔄 Generating detailed analysis with OpenAI...")
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are an expert research analyst who creates comprehensive, educational breakdowns of topics. Always format your response with clear sections using the exact format requested."},
                {"role": "user", "content": analysis_prompt}
            ],
            max_tokens=1500,
            temperature=0.3
        )
        
        detailed_analysis = response.choices[0].message.content
        
        print(f"✅ Generated detailed analysis ({len(detailed_analysis)} characters)")
        
        return {
            "show_details_result": detailed_analysis,
            "action_completed": True,
            "analysis_length": len(detailed_analysis),
            "original_query": original_query
        }
        
    except json.JSONDecodeError:
        return {
            "show_details_result": "❌ **Error:** Invalid suggestion data format",
            "action_completed": False
        }
    except Exception as e:
        print(f"❌ Show details action error: {e}")
        return {
            "show_details_result": f"❌ **Error generating detailed analysis:** {str(e)}\n\nPlease try again or contact support if the issue persists.",
            "action_completed": False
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
    
    print(f"🔍 Research result keys: {list(result.keys())}")
    print(f"📝 Research result content: '{result.get('research_result', 'NO RESULT')}'")
    print(f"📏 Research result length: {len(result.get('research_result', ''))}")
    print(f"🎯 Search intent: {result.get('search_intent', 'NO INTENT')}")
    print(f"❌ Has error: {bool(result.get('error'))}")
    # Log để debug
    
    has_result = bool(result.get("research_result"))
    no_error = not result.get("error")
    long_enough = len(result.get("research_result", "")) > 100
    correct_intent = result.get("search_intent") in ["external", "hybrid"]
    
    print(f"🧮 Suggestion conditions:")
    print(f"   - Has result: {has_result}")
    print(f"   - No error: {no_error}")
    print(f"   - Long enough (>100): {long_enough}")
    print(f"   - Correct intent: {correct_intent}")
    print(f"   - SHOULD CREATE: {all([has_result, no_error, long_enough, correct_intent])}")

    if (
       result.get("research_result") and 
       not result.get("error") and 
       len(result.get("research_result", "")) > 100 and
       result.get("search_intent") in ["external", "hybrid"]
       ):
    
        print(f"🎯 Adding smart suggestions for research result")
        
        # Generate title from user input
        title = f"Research: {user_input[:50]}..." if len(user_input) > 50 else f"Research: {user_input}"
        
        result["smart_suggestions"] = [
            {
                "text": "📝 Create Note from Research",
                "action": "create_note",
                "icon": "📝",
                "data": {
                    "content": result["research_result"],
                    "title": title
                }
            },
            {
                "text": "🧩 Extract & Save Atoms", 
                "action": "extract_atoms",
                "icon": "🧩",
                "data": {
                    "content": result["research_result"][:3000] if len(result["research_result"]) > 3000 else result["research_result"]  # Limit content length
                }
            },
            {
                "text": "📖 Show Detailed Analysis",
                "action": "show_details", 
                "icon": "📖",
                "data": {
                    "content": result["research_result"],
                    "title": title,
                    "original_query": user_input
                }
            }
        ]
        
        result["requires_user_input"] = True  # Signal that user can choose actions
        print(f"✅ Added {len(result['smart_suggestions'])} smart suggestions")
    
    # Fallback: if research_result is missing/too short or contains "limited information", answer directly
    try:
        rr = result.get("research_result", "") or ""
        minimal = (not rr) or len(rr) < 40
        limited_phrase = "limited information"
        contains_limited = limited_phrase in rr.lower()
        if minimal or contains_limited:
            from openai import OpenAI
            from app.config import OPENAI_API_KEY
            client = OpenAI(api_key=OPENAI_API_KEY)
            completion = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": "Bạn là trợ lý ngắn gọn, trả lời trực tiếp và đúng ngôn ngữ của người dùng."},
                    {"role": "user", "content": user_input},
                ],
                max_tokens=150,
                temperature=0.0,
            )
            direct_answer = completion.choices[0].message.content
            result["research_result"] = direct_answer
            result.pop("error", None)
    except Exception:
        pass

    # Ensure final text matches user's language (basic heuristic)
    try:
        ui_lower = (user_input or "").lower()
        is_vietnamese = any(token in ui_lower for token in [
            "là gì", "như thế nào", "tại sao", "vì sao", "chuyển về tiếng việt", "tiếng việt", "hãy", "giải thích"
        ]) or (
            any(ord(ch) > 127 for ch in user_input)
        )

        if is_vietnamese and result.get("research_result"):
            # Lightweight localization: prepend Vietnamese header to guide frontend/LLM display
            result["research_result"] = (
                + result["research_result"]
            )
    except Exception:
        pass

    return result



@tool
def note_quality_tool(user_input: str, user_id: str = "default") -> dict:
    """Tool để đánh giá chất lượng ghi chú theo 5 tiêu chí"""
    return note_quality_agent(user_input, user_id)

@tool
def summarize_tool(user_input: str, user_id: str = "default") -> dict:
    """Tool để tóm tắt nội dung ngắn gọn và đầy đủ ý chính."""
    print(f"📋 SUMMARIZE_TOOL CALLED with input: {user_input}")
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
    print(f"💡 EXAMPLES_TOOL CALLED with input: {user_input}")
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
    🎯 Find notes created on specific dates - CLEAN SIMPLE OUTPUT
    Use this tool when user asks about notes by date/time
    """
    print(f"📅 [DEBUG] notes_by_date_tool called with: '{user_input}'")
    
    try:
        from app.service_initializer import repo
        from datetime import datetime, timedelta
        from decimal import Decimal
        import re
        
        # ✅ Timeframe detection
        user_input_lower = user_input.lower().strip()
        now = datetime.now()
        
        print(f"🔍 [DEBUG] Analyzing: '{user_input_lower}'")
        
        # Simple timeframe detection
        if "yesterday" in user_input_lower or "hôm qua" in user_input_lower:
            yesterday = now - timedelta(days=1)
            start_date = yesterday.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = yesterday.replace(hour=23, minute=59, second=59, microsecond=999999)
            timeframe = "yesterday"
            print(f"📅 [DEBUG] Detected: YESTERDAY")
            
        elif "today" in user_input_lower or "hôm nay" in user_input_lower:
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = now
            timeframe = "today"
            print(f"📅 [DEBUG] Detected: TODAY")
            
        elif any(word in user_input_lower for word in ["last week", "tuần trước", "week"]):
            start_date = now - timedelta(days=7)
            end_date = now
            timeframe = "last_week"
            print(f"📅 [DEBUG] Detected: LAST WEEK")
            
        else:
            # Default to recent
            start_date = now - timedelta(days=7)
            end_date = now
            timeframe = "recent"
            print(f"📅 [DEBUG] Default: RECENT")
        
        print(f"🗓️ [DEBUG] Date range: {start_date.date()} to {end_date.date()}")
        
        # Get notes
        all_notes = repo.get_all_notes_by_user(user_id)
        print(f"📅 [DEBUG] Retrieved {len(all_notes)} notes from repo")
        print(f"📊 [DEBUG] Total notes: {len(all_notes)}")
        
        if not all_notes:
            return {
                "notes_by_date_result": "You don't have any notes yet.",
                "timeframe": timeframe,
                "found_notes": False,
                "note_count": 0
            }
        
        # ✅ CLEAN: Extract only essential info
        def extract_clean_note_info(note, note_date):
            """Extract only essential info for display"""
            return {
                "title": note.get("Title", "Untitled"),
                "created_date": note_date,
                "note_id": note.get("NoteId", ""),
                "word_count": int(note.get("WordCount", 0)) if note.get("WordCount") else 0,
                "content_preview": clean_content_preview(note.get("Content", ""))
            }
        
        def clean_content_preview(content):
            """Clean and truncate content for preview"""
            if not content:
                return "No content"
            
            # Remove HTML tags
            if content.startswith('<') and content.endswith('>'):
                import re
                content = re.sub(r'<[^>]+>', '', content)
            
            # Truncate
            if len(content) > 150:
                return content[:150] + "..."
            return content
        
        # Filter notes by date
        filtered_notes = []
        for note in all_notes:
            try:
                # Try to get creation date
                note_date = None
                for field in ["CreatedAt", "createdAt"]:
                    if field in note and note[field]:
                        try:
                            date_str = str(note[field])
                            if date_str.endswith('Z'):
                                date_str = date_str[:-1] + '+00:00'
                            note_date = datetime.fromisoformat(date_str)
                            if note_date.tzinfo:
                                note_date = note_date.replace(tzinfo=None)
                            break
                        except:
                            continue
                
                if note_date and start_date <= note_date <= end_date:
                    # ✅ CLEAN: Only essential info
                    clean_info = extract_clean_note_info(note, note_date)
                    filtered_notes.append(clean_info)
                    print(f"✅ [DEBUG] Added: {clean_info['title'][:30]}...")
                        
            except Exception as e:
                print(f"❌ [DEBUG] Error processing note: {e}")
                continue
        
        # Sort by date (newest first)
        filtered_notes.sort(key=lambda x: x["created_date"], reverse=True)
        print(f"📊 [DEBUG] Filtered notes: {len(filtered_notes)}")
        
        if not filtered_notes:
            timeframe_msg = {
                "today": "No notes created today.",
                "yesterday": "No notes created yesterday.", 
                "last_week": "No notes from last week.",
                "recent": "No recent notes found."
            }
            return {
                "notes_by_date_result": timeframe_msg.get(timeframe, "No notes found for this timeframe."),
                "timeframe": timeframe,
                "found_notes": False,
                "note_count": 0
            }
        
        # ✅ CLEAN FORMAT: Simple, readable output
        timeframe_display = {
            "today": "Today",
            "yesterday": "Yesterday", 
            "last_week": "Last Week",
            "recent": "Recent"
        }
        
        display_name = timeframe_display.get(timeframe, timeframe.title())
        
        # Simple format
        response_parts = [f"**Notes Created {display_name}:**\n"]
        
        for i, note_info in enumerate(filtered_notes[:10], 1):  # Limit to 10
            title = note_info["title"]
            created_date = note_info["created_date"].strftime("%Y-%m-%d")
            content_preview = note_info["content_preview"]
            word_count = note_info["word_count"]
            
            response_parts.append(f"**{i}. {title}**")
            response_parts.append(f"   📅 {created_date}")
            
            if word_count > 0:
                response_parts.append(f"   📝 {content_preview} ({word_count} words)")
            else:
                response_parts.append(f"   📝 {content_preview}")
            response_parts.append("")  # Empty line
        
        if len(filtered_notes) > 10:
            response_parts.append(f"... and {len(filtered_notes) - 10} more notes")
        
        # Simple summary
        response_parts.append(f"\n**Total:** {len(filtered_notes)} notes found")
        
        final_response = "\n".join(response_parts)
        
        # ✅ CLEAN RETURN: Only essential data
        return {
            "notes_by_date_result": final_response,
            "timeframe": timeframe,
            "found_notes": True,
            "note_count": len(filtered_notes)
        }
        
    except Exception as e:
        print(f"❌ [DEBUG] Error: {e}")
        return {
            "notes_by_date_result": f"Sorry, couldn't search for notes. Error: {str(e)}",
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


@tool
def get_all_atoms_tool(user_input: str, user_id: str = "default") -> dict:
    """
    🧩 Get ALL atoms from user's database
    Use when user asks for "all atoms", "tất cả atoms", "show all my atoms", "list all atoms"
    """
    
    from app.agent.user_context import get_current_user_id
    actual_user_id = get_current_user_id()
    
    print(f"🧩 Getting ALL atoms for user: {actual_user_id}")
    print(f"🔍 [DEBUG] Tool param user_id: {user_id}")
    print(f"🔍 [DEBUG] Global context user_id: {actual_user_id}")
    
    try:
        from app.service_initializer import atom_service
        
        # Get ALL atoms without filtering
        all_atoms = atom_service.get_user_atoms(actual_user_id)
        print(f"🧩 [DEBUG] Retrieved {len(all_atoms)} atoms from service")
        
        if not all_atoms:
            return {
                "all_atoms_result": "🧩 You don't have any atoms yet. Create your first atoms by extracting knowledge from notes!",
                "atoms_count": 0,
                "found_atoms": False
            }
        
        print(f"✅ Found {len(all_atoms)} total atoms")
        
        # Format all atoms
        response_parts = [f"🧩 **All Your Atoms ({len(all_atoms)} total):**\n"]
        
        # Group by type if available
        atoms_by_type = {}
        for atom in all_atoms:
            atom_type = atom.get("Type", atom.get("type", "concept"))
            if atom_type not in atoms_by_type:
                atoms_by_type[atom_type] = []
            atoms_by_type[atom_type].append(atom)
        
        for atom_type, atoms in atoms_by_type.items():
            response_parts.append(f"**{atom_type.title()} ({len(atoms)}):**")
            
            for i, atom in enumerate(atoms[:5], 1):  # Show first 5 per type
                title = atom.get("Title", atom.get("title", f"Atom {i}"))
                content = atom.get("Content", atom.get("content", ""))
                created_at = atom.get("CreatedAt", atom.get("createdAt", "Unknown date"))
                
                # Content preview
                content_preview = content[:100] + "..." if len(content) > 100 else content
                
                atom_info = f"   {i}. **{title}**\n"
                atom_info += f"      📝 {content_preview}\n"
                atom_info += f"      📅 {created_at[:10] if created_at != 'Unknown date' else created_at}\n"
                
                response_parts.append(atom_info)
            
            if len(atoms) > 5:
                response_parts.append(f"   ... and {len(atoms) - 5} more {atom_type} atoms\n")
        
        # Add summary
        response_parts.append(f"\n**📊 Summary:**")
        response_parts.append(f"- Total Atoms: {len(all_atoms)}")
        response_parts.append(f"- Types: {', '.join(atoms_by_type.keys())}")
        response_parts.append(f"- Ready for knowledge connections!")
        
        final_response = "\n".join(response_parts)
        
        return {
            "all_atoms_result": final_response,
            "atoms_count": len(all_atoms),
            "found_atoms": True,
            "atoms_by_type": {k: len(v) for k, v in atoms_by_type.items()},
            "total_atoms": len(all_atoms)
        }
        
    except Exception as e:
        print(f"❌ Error getting all atoms: {e}")
        return {
            "all_atoms_result": f"Sorry, I couldn't retrieve your atoms. Error: {str(e)}",
            "atoms_count": 0,
            "found_atoms": False
        }

@tool
def atoms_by_date_tool(user_input: str, user_id: str = "default") -> dict:
    """
    🧩 Find atoms created on specific dates
    Use when user asks about atoms by date/time: "atoms yesterday", "hôm qua tôi tạo atoms gì", "atoms from last week"
    """
    print(f"🧩 [DEBUG] atoms_by_date_tool called with: '{user_input}'")
    
    try:
        from app.service_initializer import atom_service
        from app.agent.user_context import get_current_user_id
        from datetime import datetime, timedelta
        
        actual_user_id = get_current_user_id()
        
        # ✅ Timeframe detection (same logic as notes_by_date_tool)
        user_input_lower = user_input.lower().strip()
        now = datetime.now()
        
        print(f"🔍 [DEBUG] Analyzing atoms query: '{user_input_lower}'")
        
        # Simple timeframe detection
        if "yesterday" in user_input_lower or "hôm qua" in user_input_lower:
            yesterday = now - timedelta(days=1)
            start_date = yesterday.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = yesterday.replace(hour=23, minute=59, second=59, microsecond=999999)
            timeframe = "yesterday"
            print(f"🧩 [DEBUG] Detected: YESTERDAY for atoms")
            
        elif "today" in user_input_lower or "hôm nay" in user_input_lower:
            start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
            end_date = now
            timeframe = "today"
            print(f"🧩 [DEBUG] Detected: TODAY for atoms")
            
        elif any(word in user_input_lower for word in ["last week", "tuần trước", "week"]):
            start_date = now - timedelta(days=7)
            end_date = now
            timeframe = "last_week"
            print(f"🧩 [DEBUG] Detected: LAST WEEK for atoms")
            
        else:
            # Default to recent
            start_date = now - timedelta(days=7)
            end_date = now
            timeframe = "recent"
            print(f"🧩 [DEBUG] Default: RECENT for atoms")
        
        print(f"🗓️ [DEBUG] Atoms date range: {start_date.date()} to {end_date.date()}")
        
        # Get all user atoms
        all_atoms = atom_service.get_user_atoms(actual_user_id)
        print(f"🧩 [DEBUG] Retrieved {len(all_atoms)} total atoms")
        
        if not all_atoms:
            return {
                "atoms_by_date_result": "You don't have any atoms yet.",
                "timeframe": timeframe,
                "found_atoms": False,
                "atoms_count": 0
            }
        
        # Filter atoms by date
        filtered_atoms = []
        for atom in all_atoms:
            try:
                # Try to get creation date
                atom_date = None
                for field in ["CreatedAt", "createdAt"]:
                    if field in atom and atom[field]:
                        try:
                            date_str = str(atom[field])
                            if date_str.endswith('Z'):
                                date_str = date_str[:-1] + '+00:00'
                            atom_date = datetime.fromisoformat(date_str)
                            if atom_date.tzinfo:
                                atom_date = atom_date.replace(tzinfo=None)
                            break
                        except:
                            continue
                
                if atom_date and start_date <= atom_date <= end_date:
                    filtered_atoms.append({
                        "title": atom.get("Title", atom.get("title", "Untitled Atom")),
                        "content": atom.get("Content", atom.get("content", "")),
                        "created_date": atom_date,
                        "atom_id": atom.get("AtomId", atom.get("atomId", "")),
                        "type": atom.get("Type", atom.get("type", "concept"))
                    })
                    print(f"✅ [DEBUG] Added atom: {atom.get('Title', 'No title')[:30]}...")
                        
            except Exception as e:
                print(f"❌ [DEBUG] Error processing atom: {e}")
                continue
        
        # Sort by date (newest first)
        filtered_atoms.sort(key=lambda x: x["created_date"], reverse=True)
        print(f"📊 [DEBUG] Filtered atoms: {len(filtered_atoms)}")
        
        if not filtered_atoms:
            timeframe_msg = {
                "today": "No atoms created today.",
                "yesterday": "No atoms created yesterday.", 
                "last_week": "No atoms from last week.",
                "recent": "No recent atoms found."
            }
            return {
                "atoms_by_date_result": timeframe_msg.get(timeframe, "No atoms found for this timeframe."),
                "timeframe": timeframe,
                "found_atoms": False,
                "atoms_count": 0
            }
        
        # Format response
        timeframe_display = {
            "today": "Today",
            "yesterday": "Yesterday", 
            "last_week": "Last Week",
            "recent": "Recent"
        }
        
        display_name = timeframe_display.get(timeframe, timeframe.title())
        
        # Simple format
        response_parts = [f"🧩 **Atoms Created {display_name}:**\n"]
        
        for i, atom_info in enumerate(filtered_atoms[:10], 1):  # Limit to 10
            title = atom_info["title"]
            content = atom_info["content"]
            created_date = atom_info["created_date"].strftime("%Y-%m-%d")
            atom_type = atom_info["type"]
            
            # Content preview
            content_preview = content[:150] + "..." if len(content) > 150 else content
            
            response_parts.append(f"**{i}. {title}** ({atom_type})")
            response_parts.append(f"   📅 {created_date}")
            response_parts.append(f"   📝 {content_preview}")
            response_parts.append("")  # Empty line
        
        if len(filtered_atoms) > 10:
            response_parts.append(f"... and {len(filtered_atoms) - 10} more atoms")
        
        # Simple summary
        response_parts.append(f"\n**Total:** {len(filtered_atoms)} atoms found")
        
        final_response = "\n".join(response_parts)
        
        return {
            "atoms_by_date_result": final_response,
            "timeframe": timeframe,
            "found_atoms": True,
            "atoms_count": len(filtered_atoms)
        }
        
    except Exception as e:
        print(f"❌ [DEBUG] Atoms by date error: {e}")
        return {
            "atoms_by_date_result": f"Sorry, couldn't search for atoms. Error: {str(e)}",
            "timeframe": timeframe if 'timeframe' in locals() else "unknown",
            "found_atoms": False,
            "error": str(e)
        }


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
    create_note_action_tool,      # ✅ NEW
    extract_atoms_action_tool,    # ✅ NEW
    show_details_action_tool,
    get_all_atoms_tool,        # ✅ NEW: Add this
    atoms_by_date_tool,
]