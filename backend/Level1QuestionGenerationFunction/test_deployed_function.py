#!/usr/bin/env python3
"""
Test script to verify the deployed Level 1 question generation function produces meaningful questions.
"""

import json
import requests
import time

def test_deployed_function():
    """Test the deployed OpenAI-powered question generation function."""
    
    # API endpoint for the deployed function
    api_url = "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/level1/generate-question"
    
    # Test cases with different content types
    test_cases = [
        {
            "name": "Unity Physics Content",
            "content": "Unity Physics provides realistic simulation of physical objects including gravity, collisions, forces, and constraints in 3D and 2D game environments.",
            "expected_quality": "Should test understanding of HOW Unity Physics works, not just recognition"
        },
        {
            "name": "Programming Content", 
            "content": "The print() function in Python displays output to the console by converting arguments to strings and writing them to the standard output stream.",
            "expected_quality": "Should test understanding of WHY and HOW print() works"
        },
        {
            "name": "Database Content",
            "content": "Database indexing improves query performance by creating data structures that allow faster data retrieval, but requires additional storage space and maintenance overhead.",
            "expected_quality": "Should test understanding of trade-offs and when to use indexing"
        }
    ]
    
    print("🧪 Testing Deployed OpenAI Question Generation Function")
    print("=" * 60)
    
    for i, test_case in enumerate(test_cases, 1):
        print(f"\n📝 Test Case {i}: {test_case['name']}")
        print(f"Content: {test_case['content']}")
        print(f"Expected Quality: {test_case['expected_quality']}")
        
        # Test multiple question types
        question_types = ["multiple_choice", "true_false", "fill_in_blank", "flashcard"]
        
        for question_type in question_types:
            try:
                print(f"\n  🔍 Testing {question_type}...")
                
                # Prepare request
                payload = {
                    "atomId": f"test-{i}-{question_type}",
                    "content": test_case['content'],
                    "level": 1,
                    "preferredQuestionTypes": [question_type]
                }
                
                # Call the API
                response = requests.post(
                    api_url,
                    headers={"Content-Type": "application/json"},
                    json=payload,
                    timeout=30
                )
                
                if response.status_code == 200:
                    result = response.json()
                    print(f"    ✅ Generated {result.get('questionType', 'unknown')} question")
                    print(f"    Question: {result.get('questionText', 'N/A')}")
                    
                    if question_type == "multiple_choice":
                        print(f"    Options: {result.get('options', [])}")
                        print(f"    Answer: {result.get('correctAnswer', 'N/A')}")
                    elif question_type == "flashcard":
                        print(f"    Front: {result.get('front', 'N/A')}")
                        print(f"    Back: {result.get('back', 'N/A')}")
                    else:
                        print(f"    Answer: {result.get('correctAnswer', 'N/A')}")
                    
                    print(f"    Hint: {result.get('hint', 'N/A')}")
                    
                    # Analyze question quality
                    quality_score = analyze_question_quality(result.get('questionText', ''), test_case['content'])
                    print(f"    Quality Score: {quality_score}/10")
                    
                else:
                    print(f"    ❌ API Error: {response.status_code} - {response.text}")
                
                # Small delay between requests
                time.sleep(1)
                
            except Exception as e:
                print(f"    ❌ Error: {str(e)}")
        
        print("-" * 50)
    
    print("\n✅ Deployed function testing completed!")
    return True

def analyze_question_quality(question_text, content):
    """Analyze the quality of a generated question."""
    if not question_text:
        return 0
        
    score = 0
    question_lower = question_text.lower()
    
    # Check for knowledge-rich indicators
    knowledge_indicators = [
        "how does", "why would", "what happens when", "which approach",
        "what makes", "how effective", "what advantage", "which benefit",
        "in what situation", "when would you", "how could", "what would happen if",
        "what is the primary", "which method", "how can", "what causes"
    ]
    
    # Positive scoring
    if any(indicator in question_lower for indicator in knowledge_indicators):
        score += 3
        print(f"      ✅ Uses knowledge-rich language")
    
    if "how" in question_lower or "why" in question_lower:
        score += 2
        print(f"      ✅ Tests understanding (how/why)")
    
    if "when" in question_lower or "where" in question_lower:
        score += 1
        print(f"      ✅ Tests application (when/where)")
    
    if len(question_text) > 50:
        score += 1
        print(f"      ✅ Substantial question length")
    
    # Check for specific terminology from content
    content_words = set(content.lower().split())
    question_words = set(question_text.lower().split())
    overlap = len(content_words.intersection(question_words))
    if overlap >= 3:
        score += 2
        print(f"      ✅ Uses specific terminology from content")
    
    # Negative scoring (deduct points for poor patterns)
    poor_patterns = [
        "main concept", "main topic", "main idea",
        "this content", "content about", "content discusses"
    ]
    
    if any(pattern in question_lower for pattern in poor_patterns):
        score -= 3
        print(f"      ❌ Uses generic 'main concept' pattern")
    
    if question_text.startswith("What is") and "main" in question_lower:
        score -= 2
        print(f"      ❌ Generic definition question")
    
    return max(0, min(10, score))

if __name__ == "__main__":
    test_deployed_function()
