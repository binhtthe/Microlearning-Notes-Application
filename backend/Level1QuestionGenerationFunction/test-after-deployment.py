#!/usr/bin/env python3
"""
Test script to verify Level1QuestionGenerationFunction works after deployment.
This tests the Lambda function directly via API Gateway.
"""

import json
import requests
import time

# Configuration
LAMBDA_API_URL = "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/level1/generate-question"
TEST_CONTENT = "Data compression is the process of encoding information using fewer bits than the original representation."

def test_lambda_function_direct(question_type):
    """Test the Lambda function directly via API Gateway."""
    print(f"\n🧪 Testing Lambda function with question type: {question_type}")
    
    payload = {
        "atomId": "test-atom-123",
        "content": TEST_CONTENT,
        "level": 1,
        "lastQuestionType": "multiple_choice",
        "preferredQuestionTypes": [question_type]
    }
    
    try:
        print(f"📤 Sending request to: {LAMBDA_API_URL}")
        print(f"📋 Payload: {json.dumps(payload, indent=2)}")
        
        response = requests.post(
            LAMBDA_API_URL,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        
        print(f"📊 Response Status: {response.status_code}")
        
        if response.status_code == 200:
            result = response.json()
            generated_type = result.get("questionType", "unknown")
            question_text = result.get("questionText", "No question text")
            
            print(f"✅ Success!")
            print(f"🎯 Generated Type: {generated_type}")
            print(f"📝 Question: {question_text[:100]}...")
            
            if generated_type == question_type:
                print(f"🎉 PASS: Correct question type generated!")
                return True
            else:
                print(f"❌ FAIL: Expected {question_type}, got {generated_type}")
                return False
        else:
            print(f"❌ HTTP Error: {response.status_code}")
            print(f"📄 Response: {response.text}")
            
            if response.status_code == 500:
                print("💡 This likely means the dependencies are still missing.")
                print("   Try running the deployment script again.")
            
            return False
            
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return False

def main():
    """Test the Lambda function after deployment."""
    print("🚀 Testing Level1QuestionGenerationFunction After Deployment")
    print("=" * 70)
    print("This test verifies that the Lambda function dependencies are fixed")
    print("and the function can generate questions correctly.")
    print("=" * 70)
    
    question_types = ["true_false", "fill_in_blank", "multiple_choice", "flashcard"]
    
    results = {}
    for question_type in question_types:
        success = test_lambda_function_direct(question_type)
        results[question_type] = success
        time.sleep(2)  # Small delay between requests
    
    # Summary
    print("\n" + "=" * 70)
    print("📊 DEPLOYMENT TEST RESULTS")
    print("=" * 70)
    
    success_count = sum(results.values())
    total_count = len(question_types)
    
    for question_type, success in results.items():
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {question_type}")
    
    print(f"\n📈 Overall: {success_count}/{total_count} tests passed")
    
    if success_count == total_count:
        print("🎉 DEPLOYMENT SUCCESSFUL!")
        print("✅ All dependencies are working correctly")
        print("✅ OpenAI integration is functional")
        print("✅ Question type selection is working")
        print("\n🎯 The frontend should now generate correct question types!")
    elif success_count > 0:
        print("⚠️  PARTIAL SUCCESS:")
        print("✅ Dependencies are installed (no more 500 errors)")
        print("⚠️  Some question types may need adjustment")
    else:
        print("❌ DEPLOYMENT FAILED:")
        print("❌ Dependencies are still missing or function has errors")
        print("💡 Try running the deployment script again")
    
    return success_count == total_count

if __name__ == "__main__":
    success = main()
    exit(0 if success else 1)
