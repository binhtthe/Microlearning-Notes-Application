#!/usr/bin/env python3
import json
import lambda_function

# Test the Level2EvaluationFunction
print("Testing Level2EvaluationFunction...")

test_event = {
    'body': json.dumps({
        'user_answer': 'Object-oriented programming is a way of writing code that uses objects. Objects contain both data and methods that work on that data. This makes code more organized and reusable.',
        'note_paragraph': 'Object-oriented programming is a programming paradigm based on the concept of objects, which can contain data and code. Data in the form of fields (often known as attributes or properties), and code, in the form of procedures (often known as methods).',
        'key_concepts': ['object-oriented programming', 'objects', 'data', 'methods', 'paradigm']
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
        print(f"[OK] Score: {body.get('score')}")
        print(f"[OK] Evaluation Level: {body.get('evaluation_level')}")
        print(f"[OK] Is Correct: {body.get('is_correct')}")
        print(f"[OK] Semantic Similarity: {body.get('semantic_similarity'):.2f}")
        print(f"[OK] Concept Coverage: {body.get('concept_coverage'):.2f}")
        print(f"[OK] Should Unlock Level 3: {body.get('should_unlock_level3')}")
        print("[SUCCESS] Level2EvaluationFunction works correctly!")
    else:
        print(f"[ERROR] FAILED: Got status code {result.get('statusCode')}")
        print(f"[ERROR] Body: {result.get('body')}")

except Exception as e:
    print(f"[ERROR] ERROR: {e}")
    import traceback
    traceback.print_exc()
