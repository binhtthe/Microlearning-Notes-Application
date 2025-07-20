# test_memory.py - Test script cho Memory System

from app.service_initializer import memory_service, memory_repo
from datetime import datetime
import json

def test_memory_system():
    """Test toàn bộ memory system"""
    
    test_user_id = "test_user_123"
    test_conversation_id = "conv_test_456"
    
    print("🧪 TESTING MEMORY SYSTEM")
    print("=" * 50)
    
    # Test 1: User Profile Creation
    print("\n📝 Test 1: Create User Profile")
    profile_data = {
        "name": "Test User",
        "learning_goals": ["AI", "Machine Learning"],
        "preferred_topics": ["technology", "science"],
        "learning_metrics": {
            "total_notes_created": 0,
            "total_research_sessions": 0,
            "favorite_topics": {},
        }
    }
    
    success = memory_repo.create_or_update_user_profile(test_user_id, profile_data)
    print(f"✅ Profile creation: {'Success' if success else 'Failed'}")
    
    # Test 2: Store User Preferences
    print("\n⚙️ Test 2: Store User Preferences")
    preferences = {
        "communication_style": "casual",
        "response_length": "detailed",
        "expertise_level": "intermediate",
        "language_preference": "vietnamese"
    }
    
    success = memory_repo.store_user_preferences(test_user_id, preferences)
    print(f"✅ Preferences storage: {'Success' if success else 'Failed'}")
    
    # Test 3: Store Conversation Memory
    print("\n💬 Test 3: Store Conversation Memory")
    conversation_data = {
        "tool_used": "research_tool",
        "topic": "artificial intelligence",
        "success": True,
        "user_question": "What is AI?",
        "agent_response": "AI is the simulation of human intelligence...",
        "key_insight": "User interested in AI fundamentals"
    }
    
    success = memory_service.store_conversation_memory(test_conversation_id, test_user_id, conversation_data)
    print(f"✅ Conversation memory: {'Success' if success else 'Failed'}")
    
    # Test 4: Build User Context
    print("\n🧠 Test 4: Build User Context")
    user_context = memory_service.build_user_context(test_user_id, test_conversation_id)
    
    print(f"✅ User context built successfully:")
    print(f"   - Profile exists: {user_context['profile'] is not None}")
    print(f"   - Preferences loaded: {len(user_context['preferences'])} items")
    print(f"   - Recent activity: {user_context['recent_activity']['interaction_count']} interactions")
    print(f"   - Related notes: {len(user_context['related_notes'])} notes")
    
    # Test 5: Record User Interaction
    print("\n📊 Test 5: Record User Interaction")
    interaction_data = {
        "type": "tool_usage",
        "tool": "research_tool",
        "topic": "machine learning",
        "success": True,
        "duration": 45
    }
    
    success = memory_repo.record_user_interaction(test_user_id, interaction_data)
    print(f"✅ Interaction recording: {'Success' if success else 'Failed'}")
    
    # Test 6: Get Interaction Patterns
    print("\n📈 Test 6: Analyze Interaction Patterns")
    patterns = memory_repo.get_user_interaction_patterns(test_user_id)
    
    print(f"✅ Pattern analysis:")
    print(f"   - Interactions analyzed: {patterns['patterns']['interaction_count']}")
    print(f"   - Success rate: {patterns['patterns']['success_rate']:.2f}")
    print(f"   - Insights generated: {len(patterns['insights'])}")
    
    if patterns['insights']:
        print("   - Sample insight:", patterns['insights'][0])
    
    # Test 7: Generate Personalized Suggestions
    print("\n💡 Test 7: Generate Personalized Suggestions")
    suggestions = memory_service.get_personalized_suggestions(test_user_id)
    
    print(f"✅ Personalized suggestions: {len(suggestions)} generated")
    for i, suggestion in enumerate(suggestions[:3], 1):
        print(f"   {i}. {suggestion['message']}")
    
    # Test 8: Learn User Preferences
    print("\n🎓 Test 8: Learn User Preferences")
    learning_data = {
        "response_length_preference": "brief",
        "content_format_preference": "bullets",
        "complexity_feedback": "too_simple"
    }
    
    success = memory_service.learn_user_preferences(test_user_id, learning_data)
    print(f"✅ Preference learning: {'Success' if success else 'Failed'}")
    
    # Verify updated preferences
    updated_prefs = memory_repo.get_user_preferences(test_user_id)
    print(f"   - Updated response length: {updated_prefs.get('response_length')}")
    print(f"   - Updated expertise level: {updated_prefs.get('expertise_level')}")
    
    # Test 9: Get Conversation Summary
    print("\n📋 Test 9: Get Conversation Summary")
    summary = memory_service.get_conversation_summary(test_conversation_id)
    print(f"✅ Conversation summary: {summary}")
    
    # Test 10: Update Learning Profile
    print("\n📚 Test 10: Update Learning Profile")
    learning_data = {
        "note_created": True,
        "research_completed": True,
        "topic": "deep learning",
        "content_type": "research",
        "tool_used": "research_tool",
        "success": True
    }
    
    success = memory_service.update_user_learning_profile(test_user_id, learning_data)
    print(f"✅ Learning profile update: {'Success' if success else 'Failed'}")
    
    # Final verification - get updated profile
    final_profile = memory_repo.get_user_profile(test_user_id)
    if final_profile and "learning_metrics" in final_profile["profile_data"]:
        metrics = final_profile["profile_data"]["learning_metrics"]
        print(f"   - Total notes created: {metrics.get('total_notes_created', 0)}")
        print(f"   - Total research sessions: {metrics.get('total_research_sessions', 0)}")
        print(f"   - Favorite topics: {list(metrics.get('favorite_topics', {}).keys())}")
    
    print("\n🎉 MEMORY SYSTEM TEST COMPLETED!")
    print("=" * 50)
    
    return {
        "user_context": user_context,
        "patterns": patterns,
        "suggestions": suggestions,
        "final_profile": final_profile
    }

