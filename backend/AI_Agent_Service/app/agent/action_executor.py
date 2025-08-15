# app/agent/action_executor.py
"""
Simple Action Executor - Bypass LangChain complexity
Handles smart suggestion actions directly without LangChain overhead
"""

import json
import requests
import uuid
from typing import Dict, Any, List
from datetime import datetime

class ActionExecutor:
    """
    ✅ Simple executor for smart suggestion actions
    No LangChain dependency, direct API calls
    """
    
    def __init__(self):
        self.api_base = "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com"
        self.timeout = 45
    
    def execute_action(self, action: str, data: Dict[str, Any], user_id: str, jwt_token: str = None) -> Dict[str, Any]:
        """
        Main entry point for action execution
        """
        print(f"🎯 ActionExecutor: Executing {action} for user {user_id}")
        
        try:
            if action == "create_note":
                return self.create_note(data, user_id, jwt_token)
            elif action == "extract_atoms":
                return self.extract_atoms(data, user_id)
            elif action == "show_details":
                return self.show_details(data, user_id)
            elif action == "view_atoms":  # ✅ NEW CASE
                return self.view_atoms(data, user_id)
            else:
                return {
                    "error": f"Unknown action: {action}",
                    "action_completed": False
                }
        except Exception as e:
            print(f"❌ ActionExecutor error: {e}")
            return {
                "error": f"Failed to execute {action}: {str(e)}",
                "action_completed": False
            }
    
    def create_note(self, data: Dict[str, Any], user_id: str, jwt_token: str = None) -> Dict[str, Any]:
        """
        ✅ FIXED: Create note action with proper syntax and logic flow
        """
        try:
            # ✅ Initialize all variables at start
            content = data.get("content", "")
            title = data.get("title", "Research Note")
            source = data.get("source", "research")
            original_query = data.get("original_query", "")
            source_info = ""  # ✅ Initialize source_info
            
            print(f"📝 Creating note: {title[:50]}...")
            print(f"📝 Source type: {source}")
            print(f"📝 Content length: {len(content)} characters")
            
            if len(content) < 20:
                return {
                    "note_creation_result": "❌ **Content too short** to create a meaningful note (minimum 20 characters required)",
                    "action_completed": False
                }
            
            # ✅ FIXED: Proper if-elif-else structure
            if source == "detailed_analysis":
                if not title.startswith("Analysis:"):
                    title = f"Analysis: {original_query}" if original_query else f"Analysis: {title}"
                source_info = f"\n\n📊 **Source:** Created from detailed analysis of '{original_query}'"
            elif source == "research":
                if not title.startswith("Research:"):
                    title = f"Research: {original_query}" if original_query else f"Research: {title}"
                source_info = f"\n\n🔬 **Source:** Created from research about '{original_query}'"
            else:
                source_info = f"\n\n📄 **Source:** Created from {source}"
            
            # ✅ FIXED: Single tags field with proper values
            tags = ["AI-generated", source if source in ["research", "detailed_analysis"] else "research"]
            
            # Prepare note payload
            note_payload = {
                "userId": user_id,
                "title": title[:100] if len(title) > 100 else title,
                "content": content,
                "format": "plain",
                "tags": tags,  # ✅ Fixed: single tags field
                "sourceType": "smart-suggestion",
                "sourceUrl": "ai-research-generated",
                "createdAt": datetime.now().isoformat()
            }
            
            # Make API call
            print(f"🔗 Calling notes API...")
            headers = {"Content-Type": "application/json"}
            if jwt_token:
                headers["Authorization"] = f"Bearer {jwt_token}"
                print(f"✅ Adding JWT token to create note request")
            else:
                print(f"⚠️ No JWT token provided for create note request")
            response = requests.post(
                f"{self.api_base}/notes",
                json=note_payload,
                timeout=self.timeout,
                headers=headers
            )
            
            print(f"📡 API Response: {response.status_code}")
            
            # ✅ FIXED: Proper null check
            if response is None:
                return {
                    "note_creation_result": "❌ **Failed to create note**\n\nServer did not respond. Please try again later.",
                    "action_completed": False
                }
            
            if response.status_code in [200, 201]:
                # ✅ FIXED: Proper indentation and null checks
                note_id = None
                try:
                    if response.content:  # ✅ Fixed indentation
                        response_data = response.json()  # ✅ Fixed indentation
                        print(f"🔍 DEBUG: API Response: {response_data}")
                        if response_data and isinstance(response_data, dict):
                            if "data" in response_data and isinstance(response_data["data"], dict):
                                note_id = response_data["data"].get("noteId")
                                print(f"✅ Found noteId in data: {note_id}")
                            else:
                                note_id = response_data.get("noteId")
                                print(f"✅ Found noteId in response: {note_id}")
                                
                                
                        
                            
                                        
                except Exception as json_error:
                    print(f"⚠️ JSON parse error: {json_error}")
                    print(f"🔍 Raw response text: {response.text}")
                    # Continue with default note_id
                if not note_id:
                    print(f"❌ CRITICAL: Could not extract noteId from API response")
                    print(f"🔍 Response status: {response.status_code}")
                    print(f"🔍 Response content: {response.text}")
                    return {
                        "note_creation_result": "❌ **Note creation failed**\n\nServer did not return a valid note ID. The note may not have been saved properly.",
                        "action_completed": False,
                        "error": "missing_note_id_from_api"
                    }
                print(f"✅ Note created successfully with ID: {note_id}")
                
                # ✅ FIXED: Proper follow-up suggestions logic
                follow_up_suggestions = []
                
                if source == "detailed_analysis":
                    follow_up_suggestions = [
                        {
                            "text": "🧩 Extract Atoms from this Note",
                            "action": "extract_atoms",
                            "icon": "🧩",
                            "data": {
                                "note_id": note_id,
                                "content": content,
                                "source": "created_note_from_analysis",
                                "title": title,
                                "original_query": original_query
                            }
                        }
                    ]
                    print(f"✅ Created follow-up for analysis note: Extract Atoms only")
                else:
                    # For research and other sources
                    follow_up_suggestions = [
                        {
                            "text": "🧩 Extract Atoms from this Note",
                            "action": "extract_atoms",
                            "icon": "🧩",
                            "data": {
                                "note_id": note_id,
                                "content": content,
                                "source": "created_note_from_research",
                                "title": title,
                                "original_query": original_query
                            }
                        }
                    ]
                    print(f"✅ Created follow-up for research note")
                
                # ✅ FIXED: Return with source_info included
                return {
                    "note_creation_result": f"✅ **Note Created Successfully!**\n\n📝 **Title:** {title}\n📄 **Content Length:** {len(content)} characters\n📅 **Created:** {datetime.now().strftime('%Y-%m-%d %H:%M')}{source_info}\n\n✨ Your research has been saved for future reference!",
                    "action_completed": True,
                    "note_id": note_id,
                    "content_length": len(content),
                    "follow_up_suggestions": follow_up_suggestions
                }
            else:
                # Handle API errors with proper null checks
                error_detail = "Unknown error"
                try:
                    if response.content:
                        error_data = response.json()
                        if error_data and isinstance(error_data, dict):
                            error_detail = error_data.get("message", f"HTTP {response.status_code}")
                        else:
                            error_detail = f"HTTP {response.status_code}"
                    else:
                        error_detail = f"HTTP {response.status_code} - No response content"
                except Exception as error_parse_error:
                    print(f"⚠️ Error parsing error response: {error_parse_error}")
                    error_detail = f"HTTP {response.status_code} - Response parse failed"
                
                return {
                    "note_creation_result": f"❌ **Failed to create note**\n\nServer error: {error_detail}\n\nPlease try again in a few moments.",
                    "action_completed": False,
                    "error_code": response.status_code
                }
                
        except requests.Timeout:
            return {
                "note_creation_result": "⏰ **Request timeout**\n\nThe note creation took too long (>30 seconds).\n\nPlease try again with shorter content.",
                "action_completed": False
            }
        except requests.ConnectionError:
            return {
                "note_creation_result": "🔌 **Connection error**\n\nCannot connect to the server.\n\nPlease check your internet connection and try again.",
                "action_completed": False
            }
        except Exception as e:
            print(f"❌ Create note error: {e}")
            import traceback
            traceback.print_exc()
            return {
                "note_creation_result": f"❌ **Error creating note:** {str(e)}",
                "action_completed": False
            }
    
    def extract_atoms(self, data: Dict[str, Any], user_id: str) -> Dict[str, Any]:
        """
        ✅ FIXED: Extract atoms with proper note content fetching AND SAVE TO DATABASE
        """
        try:
            note_id = data.get("note_id")
            content = ""
            
            # ✅ If note_id provided, fetch content from the note
            if note_id:
                print(f"🧩 Extracting atoms from note: {note_id}")
                try:
                    # Try to fetch note content from API
                    note_response = requests.get(
                        f"{self.api_base}/notes/{note_id}",
                        params={"userId": user_id},
                        timeout=self.timeout,
                        headers={"Content-Type": "application/json"}
                    )
                    
                    if note_response.status_code == 200:
                        note_data = note_response.json()
                        print("📄 Note API response:", note_data)
                        if isinstance(note_data, dict):
                            content = note_data.get("data", {}).get("content", "")
                            print(f"✅ Fetched note content from DB: {len(content)} characters")
                        else:
                            content = ""
                            print("⚠️ Invalid note data format")
                        
                        
                    else:
                        print(f"⚠️ Failed to fetch note (HTTP {note_response.status_code}), using fallback content")
                        content = data.get("content", "")
                except Exception as fetch_error:
                    print(f"⚠️ Error fetching note: {fetch_error}, using fallback content")
                    content = data.get("content", "")
            else:
                # Use content directly (for research extractions)
                content = data.get("content", "")
                print(f"🧩 Using direct content for extraction")
            
            print(f"🧩 Extracting atoms for user: {user_id}")
            print(f"🧩 Final content length: {len(content)} characters")
            
            if len(content) < 50:
                return {
                    "atoms_extraction_result": "❌ **Content too short** for meaningful atom extraction\n\nMinimum 50 characters required to extract knowledge atoms.",
                    "action_completed": False
                }
            
            # Limit content length to prevent timeout
            original_length = len(content)
            if len(content) > 3000:
                content = content[:3000] + "\n\n[Content truncated for optimal processing]"
                print(f"⚠️ Content truncated from {original_length} to 3000 characters for processing")
            
            extract_payload = {
                "userId": user_id,
                "content": content,
                "chunkSize": 250,
                "chunkOverlap": 50,
                "noteId": note_id
            }
            print(f"🔄 Calling atoms extraction API with noteId: {note_id}")
            print(f"📦 Extract payload: userId={user_id}, noteId={note_id}, content_length={len(content)}")
            
            print(f"🔄 Calling atoms extraction API...")
            
            response = requests.post(
                f"{self.api_base}/atoms/extract",
                json=extract_payload,
                timeout=35,
                headers={"Content-Type": "application/json"}
            )
            
            print(f"📡 Atoms API Response: {response.status_code}")
            
            if response.status_code in [200, 201]:
                extract_data = response.json()
                atoms_count = len(extract_data.get("extractedAtoms", []))
                extracted_atoms = extract_data.get("extractedAtoms", [])
                
                print(f"✅ Successfully extracted {atoms_count} atoms")
                
                # ✅ SAVE EXTRACTED ATOMS TO DATABASE using correct API
                saved_count = 0
                if extracted_atoms:
                    print(f"💾 Saving {len(extracted_atoms)} atoms to database...")
                    
                    try:
                        # ✅ CORRECT API FORMAT: Send all atoms in one request
                        save_payload = {
                            "userId": user_id,
                            "atoms": [
                                {
                                    "content": atom.get("content", ""),
                                    "type": atom.get("type", "concept"),
                                    "title": atom.get("title", ""),
                                    "noteId": note_id,
                                    "tags": atom.get("tags", [])
                                }
                                for atom in extracted_atoms
                            ]
                        }
                        print(f"🔍 DEBUG: Save payload preview:")
                        print(f"   - userId: {save_payload['userId']}")
                        print(f"   - atoms count: {len(save_payload['atoms'])}")
                        if save_payload['atoms']:
                            first_atom = save_payload['atoms'][0]
                            print(f"   - first atom noteId: '{first_atom.get('noteId')}'")
                            print(f"   - first atom title: '{first_atom.get('title')}'")
                            print(f"   - first atom content preview: '{first_atom.get('content', '')[:50]}...'")
                            
                        
                        print(f"🔗 Calling save atoms API: /atoms/save-extracted")
                        print(f"📦 Save payload preview: userId={user_id}, atoms_count={len(save_payload['atoms'])}")
                        
                        # ✅ CORRECT ENDPOINT: /atoms/save-extracted
                        save_response = requests.post(
                            f"{self.api_base}/atoms/save-extracted",
                            json=save_payload,
                            timeout=self.timeout,
                            headers={"Content-Type": "application/json"}
                        )
                        
                        print(f"📡 Save API Response: {save_response.status_code}")
                        
                        if save_response.status_code in [200, 201]:
                            saved_count = len(extracted_atoms)
                            print(f"✅ Successfully saved all {saved_count} atoms to database")
                            
                            # Try to get response details
                            try:
                                save_data = save_response.json()
                                print(f"📄 Save response: {save_data}")
                            except:
                                print(f"📄 Save response text: {save_response.text}")
                        else:
                            print(f"⚠️ Failed to save atoms: HTTP {save_response.status_code}")
                            try:
                                error_data = save_response.json()
                                print(f"📄 Save error details: {error_data}")
                            except:
                                print(f"📄 Save response text: {save_response.text}")
                                
                    except Exception as save_error:
                        print(f"❌ Error saving atoms: {save_error}")
                        import traceback
                        traceback.print_exc()
                
                # Format atoms preview (first 3 atoms)
                atoms_preview = ""
                if extracted_atoms:
                    atoms_preview = "\n\n🔍 **Sample Extracted Atoms:**\n"
                    for i, atom in enumerate(extracted_atoms[:3], 1):
                        atom_content = atom.get("content", "")[:100]
                        atoms_preview += f"{i}. {atom_content}...\n"
                    
                    if len(extracted_atoms) > 3:
                        atoms_preview += f"   ... and {len(extracted_atoms) - 3} more atoms\n"
                
                # Add source information
                source_info = ""
                if note_id:
                    note_title = data.get("title", "Unknown Note")
                    source_info = f"\n\n📋 **Source:** Extracted from note '{note_title}'"
                
                # Add save status
                save_status = ""
                if saved_count > 0:
                    save_status = f"\n **Database Status:** {saved_count}/{atoms_count} atoms saved successfully to your knowledge base"
                elif atoms_count > 0:
                    save_status = f"\n⚠️ **Database Status:** {atoms_count} atoms extracted but failed to save. Please try again."
                
                follow_up_suggestions = []
                
                return {
                    "atoms_extraction_result": f"✅ **Knowledge Atoms Extracted & Saved!**\n **{atoms_count} atoms** successfully extracted and **{saved_count} atoms** saved to your knowledge base.\ **What atoms contain:**\n- Key concepts and definitions\n- Important relationships\n- Structured knowledge chunks\n- Contextual information{atoms_preview}{source_info}{save_status}\n These atoms are now ready for future learning and knowledge connections!",
                    "action_completed": True,
                    "atoms_count": atoms_count,
                    "atoms_saved": saved_count,
                    "content_processed": len(content),
                    "source_note_id": note_id,
                    "follow_up_suggestions": follow_up_suggestions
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
        except Exception as e:
            print(f"❌ Extract atoms error: {e}")
            import traceback
            traceback.print_exc()
            return {
                "atoms_extraction_result": f"❌ **Error during extraction:** {str(e)}",
                "action_completed": False
            }
    
    def show_details(self, data: Dict[str, Any], user_id: str) -> Dict[str, Any]:
        """
        ✅ UPDATED: Show details action with follow-up suggestions for Create Note & Extract Atoms
        """
        try:
            from openai import OpenAI
            from app.config import OPENAI_API_KEY
            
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

 **Detailed Analysis: {original_query}**

 **Key Findings:**
[3-4 main findings with explanations]

 **In-Depth Insights:**
[Deeper analysis and context that wasn't in the original summary]

 **Important Concepts:**
[Key terms and definitions with explanations]

 **Structure & Components:**
[Break down the main components or aspects]

 **Practical Applications:**
[Real-world uses and implications]

 **Related Areas:**
[Connected topics and interdisciplinary connections]

 **Further Learning:**
[What to study next, questions to explore]

 **Considerations:**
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
            
            follow_up_suggestions = [
                {
                    "text": "📝 Create Note from Analysis",
                    "action": "create_note",
                    "icon": "📝",
                    "data": {
                        "content": detailed_analysis,
                        "title": f"Analysis: {original_query}",
                        "source": "detailed_analysis",
                        "original_query": original_query
                    }
                },
                {
                    "text": "🧩 Extract Atoms from Analysis",
                    "action": "extract_atoms",
                    "icon": "🧩",
                    "data": {
                        "content": detailed_analysis,
                        "title": f"Analysis: {original_query}",
                        "source": "detailed_analysis",
                        "original_query": original_query
                    }
                }
            ]
            print(f"✅ Added {len(follow_up_suggestions)} follow-up suggestions for detailed analysis")
            
            return {
                "show_details_result": detailed_analysis,
                "action_completed": True,
                "analysis_length": len(detailed_analysis),
                "original_query": original_query,
                "follow_up_suggestions": follow_up_suggestions
            }
            
        except Exception as e:
            print(f"❌ Show details error: {e}")
            return {
                "show_details_result": f"❌ **Error generating detailed analysis:** {str(e)}\n\nPlease try again or contact support if the issue persists.",
                "action_completed": False
            }
    
    def view_atoms(self, data: Dict[str, Any], user_id: str) -> Dict[str, Any]:
        """
        ✅ NEW: View extracted atoms from a specific note or user's all atoms
        """
        try:
            note_id = data.get("note_id")
            atoms_count = data.get("atoms_count", 0)
            content_processed = data.get("content_processed", 0)
            
            print(f"📖 Viewing atoms for user: {user_id}")
            print(f"📖 Note ID: {note_id}")
            print(f"📖 Expected atoms count: {atoms_count}")
            
            # Prepare API call
            if note_id:
                # Get atoms for specific note
                url = f"{self.api_base}/atoms"
                params = {"noteId": note_id}
                print(f"🔗 Calling: {url} with noteId={note_id}")
            else:
                # Get all atoms for user (fallback)
                url = f"{self.api_base}/atoms"
                params = {"userId": user_id}
                print(f"🔗 Calling: {url} with userId={user_id}")
            
            # Make API call
            response = requests.get(
                url,
                params=params,
                timeout=self.timeout,
                headers={"Content-Type": "application/json"}
            )
            
            print(f"📡 Atoms API Response: {response.status_code}")
            
            if response.status_code == 200:
                atoms_data = response.json()
                print(f"📄 Raw response keys: {list(atoms_data.keys()) if isinstance(atoms_data, dict) else 'Not a dict'}")
                
                # Handle different response formats
                atoms_list = []
                if isinstance(atoms_data, list):
                    # Response is directly a list of atoms
                    atoms_list = atoms_data
                elif isinstance(atoms_data, dict):
                    # Response is an object, try different keys
                    atoms_list = (atoms_data.get("atoms") or 
                                 atoms_data.get("items") or 
                                 atoms_data.get("data") or 
                                 [])
                
                print(f"✅ Found {len(atoms_list)} atoms")
                
                if not atoms_list:
                    return {
                        "show_details_result": "📖 **No Atoms Found**\n\nNo knowledge atoms were found for this note. This could happen if:\n\n- The atoms extraction failed\n- The note content was too short\n- The atoms were not saved properly\n\n💡 **Try:** Re-extracting atoms from the note content.",
                        "action_completed": True,
                        "atoms_found": False,
                        "atoms_count": 0
                    }
                
                # Format atoms for display
                formatted_atoms = self._format_atoms_for_display(atoms_list, note_id)
                
                # Create follow-up suggestions
                follow_up_suggestions = []
                if note_id:
                    follow_up_suggestions = [
                        {
                            "text": "🔄 Re-extract Atoms",
                            "action": "extract_atoms",
                            "icon": "🔄",
                            "data": {
                                "note_id": note_id,
                                "source": "re_extract"
                            }
                        }
                    ]
                
                return {
                    "show_details_result": formatted_atoms,
                    "action_completed": True,
                    "atoms_found": True,
                    "atoms_count": len(atoms_list),
                    "note_id": note_id,
                    "follow_up_suggestions": follow_up_suggestions
                }
                
            elif response.status_code == 404:
                return {
                    "show_details_result": "📖 **No Atoms Found**\n\nNo atoms were found for this note. The note might not have been processed for atom extraction yet.\n\n💡 **Try:** Extract atoms from the note first.",
                    "action_completed": True,
                    "atoms_found": False,
                    "atoms_count": 0
                }
                
            else:
                # Handle API errors
                error_detail = f"HTTP {response.status_code}"
                try:
                    if response.content:
                        error_data = response.json()
                        if error_data and isinstance(error_data, dict):
                            error_detail = error_data.get("message", error_detail)
                except:
                    pass
                    
                return {
                    "show_details_result": f"❌ **Failed to load atoms**\n\nServer error: {error_detail}\n\nPlease try again in a few moments.",
                    "action_completed": False,
                    "error_code": response.status_code
                }
                
        except requests.Timeout:
            return {
                "show_details_result": "⏰ **Request timeout**\n\nLoading atoms took too long (>30 seconds).\n\nPlease try again.",
                "action_completed": False
            }
        except requests.ConnectionError:
            return {
                "show_details_result": "🔌 **Connection error**\n\nCannot connect to the server.\n\nPlease check your internet connection and try again.",
                "action_completed": False
            }
        except Exception as e:
            print(f"❌ View atoms error: {e}")
            import traceback
            traceback.print_exc()
            return {
                "show_details_result": f"❌ **Error loading atoms:** {str(e)}",
                "action_completed": False
            }

    def _format_atoms_for_display(self, atoms_list: List[Dict], note_id: str = None) -> str:
        """
        ✅ Format atoms for readable display
        """
        try:
            # Header
            header_parts = [f"📖 **Extracted Knowledge Atoms ({len(atoms_list)} found)**"]
            
            if note_id:
                header_parts.append(f"📋 **Source Note ID:** {note_id[:12]}...")
            
            response_parts = ["\n".join(header_parts), ""]
            
            # Group atoms by type if available
            atoms_by_type = {}
            for atom in atoms_list:
                atom_type = atom.get("type", "concept")
                if atom_type not in atoms_by_type:
                    atoms_by_type[atom_type] = []
                atoms_by_type[atom_type].append(atom)
            
            # Display atoms by type
            type_icons = {
                "concept": "💡",
                "definition": "📚", 
                "example": "📝",
                "relationship": "🔗",
                "fact": "⚡",
                "process": "🔄",
                "principle": "🎯"
            }
            
            for atom_type, atoms in atoms_by_type.items():
                icon = type_icons.get(atom_type, "🧩")
                response_parts.append(f"## {icon} **{atom_type.title()} ({len(atoms)})**")
                response_parts.append("")
                
                for i, atom in enumerate(atoms[:10], 1):  # Limit to 10 per type
                    atom_id = atom.get("AtomId", "unknown")[:8]
                    title = atom.get("Title", atom.get("title", f"Atom {i}"))
                    content = atom.get("Content", atom.get("content", "No content"))
                    created_at = atom.get("CreatedAt", atom.get("createdAt", ""))
                    
                    # Format creation date
                    date_str = ""
                    if created_at:
                        try:
                            from datetime import datetime
                            date_obj = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
                            date_str = f" • {date_obj.strftime('%Y-%m-%d %H:%M')}"
                        except:
                            date_str = f" • {created_at[:10]}"
                    
                    # Truncate long content
                    if len(content) > 200:
                        content = content[:200] + "..."
                    
                    response_parts.append(f"**{i}. {title}**{date_str}")
                    response_parts.append(f"   {content}")
                    response_parts.append(f"   `ID: {atom_id}`")
                    response_parts.append("")
                
                if len(atoms) > 10:
                    response_parts.append(f"   ... and {len(atoms) - 10} more {atom_type} atoms")
                    response_parts.append("")
            
            # Summary
            response_parts.append("---")
            response_parts.append(f"**📊 Summary:**")
            response_parts.append(f"- Total Atoms: {len(atoms_list)}")
            response_parts.append(f"- Types Found: {', '.join(atoms_by_type.keys())}")
            response_parts.append(f"- Ready for knowledge connections and learning!")
            
            return "\n".join(response_parts)
            
        except Exception as e:
            print(f"❌ Error formatting atoms: {e}")
            return f"📖 **Atoms Found:** {len(atoms_list)}\n\nAtoms were found but could not be formatted properly. Raw count: {len(atoms_list)} atoms."