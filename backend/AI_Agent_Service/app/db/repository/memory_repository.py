# app/db/repository/memory_repository.py

import boto3
import json
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any
from decimal import Decimal
import uuid

class MemoryRepository:
    def __init__(self, aws_region="ap-southeast-1"):
        self.dynamodb = boto3.resource("dynamodb", region_name=aws_region)
        self.user_profiles_table = self.dynamodb.Table("UserProfiles")
        self.conversation_memory_table = self.dynamodb.Table("ConversationMemory")
        self.user_preferences_table = self.dynamodb.Table("UserPreferences")
    
    def convert_decimal_to_float(self, obj):
        """Convert Decimal objects to float for JSON serialization"""
        if isinstance(obj, list):
            return [self.convert_decimal_to_float(item) for item in obj]
        elif isinstance(obj, dict):
            return {key: self.convert_decimal_to_float(value) for key, value in obj.items()}
        elif isinstance(obj, Decimal):
            return float(obj)
        return obj
        
    # ===============================
    # USER PROFILE MANAGEMENT
    # ===============================
    
    def create_or_update_user_profile(self, user_id: str, profile_data: Dict[str, Any]):
        """Create or update user profile với learning patterns"""
        try:
            current_time = datetime.now().isoformat()
            
            # Merge với existing profile nếu có
            existing_profile = self.get_user_profile(user_id)
            if existing_profile:
                # Update existing fields
                for key, value in profile_data.items():
                    existing_profile["profile_data"][key] = value
                profile_data = existing_profile["profile_data"]
            
            # FIXED: Convert Decimal to float before JSON serialization
            profile_item = {
                "UserId": user_id,
                "ProfileData": json.dumps(self.convert_decimal_to_float(profile_data)),  # FIXED
                "LastUpdated": current_time,
                "CreatedAt": existing_profile.get("created_at", current_time) if existing_profile else current_time,
                "InteractionCount": existing_profile.get("interaction_count", 0) + 1 if existing_profile else 1
            }
            
            self.user_profiles_table.put_item(Item=profile_item)
            print(f"✅ User profile updated for {user_id}")
            return True
            
        except Exception as e:
            print(f"❌ Error updating user profile: {e}")
            return False
    
    def get_user_profile(self, user_id: str) -> Optional[Dict[str, Any]]:
        """Lấy user profile và parse JSON data"""
        try:
            response = self.user_profiles_table.get_item(Key={"UserId": user_id})
            item = response.get("Item")
            
            if item:
                profile_data = json.loads(item.get("ProfileData", "{}"))
                return {
                    "user_id": user_id,
                    "profile_data": profile_data,
                    "last_updated": item.get("LastUpdated"),
                    "created_at": item.get("CreatedAt"),
                    "interaction_count": item.get("InteractionCount", 0)
                }
            return None
            
        except Exception as e:
            print(f"❌ Error getting user profile: {e}")
            return None
    
    # ===============================
    # CONVERSATION MEMORY
    # ===============================
    
    def store_conversation_context(self, conversation_id: str, user_id: str, context_data: Dict[str, Any]):
        """Store conversation context với expiration"""
        try:
            current_time = datetime.now().isoformat()
            
            # Set TTL - conversations expire after 30 days
            ttl_time = datetime.now() + timedelta(days=30)
            ttl_timestamp = int(ttl_time.timestamp())
            
            conversation_item = {
                "ConversationId": conversation_id,
                "UserId": user_id,
                "ContextData": json.dumps(context_data),
                "CreatedAt": current_time,
                "LastUpdated": current_time,
                "TTL": ttl_timestamp
            }
            
            self.conversation_memory_table.put_item(Item=conversation_item)
            print(f"✅ Conversation context stored: {conversation_id}")
            return True
            
        except Exception as e:
            print(f"❌ Error storing conversation context: {e}")
            return False
    
    def get_conversation_context(self, conversation_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve conversation context"""
        try:
            response = self.conversation_memory_table.get_item(Key={"ConversationId": conversation_id})
            item = response.get("Item")
            
            if item:
                context_data = json.loads(item.get("ContextData", "{}"))
                return {
                    "conversation_id": conversation_id,
                    "user_id": item.get("UserId"),
                    "context_data": context_data,
                    "created_at": item.get("CreatedAt"),
                    "last_updated": item.get("LastUpdated")
                }
            return None
            
        except Exception as e:
            print(f"❌ Error getting conversation context: {e}")
            return None
    
    def update_conversation_context(self, conversation_id: str, new_context: Dict[str, Any]):
        """Update existing conversation context"""
        try:
            current_time = datetime.now().isoformat()
            
            # Get existing context
            existing = self.get_conversation_context(conversation_id)
            if existing:
                # Merge contexts
                merged_context = existing["context_data"]
                merged_context.update(new_context)
                
                self.conversation_memory_table.update_item(
                    Key={"ConversationId": conversation_id},
                    UpdateExpression="SET ContextData = :context, LastUpdated = :time",
                    ExpressionAttributeValues={
                        ":context": json.dumps(merged_context),
                        ":time": current_time
                    }
                )
                print(f"✅ Conversation context updated: {conversation_id}")
                return True
            else:
                print(f"⚠️ Conversation not found: {conversation_id}")
                return False
                
        except Exception as e:
            print(f"❌ Error updating conversation context: {e}")
            return False
    
    # ===============================
    # USER PREFERENCES
    # ===============================
    
    def store_user_preferences(self, user_id: str, preferences: Dict[str, Any]):
        """Store user preferences (communication style, content format, etc.)"""
        try:
            current_time = datetime.now().isoformat()
            
            preference_item = {
                "UserId": user_id,
                "Preferences": json.dumps(preferences),
                "LastUpdated": current_time
            }
            
            self.user_preferences_table.put_item(Item=preference_item)
            print(f"✅ User preferences stored for {user_id}")
            return True
            
        except Exception as e:
            print(f"❌ Error storing user preferences: {e}")
            return False
    
    def get_user_preferences(self, user_id: str) -> Dict[str, Any]:
        """Get user preferences với defaults"""
        try:
            response = self.user_preferences_table.get_item(Key={"UserId": user_id})
            item = response.get("Item")
            
            if item:
                return json.loads(item.get("Preferences", "{}"))
            else:
                # Return default preferences
                return self.get_default_preferences()
                
        except Exception as e:
            print(f"❌ Error getting user preferences: {e}")
            return self.get_default_preferences()
    
    def get_default_preferences(self) -> Dict[str, Any]:
        """Default user preferences"""
        return {
            "communication_style": "balanced",  # casual, formal, balanced
            "response_length": "medium",        # brief, medium, detailed
            "content_format": "mixed",          # bullets, paragraphs, mixed
            "expertise_level": "intermediate",  # beginner, intermediate, advanced
            "learning_style": "mixed",          # visual, auditory, kinesthetic, mixed
            "language_preference": "vietnamese", # vietnamese, english, mixed
            "notification_frequency": "moderate", # low, moderate, high
            "proactive_suggestions": True,
            "follow_up_reminders": True
        }
    
    # ===============================
    # USER BEHAVIOR TRACKING
    # ===============================
    
    def record_user_interaction(self, user_id: str, interaction_data: Dict[str, Any]):
        """Record user interaction for pattern analysis"""
        try:
            current_time = datetime.now().isoformat()
            interaction_id = str(uuid.uuid4())
            
            # Add to interaction history in user profile
            profile = self.get_user_profile(user_id)
            if not profile:
                profile = {"profile_data": {}}
            
            if "interaction_history" not in profile["profile_data"]:
                profile["profile_data"]["interaction_history"] = []
            
            # Keep only last 50 interactions
            interaction_entry = {
                "interaction_id": interaction_id,
                "timestamp": current_time,
                "interaction_type": interaction_data.get("type", "unknown"),
                "tool_used": interaction_data.get("tool", None),
                "topic": interaction_data.get("topic", None),
                "success": interaction_data.get("success", True),
                "duration": interaction_data.get("duration", None)
            }
            
            profile["profile_data"]["interaction_history"].append(interaction_entry)
            profile["profile_data"]["interaction_history"] = profile["profile_data"]["interaction_history"][-50:]
            
            # Update profile
            self.create_or_update_user_profile(user_id, profile["profile_data"])
            return True
            
        except Exception as e:
            print(f"❌ Error recording user interaction: {e}")
            return False
    
    def get_user_interaction_patterns(self, user_id: str) -> Dict[str, Any]:
        """Analyze user interaction patterns"""
        try:
            profile = self.get_user_profile(user_id)
            if not profile or "interaction_history" not in profile["profile_data"]:
                return {"patterns": {}, "insights": []}
            
            interactions = profile["profile_data"]["interaction_history"]
            
            # Analyze patterns
            patterns = {
                "most_used_tools": {},
                "favorite_topics": {},
                "time_patterns": {},
                "success_rate": 0,
                "interaction_count": len(interactions)
            }
            
            for interaction in interactions:
                # Tool usage patterns
                tool = interaction.get("tool_used")  # FIXED: was "tool"
                if tool:
                    patterns["most_used_tools"][tool] = patterns["most_used_tools"].get(tool, 0) + 1
                
                # Topic patterns  
                topic = interaction.get("topic")
                if topic:
                    patterns["favorite_topics"][topic] = patterns["favorite_topics"].get(topic, 0) + 1
                
                # Time patterns
                timestamp = interaction.get("timestamp", "")
                if timestamp:
                    hour = datetime.fromisoformat(timestamp).hour
                    time_slot = "morning" if 5 <= hour < 12 else "afternoon" if 12 <= hour < 18 else "evening" if 18 <= hour < 22 else "night"
                    patterns["time_patterns"][time_slot] = patterns["time_patterns"].get(time_slot, 0) + 1
            
            # Calculate success rate
            success_count = sum(1 for i in interactions if i.get("success", True))
            patterns["success_rate"] = success_count / len(interactions) if interactions else 0
            
            # Generate insights
            insights = self.generate_user_insights(patterns)
            
            return {"patterns": patterns, "insights": insights}
            
        except Exception as e:
            print(f"❌ Error analyzing interaction patterns: {e}")
            return {"patterns": {}, "insights": []}
    
    def generate_user_insights(self, patterns: Dict[str, Any]) -> List[str]:
        """Generate actionable insights từ user patterns"""
        insights = []
        
        # Tool usage insights
        if patterns["most_used_tools"]:
            top_tool = max(patterns["most_used_tools"], key=patterns["most_used_tools"].get)
            insights.append(f"You frequently use the {top_tool} tool. Consider exploring advanced features!")
        
        # Time pattern insights
        if patterns["time_patterns"]:
            peak_time = max(patterns["time_patterns"], key=patterns["time_patterns"].get)
            insights.append(f"You're most active during the {peak_time}. This might be your optimal learning time!")
        
        # Success rate insights
        if patterns["success_rate"] < 0.8:
            insights.append("Some recent interactions weren't fully successful. Would you like help optimizing your queries?")
        
        # Topic insights
        if patterns["favorite_topics"]:
            top_topic = max(patterns["favorite_topics"], key=patterns["favorite_topics"].get)
            insights.append(f"You've been focusing on {top_topic} lately. Consider reviewing related topics to strengthen connections!")
        
        return insights
    
    # ===============================
    # RECENT ACTIVITY TRACKING
    # ===============================
    
    def get_recent_user_activity(self, user_id: str, days: int = 7) -> Dict[str, Any]:
        """Get recent user activity for context"""
        try:
            profile = self.get_user_profile(user_id)
            if not profile or "interaction_history" not in profile["profile_data"]:
                return {
                    "recent_topics": [], 
                    "recent_tools": [], 
                    "interaction_count": 0,  # FIXED: Add missing field
                    "days_analyzed": days
                }
            
            cutoff_date = datetime.now() - timedelta(days=days)
            recent_interactions = [
                i for i in profile["profile_data"]["interaction_history"]
                if datetime.fromisoformat(i["timestamp"]) > cutoff_date
            ]
            
            recent_topics = list(set([i.get("topic") for i in recent_interactions if i.get("topic")]))
            recent_tools = list(set([i.get("tool_used") for i in recent_interactions if i.get("tool_used")]))  # FIXED: was "tool"
            
            return {
                "recent_topics": recent_topics[-5:],  # Last 5 unique topics
                "recent_tools": recent_tools[-5:],    # Last 5 unique tools
                "interaction_count": len(recent_interactions),  # FIXED: Add this field
                "days_analyzed": days
            }
            
        except Exception as e:
            print(f"❌ Error getting recent activity: {e}")
            return {
                "recent_topics": [], 
                "recent_tools": [], 
                "interaction_count": 0,  # FIXED: Add missing field
                "days_analyzed": days
            }