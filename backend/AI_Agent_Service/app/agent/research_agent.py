# app/agent/research_agent.py - SIMPLIFIED VERSION WITHOUT APPROVAL

from openai import OpenAI
from app.config import OPENAI_API_KEY
from app.service_initializer import semantic_search_service
from app.agent.external_knowledge import external_knowledge
from datetime import datetime

client = OpenAI(api_key=OPENAI_API_KEY)

def research_agent(user_input: str, user_id: str):
    """
    SIMPLIFIED: Direct research without approval workflow
    Returns immediate research results with contextual suggestions
    """
    print(f"🔬 Direct research for: {user_input}")
    
    try:
        # Analyze search intent first
        search_result = semantic_search_service.smart_search(user_id, user_input)
        intent = search_result["intent"]
        
        print(f"🎯 Intent detected: {intent['search_type']}")
        
        # Handle different search types
        if intent["search_type"] == "internal":
            return _handle_internal_search(search_result, user_input, user_id)
        
        elif intent["search_type"] in ["external", "hybrid"]:
            return _handle_external_research(user_input, user_id, search_result)
        
        else:
            # Fallback to external research
            return _handle_external_research(user_input, user_id, {})
            
    except Exception as e:
        print(f"❌ Research error: {e}")
        return _create_error_response(user_input, str(e))

def _handle_internal_search(search_result: dict, user_input: str, user_id: str):
    """Handle internal note search"""
    internal_results = search_result.get("search_results", [])
    
    if not internal_results:
        return {
            "research_result": "I couldn't find related notes in your knowledge base. Would you like me to research this topic from external sources?",
            "search_intent": "internal",
            "internal_found": False,
            "contextual_suggestions": [
                "🌍 Research this topic externally",
                "📝 Create a new note about this topic",
                "🔍 Try different search terms"
            ]
        }
    
    # Format internal search results
    top_result = internal_results[0]
    title = top_result.get('title', 'No Title')
    score = top_result.get('combined_score', top_result.get('score', 0))
    
    # Get full content
    content = _get_note_content(top_result, user_id)
    
    # Create natural response
    response = f"I found relevant information in your notes:\n\n**{title}** (Relevance: {score:.2f})\n\n{content}"
    
    if len(internal_results) > 1:
        response += f"\n\n💡 I also found {len(internal_results) - 1} other related notes. Would you like me to show them?"
    
    return {
        "research_result": response,
        "search_intent": "internal", 
        "internal_found": True,
        "sources_used": internal_results[:3],
        "contextual_suggestions": [
            "📝 Show more related notes",
            "🔗 Connect with new research", 
            "💾 Update this note"
        ]
    }

def _handle_external_research(user_input: str, user_id: str, search_result: dict):
    """Handle external research"""
    print("🌐 Performing external research...")
    
    try:
        # Get external research content
        research_content = external_knowledge(user_input)
        
        if not research_content or len(research_content.strip()) < 50:
            return _create_minimal_response(user_input)
        
        # Check if we have related internal notes
        internal_results = search_result.get("search_results", [])
        context_note = ""
        
        if internal_results:
            top_note = internal_results[0]
            context_note = f"\n\n💡 **Related to your note:** {top_note.get('title', 'Untitled')} - This research might complement what you already know."
        
        # Create comprehensive response
        final_response = f"{research_content}{context_note}"
        
        return {
            "research_result": final_response,
            "search_intent": "external",
            "external_research": True,
            "sources_used": internal_results[:2] if internal_results else [],
            "contextual_suggestions": [
                "💾 Save this research as a note",
                "🔗 Connect with existing notes",
                "🔍 Research related topics",
                "📋 Get summary of key points"
            ]
        }
        
    except Exception as e:
        print(f"❌ External research error: {e}")
        return _create_error_response(user_input, str(e))

