# app/agent/research_agent.py - IMPROVED VERSION với Show More/Less & Summarized Content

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
    ✅ ENHANCED: Handle approval responses với show more/less functionality
    """
    action = approval_data.get("action", user_choice.lower())
    research_content = approval_data.get("full_research_content", "")
    query = approval_data.get("query", "")
    user_id = approval_data.get("user_id", "default")
    
    print(f"🔄 Processing approval response: {user_choice} (Action: {action})")
    
    # ✅ NEW: Handle show more content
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
    
    # ✅ NEW: Handle show less content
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
    
    # ✅ EXISTING HANDLERS (unchanged)
    elif action == "create_note_and_extract" or user_choice.lower() in ["yes", "y", "đồng ý"]:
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
        return process_custom_modification_request(user_choice, research_content, query, user_id)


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
            timeout=90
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
            timeout=90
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
                    timeout=90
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
- Note ID: {created_note_id}

🧩 **Atoms Extracted Successfully** 
- {atoms_count} knowledge atoms extracted
- Atoms saved to database successfully

🎯 **What's Next?**
You can now:
- Review the note in your knowledge base
- Start learning with the extracted atoms
- Ask me questions about this topic for deeper understanding""",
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
    Process custom modification requests from user (unchanged)
    """
    try:
        content_for_processing = original_content[:2000] if len(original_content) > 2000 else original_content
        
        modification_prompt = f"""
Original research content:
{content_for_processing}

User modification request: {user_request}

Please modify the research content according to the user's request while maintaining accuracy and relevance to the original query: {query}

Keep the response well-structured and comprehensive but under 1500 characters.
"""
        
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": "You are a helpful research assistant. Modify the content according to user requirements while maintaining factual accuracy and good structure."},
                {"role": "user", "content": modification_prompt}
            ]
        )
        
        modified_content = response.choices[0].message.content
        preview_content, has_more = create_smart_preview(modified_content, max_length=800)
        
        smart_suggestions = [
            {
                "text": "Perfect! Create note and extract atoms",
                "action": "create_note_and_extract",
                "icon": "💾"
            }
        ]
        
        if has_more:
            smart_suggestions.insert(1, {
                "text": "📖 Show more content",
                "action": "show_more_content",
                "icon": "📖"
            })
        
        smart_suggestions.extend([
            {
                "text": "Modify it further",
                "action": "modify_again",
                "icon": "🔄"
            },
            {
                "text": "Start over with original content",
                "action": "revert_original",
                "icon": "↶"
            }
        ])
        
        return {
            "requires_approval": True,
            "approval_request": {
                "type": "modified_content_confirmation", 
                "message": "I've modified the content based on your request. Does this look good?",
                "research_preview": preview_content,
                "full_research_content": modified_content,
                "content_expanded": False,
                "smart_suggestions": smart_suggestions,
                "requires_user_input": True,
                "query": query,
                "user_id": user_id,
                "original_content": original_content
            }
        }
        
    except Exception as e:
        return {
            "research_result": f"Error processing modification request: {str(e)}",
            "action_taken": "modification_error"
        }