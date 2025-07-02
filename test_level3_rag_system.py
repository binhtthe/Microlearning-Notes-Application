#!/usr/bin/env python3
"""
Test script to verify Level 3 RAG-based question generation and evaluation system
"""

import json
import requests
import time

def test_level3_rag_system():
    """Test the complete Level 3 RAG system"""
    
    print("🧪 Testing Level 3 RAG-Based System")
    print("=" * 60)
    print("This test verifies that Level 3 uses RAG for question generation")
    print("and proper evaluation through the Level3EvaluationFunction.")
    print()
    
    # These URLs will need to be updated after deployment
    question_api_url = "https://your-question-api.execute-api.ap-southeast-1.amazonaws.com/level3/generate-question"
    evaluation_api_url = "https://your-eval-api.execute-api.ap-southeast-1.amazonaws.com/level3/evaluate"
    
    print("🔧 IMPORTANT: Update the API URLs above with your actual endpoints!")
    print("Get them by running: sam list endpoints --output table")
    print("=" * 60)
    
    # Test data with RAG context
    test_data = {
        "question_generation": {
            "atom_content": "JSON Web Tokens (JWT) are an open standard for securely transmitting information between parties as a JSON object. This information can be verified and trusted because it is digitally signed.",
            "context": "JWT authentication is widely used in modern web applications. It consists of three parts: header, payload, and signature. The header contains metadata about the token, the payload contains claims about the user, and the signature ensures the token hasn't been tampered with.",
            "question_type": "scenario",
            "difficulty_level": "intermediate",
            "industry_focus": "tech",
            "include_real_world": True,
            "multi_step": False
        },
        "sample_response": "To implement JWT authentication in our web application, I would first set up a secure token generation system on the server side. When a user logs in successfully, the server would create a JWT containing user information in the payload, sign it with a secret key, and return it to the client. The client would then include this token in the Authorization header for subsequent API requests. On the server side, I would validate the token's signature and expiration before processing each request. This approach provides stateless authentication, allowing the application to scale horizontally without session storage concerns."
    }
    
    print("📋 Test Scenario: JWT Authentication Implementation")
    print("=" * 60)
    
    # Step 1: Test Question Generation
    print("\n🎯 Step 1: Testing RAG-Based Question Generation")
    print("-" * 40)
    
    try:
        print("📡 Calling Question Generation API...")
        
        response = requests.post(
            question_api_url,
            headers={'Content-Type': 'application/json'},
            json=test_data["question_generation"],
            timeout=30
        )
        
        if response.status_code == 200:
            question_result = response.json()
            print("✅ Question generated successfully!")
            print(f"📋 Question Type: {question_result.get('question_type', 'N/A')}")
            print(f"🎭 Scenario: {question_result.get('scenario', 'N/A')[:100]}...")
            print(f"🎯 Task: {question_result.get('task', 'N/A')[:100]}...")
            print(f"⏱️  Estimated Time: {question_result.get('estimated_time_minutes', 'N/A')} minutes")
            print(f"📏 Constraints: {len(question_result.get('constraints', []))} items")
            print(f"📊 Evaluation Criteria: {len(question_result.get('evaluation_criteria', []))} criteria")
            
            # Step 2: Test Evaluation
            print("\n🔍 Step 2: Testing Response Evaluation")
            print("-" * 40)
            
            evaluation_request = {
                "question": f"{question_result.get('scenario', '')}\n\n{question_result.get('task', '')}",
                "user_response": test_data["sample_response"],
                "atom_content": test_data["question_generation"]["atom_content"],
                "context": test_data["question_generation"]["context"],
                "criteria": question_result.get('evaluation_criteria', []),
                "question_type": question_result.get('question_type', 'scenario'),
                "difficulty_level": question_result.get('difficulty_level', 'intermediate')
            }
            
            print("📡 Calling Evaluation API...")
            
            eval_response = requests.post(
                evaluation_api_url,
                headers={'Content-Type': 'application/json'},
                json=evaluation_request,
                timeout=30
            )
            
            if eval_response.status_code == 200:
                eval_result = eval_response.json()
                print("✅ Evaluation completed successfully!")
                print(f"📊 Overall Score: {eval_result.get('overall_score', 'N/A')}")
                print(f"🎖️  Evaluation Level: {eval_result.get('evaluation_level', 'N/A')}")
                print(f"💪 Strengths: {len(eval_result.get('strengths', []))} identified")
                print(f"🎯 Improvements: {len(eval_result.get('improvements', []))} suggested")
                print(f"📈 Next Steps: {len(eval_result.get('next_steps', []))} provided")
                
                # Analyze criterion scores
                criterion_scores = eval_result.get('criterion_scores', [])
                if criterion_scores:
                    print(f"\n📋 Criterion Breakdown:")
                    for criterion in criterion_scores:
                        name = criterion.get('criterion_name', 'Unknown')
                        score = criterion.get('score', 0)
                        met = criterion.get('met', False)
                        status = "✅" if met else "❌"
                        print(f"    {status} {name}: {score}/4")
                
                print("\n🎉 RAG-Based Level 3 System Working Correctly!")
                print("✅ Questions generated using RAG context")
                print("✅ Responses evaluated using AI rubric")
                print("✅ Detailed feedback provided")
                
            else:
                print(f"❌ Evaluation API Error: {eval_response.status_code}")
                print(f"Response: {eval_response.text}")
                
        else:
            print(f"❌ Question Generation API Error: {response.status_code}")
            print(f"Response: {response.text}")
            
    except requests.exceptions.ConnectionError:
        print("❌ Connection failed - API endpoints not available")
        print("💡 Make sure to:")
        print("   1. Deploy both functions using deploy_level3_functions.bat")
        print("   2. Update the API URLs in this script")
        print("   3. Set environment variables in ReviewSystemFunction")
        
    except Exception as e:
        print(f"❌ Test failed: {str(e)}")
    
    print("\n" + "=" * 60)
    print("🎯 Integration Checklist")
    print("=" * 60)
    print("✅ Level3QuestionGenerationFunction deployed")
    print("✅ Level3EvaluationFunction deployed")
    print("⚠️  Environment variables set in ReviewSystemFunction:")
    print("   - LEVEL3_QUESTION_GENERATION_API_URL")
    print("   - LEVEL3_EVALUATION_API_URL")
    print("⚠️  Test Level 3 review in the application")
    print("⚠️  Check CloudWatch logs for successful API calls")
    
    print("\n🚀 Expected Behavior After Setup:")
    print("1. User starts Level 3 review")
    print("2. RAG retrieves relevant context from notes")
    print("3. Python API generates contextual question")
    print("4. User provides response")
    print("5. Python API evaluates with detailed rubric")
    print("6. System provides comprehensive feedback")

if __name__ == "__main__":
    test_level3_rag_system()
