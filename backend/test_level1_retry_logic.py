#!/usr/bin/env python3
"""
Comprehensive test for Level 1 retry logic with question type selection and regeneration.
Tests the specific behavior requirements:

1. Attempt 1: User selects question type → System generates question
2. Attempt 2-3: User selects question type → System ALWAYS generates NEW question
   - Case A: Different question type → Generate new question of new type
   - Case B: Same question type → Generate new variation of same type

This test validates that users never see the exact same question twice.
"""

import json
import requests
from datetime import datetime
import time

def test_level1_retry_logic():
    """Test the comprehensive Level 1 retry logic"""
    
    # API Gateway endpoint
    base_url = "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com"
    
    # Test data
    user_id = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6"
    
    print(f"🧪 Testing Level 1 Retry Logic Implementation")
    print(f"👤 User ID: {user_id}")
    print("=" * 80)
    
    # Step 1: Start a new unified session
    print("📋 Step 1: Starting new unified session...")
    
    start_url = f"{base_url}/reviews/unified/sessions"
    start_payload = {
        "userId": user_id,
        "maxAtoms": 1,  # Only test with 1 atom for focused testing
        "settings": {
            "showHints": True,
            "useAIEvaluation": True,
            "useRAGContext": True,
            "enableDetailedFeedback": True,
            "trackResponseTime": True
        }
    }
    
    try:
        response = requests.post(start_url, json=start_payload, timeout=30)
        if response.status_code == 200:
            result = response.json()
            if result.get('success') and result.get('data', {}).get('sessionId'):
                session_id = result['data']['sessionId']
                current_atom = result['data']['currentAtom']
                atom_id = current_atom['atomId']
                print(f"✅ Session started: {session_id}")
                print(f"📝 Testing with atom: {atom_id}")
                print(f"📖 Atom title: {current_atom.get('title', 'No title')}")
            else:
                print(f"❌ No atoms available for testing: {result}")
                return
        else:
            print(f"❌ Failed to start session: {response.status_code}")
            return
    except Exception as e:
        print(f"❌ Error starting session: {e}")
        return
    
    print("-" * 80)
    
    # Test scenarios - specifically testing attempt 1 and 3 same type
    test_scenarios = [
        {
            "attempt": 1,
            "question_type": "multiple_choice",
            "expected_behavior": "Generate new multiple choice question",
            "answer": "Wrong Answer 1"
        },
        {
            "attempt": 2,
            "question_type": "true_false",  # Different type from attempt 1
            "expected_behavior": "Generate NEW true/false question (Case A: Different type)",
            "answer": "Wrong Answer 2"
        },
        {
            "attempt": 3,
            "question_type": "multiple_choice",  # SAME type as attempt 1 (critical test case)
            "expected_behavior": "Generate NEW multiple choice question variation (avoiding repetition of attempt 1)",
            "answer": "Wrong Answer 3"
        }
    ]
    
    questions_generated = []
    
    for scenario in test_scenarios:
        attempt_num = scenario["attempt"]
        question_type = scenario["question_type"]
        expected_behavior = scenario["expected_behavior"]
        wrong_answer = scenario["answer"]
        
        print(f"📋 Step {attempt_num + 1}: Testing Attempt {attempt_num}")
        print(f"🎯 Question Type: {question_type}")
        print(f"📝 Expected: {expected_behavior}")
        
        # Generate question
        question_url = f"{base_url}/reviews/unified/sessions/{session_id}/questions"
        question_payload = {
            "userId": user_id,
            "atomId": atom_id,
            "level": 1,
            "questionType": question_type
        }
        
        try:
            response = requests.post(question_url, json=question_payload, timeout=30)
            if response.status_code == 200:
                result = response.json()
                if result.get('success'):
                    question_data = result['data']['currentQuestion']
                    question_text = question_data.get('question', 'No question text')
                    actual_type = question_data.get('questionType', 'Unknown')
                    question_id = question_data.get('questionId', 'No ID')
                    message = result.get('message', 'No message')
                    
                    print(f"✅ Question generated successfully")
                    print(f"🔧 Type: {actual_type}")
                    print(f"❓ Question: {question_text[:100]}...")
                    print(f"🆔 Question ID: {question_id}")
                    print(f"💬 Message: {message}")
                    
                    # Store question info for comparison
                    questions_generated.append({
                        "attempt": attempt_num,
                        "type": actual_type,
                        "text": question_text,
                        "id": question_id,
                        "message": message
                    })
                    
                    # Validate question type matches request
                    if actual_type == question_type:
                        print(f"✅ Question type matches request")
                    else:
                        print(f"❌ Question type mismatch: requested {question_type}, got {actual_type}")
                        
                else:
                    print(f"❌ Failed to generate question: {result}")
                    continue
            else:
                print(f"❌ HTTP Error: {response.status_code}")
                continue
        except Exception as e:
            print(f"❌ Error generating question: {e}")
            continue
        
        # Submit wrong answer (except for the last attempt)
        if attempt_num < 3:
            print(f"📤 Submitting incorrect answer...")
            
            answer_url = f"{base_url}/reviews/unified/sessions/{session_id}/answers"
            answer_payload = {
                "userId": user_id,
                "atomId": atom_id,
                "level": 1,
                "userAnswer": wrong_answer,
                "responseTimeMs": 3000
            }
            
            try:
                response = requests.post(answer_url, json=answer_payload, timeout=30)
                if response.status_code == 200:
                    result = response.json()
                    if result.get('success'):
                        feedback = result['data']['currentAtom']['level1Attempts'][-1]['evaluationResult']
                        is_correct = feedback.get('isCorrect', True)
                        score = feedback.get('score', 0)
                        next_action = result['data'].get('nextAction', 'Unknown')
                        
                        print(f"✅ Answer submitted")
                        print(f"❌ Correct: {is_correct}")
                        print(f"📊 Score: {score}")
                        print(f"🎯 Next Action: {next_action}")
                        
                        if not is_correct and next_action == "select_question_type":
                            print(f"✅ System correctly requesting question type selection for retry")
                        else:
                            print(f"❌ Unexpected behavior: correct={is_correct}, action={next_action}")
                            
                    else:
                        print(f"❌ Failed to submit answer: {result}")
                        continue
                else:
                    print(f"❌ HTTP Error: {response.status_code}")
                    continue
            except Exception as e:
                print(f"❌ Error submitting answer: {e}")
                continue
        
        print("-" * 80)
        time.sleep(1)  # Brief pause between attempts
    
    # Analysis of results
    print("📊 ANALYSIS OF RETRY LOGIC:")
    print("=" * 80)
    
    if len(questions_generated) >= 2:
        # Check if questions are different
        q1 = questions_generated[0]
        q2 = questions_generated[1]
        
        print(f"🔍 Attempt 1 vs Attempt 2 (Different Types):")
        print(f"   Attempt 1: {q1['type']} - ID: {q1['id']}")
        print(f"   Attempt 2: {q2['type']} - ID: {q2['id']}")
        
        if q1['id'] != q2['id']:
            print(f"✅ SUCCESS: Different question IDs - new question generated")
        else:
            print(f"❌ FAILURE: Same question ID - question was reused")
            
        if q1['text'] != q2['text']:
            print(f"✅ SUCCESS: Different question text - content varies")
        else:
            print(f"❌ FAILURE: Same question text - content identical")
    
    if len(questions_generated) >= 3:
        q1 = questions_generated[0]
        q2 = questions_generated[1]
        q3 = questions_generated[2]

        print(f"\n🔍 Attempt 2 vs Attempt 3 (Different Types):")
        print(f"   Attempt 2: {q2['type']} - ID: {q2['id']}")
        print(f"   Attempt 3: {q3['type']} - ID: {q3['id']}")

        if q2['id'] != q3['id']:
            print(f"✅ SUCCESS: Different question IDs - new question generated")
        else:
            print(f"❌ FAILURE: Same question ID - question was reused")

        if q2['text'] != q3['text']:
            print(f"✅ SUCCESS: Different question text - content varies")
        else:
            print(f"❌ FAILURE: Same question text - content identical")

        print(f"\n🔍 CRITICAL TEST - Attempt 1 vs Attempt 3 (Same Type: {q1['type']} vs {q3['type']}):")
        print(f"   Attempt 1: {q1['type']} - ID: {q1['id']}")
        print(f"   Attempt 3: {q3['type']} - ID: {q3['id']}")

        if q1['type'] == q3['type']:
            print(f"✅ CONFIRMED: Both attempts use same question type ({q1['type']})")

            if q1['id'] != q3['id']:
                print(f"✅ SUCCESS: Different question IDs - no repetition of attempt 1")
            else:
                print(f"❌ CRITICAL FAILURE: Same question ID - attempt 1 question was reused!")

            if q1['text'] != q3['text']:
                print(f"✅ SUCCESS: Different question text - proper variation generated")
            else:
                print(f"❌ CRITICAL FAILURE: Same question text - exact repetition of attempt 1!")
        else:
            print(f"❓ NOTE: Question types differ ({q1['type']} vs {q3['type']}) - this test case doesn't apply")
    
    print("\n🏁 Test completed!")
    print("📋 Summary:")
    for i, q in enumerate(questions_generated, 1):
        print(f"   Attempt {i}: {q['type']} - {q['message']}")

if __name__ == "__main__":
    test_level1_retry_logic()
