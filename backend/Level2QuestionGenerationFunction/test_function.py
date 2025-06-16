#!/usr/bin/env python3
import json
import lambda_function

# Test the Level2QuestionGenerationFunction
print("Testing Level2QuestionGenerationFunction...")

test_event = {
    'body': json.dumps({
        'atom_id': 'test-atom-123',
        'note_paragraph': 'Object-oriented programming is a programming paradigm based on the concept of objects, which can contain data and code. Data in the form of fields (often known as attributes or properties), and code, in the form of procedures (often known as methods).'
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
        print(f"[OK] Question Text: {body.get('question_text', '')[:100]}...")
        print(f"[OK] Min Words: {body.get('min_words')}")
        print(f"[OK] Max Characters: {body.get('max_characters')}")
        print("[SUCCESS] Level2QuestionGenerationFunction works correctly!")
    else:
        print(f"[ERROR] FAILED: Got status code {result.get('statusCode')}")
        print(f"[ERROR] Body: {result.get('body')}")

except Exception as e:
    print(f"[ERROR] ERROR: {e}")
    import traceback
    traceback.print_exc()