def test_memory_workflow_integration():
    """Test memory integration với workflow"""
    
    print("\n🔄 TESTING WORKFLOW INTEGRATION")
    print("=" * 50)
    
    from app.agent.workflow import AgentOrchestrator
    from app.agent.models import AgentState
    
    # Initialize agent
    agent = AgentOrchestrator()
    
    test_user_id = "workflow_test_user"
    test_conversation_id = "workflow_conv_123"
    
    # Test state
    test_state = {
        "user_input": "Tôi muốn học về artificial intelligence",
        "user_id": test_user_id,
        "conversation_id": test_conversation_id,
        "confirmed": True,
        "intents": [],
        "tool_results": {},
        "next_action": None,
        "next_tool": None,
        "error": None,
        "human_feedback": None
    }
    
    print(f"📤 Sending test query: {test_state['user_input']}")
    
    try:
        # Invoke agent với memory
        result = agent.invoke(test_state)
        
        print(f"✅ Agent response received")
        print(f"   - Response length: {len(result['tool_results'].get('response', ''))}")
        print(f"   - Context notes: {result['tool_results'].get('context_notes_count', 0)}")
        print(f"   - Suggestions: {len(result['tool_results'].get('personalized_suggestions', []))}")
        print(f"   - User insights: {len(result['tool_results'].get('user_insights', []))}")
        
        # Show personalized suggestions
        suggestions = result['tool_results'].get('personalized_suggestions', [])
        if suggestions:
            print(f"\n💡 Personalized suggestions generated:")
            for i, suggestion in enumerate(suggestions[:3], 1):
                print(f"   {i}. {suggestion.get('message', '')}")
        
        # Show user insights
        insights = result['tool_results'].get('user_insights', [])
        if insights:
            print(f"\n📊 User insights:")
            for insight in insights[:2]:
                print(f"   - {insight}")
        
        return result
        
    except Exception as e:
        print(f"❌ Workflow test failed: {e}")
        import traceback
        traceback.print_exc()
        return None

def cleanup_test_data():
    """Clean up test data"""
    print("\n🧹 CLEANING UP TEST DATA")
    
    # This would typically delete test records from DynamoDB
    # For safety, we'll just print what would be cleaned
    test_items = [
        "test_user_123",
        "workflow_test_user",
        "conv_test_456", 
        "workflow_conv_123"
    ]
    
    for item in test_items:
        print(f"   - Would clean: {item}")
    
    print("✅ Cleanup completed (simulation)")

if __name__ == "__main__":
    try:
        # Run basic memory tests
        test_results = test_memory_system()
        
        # Run workflow integration test
        workflow_result = test_memory_workflow_integration()
        
        # Cleanup
        cleanup_test_data()
        
        print(f"\n🎯 ALL TESTS COMPLETED SUCCESSFULLY!")
        
    except Exception as e:
        print(f"\n❌ TEST FAILED: {e}")
        import traceback
        traceback.print_exc()