def _get_note_content(note_result: dict, user_id: str):
    """Get full content from note result"""
    try:
        # Try to get content from different sources
        if "content" in note_result:
            content = note_result["content"]
        elif "note" in note_result and isinstance(note_result["note"], dict):
            content = note_result["note"].get("Content", "")
        else:
            # Fallback: get from database
            note_id = note_result.get("noteId", "")
            if note_id:
                from app.service_initializer import repo
                full_note = repo.get_note_by_id(note_id, user_id)
                if full_note:
                    content = full_note.get("Content", "")
                else:
                    content = note_result.get("snippet", "No content available")
            else:
                content = note_result.get("snippet", "No content available")
        
        # Limit content length for readability
        if len(content) > 2000:
            content = content[:2000] + "...\n\n💡 *This note has more content. Ask me to show the full note if needed.*"
        
        return content
        
    except Exception as e:
        print(f"Error getting note content: {e}")
        return note_result.get("snippet", "Content unavailable")

def _create_minimal_response(user_input: str):
    """Create minimal response when research fails"""
    return {
        "research_result": f"I found limited information about '{user_input}'. Let me try to help with what I know or suggest alternative approaches.",
        "search_intent": "external",
        "external_research": False,
        "contextual_suggestions": [
            "🔍 Try more specific search terms",
            "📝 Break down into smaller questions", 
            "💭 Ask me what I know about related topics"
        ]
    }

def _create_error_response(user_input: str, error_msg: str):
    """Create graceful error response"""
    return {
        "research_result": f"I encountered an issue while researching '{user_input}'. Let me try a different approach or you can rephrase your question.",
        "error_context": error_msg,
        "search_intent": "error",
        "contextual_suggestions": [
            "🔄 Try rephrasing your question",
            "💬 Ask me something else",
            "🔍 Search in your existing notes"
        ]
    }

# Remove all approval-related functions
# handle_research_approval_response - DELETED
# process_conversational_request - DELETED  
# analyze_user_conversational_intent - DELETED
# All approval handlers - DELETED

def create_note_and_extract_atoms(content: str, title: str, user_id: str) -> dict:
    """
    SIMPLIFIED: Create note directly when user explicitly requests
    No longer part of approval workflow
    """
    try:
        print(f"📝 Creating note: {title[:50]}...")
        
        import requests
        import uuid
        
        note_id = str(uuid.uuid4())
        
        note_payload = {
            "userId": user_id,
            "title": title[:100] if len(title) > 100 else title,
            "content": content,
            "format": "plain",
            "tags": ["AI-generated", "research"],
            "sourceType": "research",
            "sourceUrl": "https://ai-research.generated"
        }
        
        note_response = requests.post(
            "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notes",
            json=note_payload,
            timeout=30
        )
        
        if note_response.status_code not in [200, 201]:
            return {
                "result": f"❌ Failed to create note: HTTP {note_response.status_code}",
                "success": False
            }
        
        # Try to extract atoms
        try:
            atoms_content = content[:3000] if len(content) > 3000 else content
            
            extract_payload = {
                "userId": user_id,
                "content": atoms_content,
                "chunkSize": 300,
                "chunkOverlap": 50
            }
            
            extract_response = requests.post(
                "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/atoms/extract",
                json=extract_payload,
                timeout=30
            )
            
            if extract_response.status_code in [200, 201]:
                extract_data = extract_response.json()
                atoms_count = len(extract_data.get("extractedAtoms", []))
                
                return {
                    "result": f"✅ **Note Created Successfully!**\n\n📝 **Title:** {title}\n🧩 **Atoms Extracted:** {atoms_count} knowledge atoms\n\nYour research has been saved and organized!",
                    "success": True,
                    "note_id": note_id,
                    "atoms_count": atoms_count
                }
            else:
                return {
                    "result": f"✅ **Note Created!**\n\n📝 **Title:** {title}\n⚠️ Atom extraction failed, but your note is saved.\n\nNote ID: {note_id}",
                    "success": True,
                    "note_id": note_id,
                    "atoms_count": 0
                }
                
        except Exception as atoms_error:
            return {
                "result": f"✅ **Note Created!**\n\n📝 **Title:** {title}\n⚠️ Atom extraction failed: {str(atoms_error)}\n\nNote ID: {note_id}",
                "success": True,
                "note_id": note_id
            }
            
    except Exception as e:
        print(f"❌ Error creating note: {e}")
        return {
            "result": f"❌ Failed to create note: {str(e)}",
            "success": False
        }