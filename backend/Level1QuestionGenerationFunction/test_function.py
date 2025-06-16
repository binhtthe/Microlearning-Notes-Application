#!/usr/bin/env python3
import json
import lambda_function

# Test the Level1QuestionGenerationFunction
print("Testing Level1QuestionGenerationFunction...")

test_event = {
    'body': json.dumps({
        'atomId': 'test-atom-123',
        'content': 'Variables are containers for storing data values. In Python, you can create variables by assigning values to them.',
        'level': 1
    })
}

class MockContext:
    def __init__(self):
        self.function_name = 'test'

context = MockContext()

try:
    result = lambda_function.lambda_handler(test_event, context)
    print(f"[OK] Status Code: {result.get('statusCode')}")

    if result.get('statusCode') == 200:
        body = json.loads(result.get('body', '{}'))
        print(f"[OK] Question Type: {body.get('question_type')}")
        print(f"[OK] Question Text: {body.get('text', '')[:100]}...")
        print("[SUCCESS] Level1QuestionGenerationFunction works correctly!")
    else:
        print(f"[ERROR] FAILED: Got status code {result.get('statusCode')}")
        print(f"[ERROR] Body: {result.get('body')}")

except Exception as e:
    print(f"[ERROR] ERROR: {e}")
    import traceback
    traceback.print_exc()
