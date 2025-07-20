#!/usr/bin/env python3
"""
Quick test to verify OpenAI dependency fix
"""

import json
import os
import sys

def test_openai_import():
    """Test if OpenAI can be imported"""
    print("🔍 Testing OpenAI Import...")
    
    try:
        import openai
        from openai import OpenAI
        print(f"✅ OpenAI imported successfully")
        print(f"   Version: {openai.__version__}")
        return True
    except ImportError as e:
        print(f"❌ OpenAI import failed: {str(e)}")
        return False

def test_lambda_function():
    """Test lambda function with OpenAI"""
    print("\n🧪 Testing Lambda Function...")
    
    # Set API key
    os.environ['OPENAI_API_KEY'] = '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'
    
    try:
        from lambda_function import lambda_handler
        
        # Simple test event
        event = {
            'body': json.dumps({
                'questionData': {
                    'scenario': 'Quick test scenario',
                    'primaryQuestion': 'Test OpenAI integration',
                    'difficultyLevel': 'medium',
                    'keyConcepts': ['testing']
                },
                'userResponse': 'This is a test response to verify OpenAI integration works.',
                'atomContent': 'Test content',
                'context': 'Test context'
            })
        }
        
        result = lambda_handler(event, {})
        
        if result.get('statusCode') == 200:
            print("✅ Lambda function executed successfully")
            body = json.loads(result['body'])
            print(f"   Score: {body.get('score')}")
            print(f"   Pass: {body.get('isCorrect')}")
            return True
        else:
            print(f"❌ Lambda function failed: {result.get('statusCode')}")
            return False
            
    except Exception as e:
        print(f"❌ Lambda function test failed: {str(e)}")
        return False
    finally:
        if 'OPENAI_API_KEY' in os.environ:
            del os.environ['OPENAI_API_KEY']

def main():
    print("🔧 OPENAI DEPENDENCY FIX TEST")
    print("="*40)
    
    # Test 1: OpenAI import
    import_ok = test_openai_import()
    
    # Test 2: Lambda function
    if import_ok:
        lambda_ok = test_lambda_function()
        
        if lambda_ok:
            print("\n🎉 ALL TESTS PASSED!")
            print("✅ OpenAI dependency is working")
            print("✅ Lambda function is functional")
            print("✅ Ready for deployment")
        else:
            print("\n⚠️  OpenAI imports but Lambda function has issues")
    else:
        print("\n❌ OpenAI dependency not available")
        print("💡 Run: pip install openai")

if __name__ == "__main__":
    main()
