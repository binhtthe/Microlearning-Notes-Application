# app/agent/memory_service.py - FIXED conversation memory retrieval

from typing import Dict, List, Optional, Any
from datetime import datetime, timedelta
from app.db.repository.memory_repository import MemoryRepository
import json

class MemoryService:
    def __init__(self):
        self.memory_repo = MemoryRepository()
        self._semantic_search_service = None
    
    @property
    def semantic_search_service(self):
        """Lazy load semantic search service để tránh circular import"""
        if self._semantic_search_service is None:
            from app.agent.semantic_search import SemanticSearchService
            from app.agent.embedding_store import EmbeddingStore  
            from app.db.repository.note_repository import NoteRepository
            
            repo = NoteRepository()
            embedding_store = EmbeddingStore(repo)
            self._semantic_search_service = SemanticSearchService(embedding_store=embedding_store)
        return self._semantic_search_service
    
    # ===============================
    # ENHANCED CONTEXT MANAGEMENT
    # ===============================
    
    def build_user_context(self, user_id: str, conversation_id: str = None) -> Dict[str, Any]:
        """Build comprehensive user context for agent"""
        try:
            print(f"🧠 Building user context for: {user_id}")
            
            # Get user profile
            profile = self.memory_repo.get_user_profile(user_id)
            
            # Get user preferences
            preferences = self.memory_repo.get_user_preferences(user_id)
            
            # Get recent activity
            recent_activity = self.memory_repo.get_recent_user_activity(user_id, days=7)
            
            # Get interaction patterns
            patterns = self.memory_repo.get_user_interaction_patterns(user_id)
            
            # Get conversation context if available
            conversation_context = None
            if conversation_id:
                conversation_context = self.memory_repo.get_conversation_context(conversation_id)
            
            # ✅ FIXED: Only get related notes for RELEVANT queries, not conversation history
            related_notes = []
            # Only search notes if user is asking about topics, not conversation history
            current_query_context = self.detect_query_intent(recent_activity.get("recent_topics", []))
            if current_query_context == "topic_search":
                for topic in recent_activity["recent_topics"][:2]:  # Only top 2 recent topics
                    try:
                        search_results = self.semantic_search_service.search(user_id, topic, top_k=1)
                        related_notes.extend(search_results[:1])  # Only 1 note per topic
                    except:
                        pass
            
            user_context = {
                "user_id": user_id,
                "profile": profile,
                "preferences": preferences,
                "recent_activity": recent_activity,
                "interaction_patterns": patterns,
                "conversation_context": conversation_context,
                "related_notes": related_notes[:3],  # Max 3 related notes
                "context_built_at": datetime.now().isoformat()
            }
            
            print(f"✅ User context built with {len(related_notes)} related notes")
            return user_context
            
        except Exception as e:
            print(f"❌ Error building user context: {e}")
            return self.get_default_context(user_id)
    
    def detect_query_intent(self, recent_topics: List[str]) -> str:
        """
        ✅ NEW: Detect if user is asking about conversation history vs topics
        """
        # This would normally analyze the current query, but we'll use a simple heuristic
        # In practice, this should be called with the actual user query
        return "conversation_history"  # Default to conversation history
    
    def get_conversation_history_summary(self, user_id: str, timeframe: str = "yesterday") -> Dict[str, Any]:
        """
        ✅ NEW: Get conversation history summary for specific timeframe
        """
        try:
            # Calculate date range based on timeframe
            now = datetime.now()
            if timeframe == "yesterday":
                start_date = now - timedelta(days=2)
                end_date = now - timedelta(days=1)
            elif timeframe == "today":
                start_date = now.replace(hour=0, minute=0, second=0, microsecond=0)
                end_date = now
            elif timeframe == "last_week":
                start_date = now - timedelta(days=7)
                end_date = now
            else:
                start_date = now - timedelta(days=1)
                end_date = now
            
            # Get user profile with interaction history
            profile = self.memory_repo.get_user_profile(user_id)
            if not profile or "interaction_history" not in profile["profile_data"]:
                return {
                    "timeframe": timeframe,
                    "conversations": [],
                    "topics_discussed": [],
                    "tools_used": [],
                    "summary": f"No conversations found for {timeframe}."
                }
            
            # Filter interactions by timeframe
            filtered_interactions = []
            for interaction in profile["profile_data"]["interaction_history"]:
                try:
                    interaction_time = datetime.fromisoformat(interaction["timestamp"])
                    if start_date <= interaction_time <= end_date:
                        filtered_interactions.append(interaction)
                except:
                    continue
            
            if not filtered_interactions:
                return {
                    "timeframe": timeframe,
                    "conversations": [],
                    "topics_discussed": [],
                    "tools_used": [],
                    "summary": f"No conversations found for {timeframe}."
                }
            
            # Analyze conversations
            topics_discussed = []
            tools_used = []
            conversations = []
            
            for interaction in filtered_interactions:
                if interaction.get("topic"):
                    topics_discussed.append(interaction["topic"])
                if interaction.get("tool_used"):
                    tools_used.append(interaction["tool_used"])
                
                # Group by conversation_id if available
                conv_id = interaction.get("conversation_id", "unknown")
                conversations.append({
                    "conversation_id": conv_id,
                    "timestamp": interaction["timestamp"],
                    "topic": interaction.get("topic", "general discussion"),
                    "tool_used": interaction.get("tool_used", "conversation"),
                    "success": interaction.get("success", True)
                })
            
            # Remove duplicates and summarize
            unique_topics = list(set(topics_discussed))
            unique_tools = list(set(tools_used))
            
            # Create summary
            if unique_topics:
                summary = f"On {timeframe}, we discussed: {', '.join(unique_topics[:3])}."
                if len(unique_topics) > 3:
                    summary += f" And {len(unique_topics) - 3} other topics."
            else:
                summary = f"We had {len(conversations)} interactions {timeframe}, mostly general conversations."
            
            if unique_tools:
                summary += f" You used tools: {', '.join(unique_tools[:3])}."
            
            return {
                "timeframe": timeframe,
                "conversations": conversations[-5:],  # Last 5 conversations
                "topics_discussed": unique_topics,
                "tools_used": unique_tools,
                "total_interactions": len(filtered_interactions),
                "summary": summary
            }
            
        except Exception as e:
            print(f"❌ Error getting conversation history: {e}")
            return {
                "timeframe": timeframe,
                "conversations": [],
                "topics_discussed": [],
                "tools_used": [],
                "summary": f"Error retrieving conversations for {timeframe}."
            }
    
    def get_default_context(self, user_id: str) -> Dict[str, Any]:
        """Default context for new users"""
        return {
            "user_id": user_id,
            "profile": None,
            "preferences": self.memory_repo.get_default_preferences(),
            "recent_activity": {"recent_topics": [], "recent_tools": [], "interaction_count": 0},
            "interaction_patterns": {"patterns": {}, "insights": []},
            "conversation_context": None,
            "related_notes": [],
            "context_built_at": datetime.now().isoformat(),
            "is_new_user": True
        }
    
    # ===============================
    # CONVERSATION MEMORY (EXISTING)
    # ===============================
    
    def store_conversation_memory(self, conversation_id: str, user_id: str, interaction_data: Dict[str, Any]):
        """Store conversation memory với intelligent summarization"""
        try:
            # Get existing conversation context
            existing_context = self.memory_repo.get_conversation_context(conversation_id)
            
            if existing_context:
                context_data = existing_context["context_data"]
            else:
                context_data = {
                    "conversation_started": datetime.now().isoformat(),
                    "topics_discussed": [],
                    "tools_used": [],
                    "key_insights": [],
                    "user_questions": [],
                    "agent_responses": [],
                    "interaction_count": 0
                }
            
            # Update context với new interaction
            self.update_conversation_context(context_data, interaction_data)
            
            # Store updated context
            self.memory_repo.store_conversation_context(conversation_id, user_id, context_data)
            
            # Also record in user profile
            self.memory_repo.record_user_interaction(user_id, {
                "type": "conversation",
                "conversation_id": conversation_id,
                "tool": interaction_data.get("tool_used"),
                "topic": interaction_data.get("topic"),
                "success": interaction_data.get("success", True),
                "timestamp": datetime.now().isoformat()
            })
            
            print(f"✅ Conversation memory stored for {conversation_id}")
            return True
            
        except Exception as e:
            print(f"❌ Error storing conversation memory: {e}")
            return False
    
    def update_conversation_context(self, context_data: Dict[str, Any], interaction_data: Dict[str, Any]):
        """Update conversation context với new interaction"""
        
        # Update interaction count
        context_data["interaction_count"] = context_data.get("interaction_count", 0) + 1
        
        # Track topics
        topic = interaction_data.get("topic")
        if topic and topic not in context_data["topics_discussed"]:
            context_data["topics_discussed"].append(topic)
            # Keep only last 10 topics
            context_data["topics_discussed"] = context_data["topics_discussed"][-10:]
        
        # Track tools used
        tool = interaction_data.get("tool_used")
        if tool and tool not in context_data["tools_used"]:
            context_data["tools_used"].append(tool)
        
        # Store key insights
        insight = interaction_data.get("key_insight")
        if insight:
            context_data["key_insights"].append({
                "insight": insight,
                "timestamp": datetime.now().isoformat()
            })
            # Keep only last 5 insights
            context_data["key_insights"] = context_data["key_insights"][-5:]
        
        # Store questions and responses (for context)
        user_question = interaction_data.get("user_question")
        agent_response = interaction_data.get("agent_response")
        
        if user_question:
            context_data["user_questions"].append({
                "question": user_question,
                "timestamp": datetime.now().isoformat()
            })
            context_data["user_questions"] = context_data["user_questions"][-5:]  # Last 5 questions
        
        if agent_response:
            context_data["agent_responses"].append({
                "response": agent_response[:200] + "..." if len(agent_response) > 200 else agent_response,  # Truncate long responses
                "timestamp": datetime.now().isoformat()
            })
            context_data["agent_responses"] = context_data["agent_responses"][-5:]  # Last 5 responses
        
        context_data["last_updated"] = datetime.now().isoformat()
    
    # ===============================
    # REST OF METHODS (UNCHANGED)
    # ===============================
    
    def update_user_learning_profile(self, user_id: str, learning_data: Dict[str, Any]):
        """Update user learning profile based on interactions"""
        try:
            profile = self.memory_repo.get_user_profile(user_id)
            if not profile:
                profile_data = {}
            else:
                profile_data = profile["profile_data"]
            
            # Update learning metrics
            if "learning_metrics" not in profile_data:
                profile_data["learning_metrics"] = {
                    "total_notes_created": 0,
                    "total_research_sessions": 0,
                    "favorite_topics": {},
                    "learning_velocity": {},
                    "preferred_content_types": {},
                    "success_rates": {}
                }
            
            metrics = profile_data["learning_metrics"]
            
            # Update specific metrics
            if learning_data.get("note_created"):
                metrics["total_notes_created"] += 1
            
            if learning_data.get("research_completed"):
                metrics["total_research_sessions"] += 1
            
            # Track topic interests
            topic = learning_data.get("topic")
            if topic:
                metrics["favorite_topics"][topic] = metrics["favorite_topics"].get(topic, 0) + 1
            
            # Track content type preferences
            content_type = learning_data.get("content_type")  # research, summary, examples, etc.
            if content_type:
                metrics["preferred_content_types"][content_type] = metrics["preferred_content_types"].get(content_type, 0) + 1
            
            # Track success rates
            tool_used = learning_data.get("tool_used")
            success = learning_data.get("success", True)
            if tool_used:
                if tool_used not in metrics["success_rates"]:
                    metrics["success_rates"][tool_used] = {"total": 0, "successful": 0}
                metrics["success_rates"][tool_used]["total"] += 1
                if success:
                    metrics["success_rates"][tool_used]["successful"] += 1
            
            # Update profile
            self.memory_repo.create_or_update_user_profile(user_id, profile_data)
            
            print(f"✅ User learning profile updated for {user_id}")
            return True
            
        except Exception as e:
            print(f"❌ Error updating learning profile: {e}")
            return False
    
    def get_personalized_suggestions(self, user_id: str) -> List[Dict[str, Any]]:
        """Generate personalized suggestions based on user history"""
        try:
            user_context = self.build_user_context(user_id)
            suggestions = []
            
            # Based on recent activity
            recent_topics = user_context["recent_activity"]["recent_topics"]
            if recent_topics:
                suggestions.append({
                    "type": "topic_review",
                    "message": f"You've been studying {recent_topics[0]} recently. Would you like to review related concepts?",
                    "action": "review_topic",
                    "priority": "medium",
                    "topic": recent_topics[0]
                })
            
            # Based on interaction patterns
            patterns = user_context["interaction_patterns"]["patterns"]
            if patterns.get("most_used_tools"):
                top_tool = max(patterns["most_used_tools"], key=patterns["most_used_tools"].get)
                suggestions.append({
                    "type": "tool_optimization",
                    "message": f"You often use {top_tool}. Discover advanced features to boost productivity!",
                    "action": "explore_tool",
                    "priority": "low",
                    "tool": top_tool
                })
            
            # Based on time patterns
            if patterns.get("time_patterns"):
                peak_time = max(patterns["time_patterns"], key=patterns["time_patterns"].get)
                suggestions.append({
                    "type": "optimal_timing",
                    "message": f"You're most productive in the {peak_time}. Consider scheduling important learning then!",
                    "action": "schedule_learning",
                    "priority": "low",
                    "time_slot": peak_time
                })
            
            # Based on learning profile
            if user_context["profile"] and "learning_metrics" in user_context["profile"]["profile_data"]:
                metrics = user_context["profile"]["profile_data"]["learning_metrics"]
                
                # Suggest notes creation if user researches a lot but creates few notes
                research_count = metrics.get("total_research_sessions", 0)
                notes_count = metrics.get("total_notes_created", 0)
                
                if research_count > 5 and notes_count < research_count * 0.3:
                    suggestions.append({
                        "type": "knowledge_capture",
                        "message": "You do lots of research but create few notes. Consider saving key insights for future reference!",
                        "action": "create_notes",
                        "priority": "high"
                    })
            
            return suggestions[:5]  # Return top 5 suggestions
            
        except Exception as e:
            print(f"❌ Error generating suggestions: {e}")
            return []
    
    def learn_user_preferences(self, user_id: str, interaction_data: Dict[str, Any]):
        """Learn user preferences từ interactions"""
        try:
            current_prefs = self.memory_repo.get_user_preferences(user_id)
            
            # Learn communication style
            if interaction_data.get("response_length_preference"):
                length_pref = interaction_data["response_length_preference"]
                current_prefs["response_length"] = length_pref
            
            # Learn content format preference
            if interaction_data.get("content_format_preference"):
                format_pref = interaction_data["content_format_preference"]
                current_prefs["content_format"] = format_pref
            
            # Learn expertise level
            if interaction_data.get("complexity_feedback"):
                complexity = interaction_data["complexity_feedback"]
                if complexity == "too_simple":
                    if current_prefs["expertise_level"] == "beginner":
                        current_prefs["expertise_level"] = "intermediate"
                    elif current_prefs["expertise_level"] == "intermediate":
                        current_prefs["expertise_level"] = "advanced"
                elif complexity == "too_complex":
                    if current_prefs["expertise_level"] == "advanced":
                        current_prefs["expertise_level"] = "intermediate"
                    elif current_prefs["expertise_level"] == "intermediate":
                        current_prefs["expertise_level"] = "beginner"
            
            # Store updated preferences
            self.memory_repo.store_user_preferences(user_id, current_prefs)
            
            print(f"✅ User preferences learned and updated for {user_id}")
            return True
            
        except Exception as e:
            print(f"❌ Error learning user preferences: {e}")
            return False
    
    def get_conversation_summary(self, conversation_id: str) -> Optional[str]:
        """Get conversation summary for context"""
        try:
            context = self.memory_repo.get_conversation_context(conversation_id)
            if not context:
                return None
            
            context_data = context["context_data"]
            
            # Build summary
            summary_parts = []
            
            if context_data.get("topics_discussed"):
                topics = ", ".join(context_data["topics_discussed"][-3:])  # Last 3 topics
                summary_parts.append(f"Recent topics: {topics}")
            
            if context_data.get("tools_used"):
                tools = ", ".join(context_data["tools_used"][-3:])  # Last 3 tools
                summary_parts.append(f"Tools used: {tools}")
            
            if context_data.get("key_insights"):
                insights_count = len(context_data["key_insights"])
                summary_parts.append(f"{insights_count} key insights captured")
            
            interaction_count = context_data.get("interaction_count", 0)
            summary_parts.append(f"{interaction_count} interactions")
            
            return " | ".join(summary_parts) if summary_parts else "New conversation"
            
        except Exception as e:
            print(f"❌ Error getting conversation summary: {e}")
            return None