#!/usr/bin/env python3
"""
Simple test script to verify OpenAI integration works.
"""

import os
import sys

# Set the API key directly for testing
os.environ['OPENAI_API_KEY'] = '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'

try:
    print("Testing OpenAI connection...")
    
    from openai import OpenAI
    client = OpenAI()
    
    print("✓ OpenAI client initialized successfully")
    
    # Test a simple API call
    print("Testing API call...")
    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "user", "content": "Say hello"}
        ],
        max_tokens=10
    )
    
    print(f"✓ API call successful: {response.choices[0].message.content}")
    
    # Test our question generator
    print("\nTesting question generator...")
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    
    from modules.openai_question_generator import OpenAIQuestionGenerator
    
    generator = OpenAIQuestionGenerator()
    print("✓ Question generator initialized")
    
    # Generate a test question
    content = "Photosynthesis is the process by which plants convert sunlight, carbon dioxide, and water into glucose and oxygen."
    
    question = generator.generate_question(
        atom_id="test_atom",
        content=content,
        question_type="multiple_choice"
    )
    
    print("✓ Question generated successfully!")
    print(f"Question: {question.text}")
    print(f"Answer: {question.correct_answer}")
    print(f"Options: {question.options}")
    
    print("\n🎉 All tests passed!")
    
except Exception as e:
    print(f"❌ Test failed: {str(e)}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
