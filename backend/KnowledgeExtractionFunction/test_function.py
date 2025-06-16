#!/usr/bin/env python3
import json
import os
import lambda_function

# Set the OpenAI API key
os.environ['OPENAI_API_KEY'] = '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'

# Test the KnowledgeExtractionFunction
print("Testing KnowledgeExtractionFunction with OpenAI API key...")

test_event = {
    'body': json.dumps({
        'content': 'Machine learning is a subset of artificial intelligence that enables computers to learn and make decisions without being explicitly programmed. It uses algorithms to analyze data, identify patterns, and make predictions. Common applications include image recognition, natural language processing, and recommendation systems.',
        'userId': 'test-user-123',
        'noteId': 'test-note-456'
    })
}

class MockContext:
    def __init__(self):
        self.function_name = 'test'
        self.memory_limit_in_mb = 128
        self.invoked_function_arn = 'test'
        self.aws_request_id = 'test'

context = MockContext()

try:
    result = lambda_function.lambda_handler(test_event, context)
    print(f"[OK] Status Code: {result.get('statusCode')}")

    if result.get('statusCode') == 200:
        print("[SUCCESS] KnowledgeExtractionFunction works correctly with OpenAI API!")
        body = json.loads(result.get('body', '{}'))
        print(f"[OK] Total Concepts: {body.get('TotalConcepts')}")
        print(f"[OK] Chunks Processed: {body.get('ChunksProcessed')}")
        print(f"[OK] Success: {body.get('Success')}")

        # Show some extracted atoms
        extracted_atoms = body.get('ExtractedAtoms', [])
        if extracted_atoms:
            print(f"[OK] Sample Extracted Atoms:")
            for i, atom in enumerate(extracted_atoms[:3]):  # Show first 3 atoms
                print(f"   {i+1}. {atom.get('Title')}: {atom.get('Content')[:100]}...")
                print(f"      Importance: {atom.get('ImportanceScore')}, Difficulty: {atom.get('DifficultyScore')}")
    elif result.get('statusCode') == 500:
        body = json.loads(result.get('body', '{}'))
        print(f"[ERROR] ERROR: {body.get('Error')}")
        print(f"[ERROR] Message: {body.get('Message')}")
    else:
        print(f"[ERROR] FAILED: Got unexpected status code {result.get('statusCode')}")
        print(f"[ERROR] Body: {result.get('body')}")

except Exception as e:
    print(f"[ERROR] ERROR: {e}")
    import traceback
    traceback.print_exc()
