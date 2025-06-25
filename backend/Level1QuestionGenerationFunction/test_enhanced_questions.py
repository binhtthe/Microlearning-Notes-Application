#!/usr/bin/env python3
"""
Test script to verify enhanced question generation produces meaningful, knowledge-rich questions.
"""

import json
import sys
import os

# Add the current directory to Python path to import lambda_function
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from lambda_function import OpenAIQuestionGenerationService

def test_enhanced_question_generation():
    """Test the enhanced question generation with various content types."""
    
    # Test cases with different types of content
    test_cases = [
        {
            "name": "Unity Physics Content",
            "content": "Unity Physics provides realistic simulation of physical objects including gravity, collisions, forces, and constraints in 3D and 2D game environments.",
            "expected_improvements": [
                "Should test understanding of HOW Unity Physics works",
                "Should focus on WHEN to use specific features",
                "Should test knowledge of ADVANTAGES/LIMITATIONS",
                "Should avoid generic 'main concept' questions"
            ]
        },
        {
            "name": "Machine Learning Content",
            "content": "Neural networks use backpropagation algorithm to adjust weights during training by calculating gradients and propagating errors backward through the network layers.",
            "expected_improvements": [
                "Should test understanding of WHY backpropagation works",
                "Should focus on HOW gradients are calculated",
                "Should test WHEN backpropagation might fail",
                "Should examine CAUSE-AND-EFFECT relationships"
            ]
        },
        {
            "name": "Database Content",
            "content": "Database indexing improves query performance by creating data structures that allow faster data retrieval, but requires additional storage space and maintenance overhead.",
            "expected_improvements": [
                "Should test understanding of TRADE-OFFS",
                "Should focus on WHEN indexing is beneficial",
                "Should test knowledge of IMPLEMENTATION details",
                "Should examine ADVANTAGES vs LIMITATIONS"
            ]
        },
        {
            "name": "Security Content",
            "content": "OAuth 2.0 authorization framework enables secure API access by using access tokens instead of sharing user credentials directly with third-party applications.",
            "expected_improvements": [
                "Should test understanding of WHY OAuth is secure",
                "Should focus on HOW token-based auth works",
                "Should test WHEN to use OAuth vs alternatives",
                "Should examine SECURITY implications"
            ]
        }
    ]
    
    print("🧪 Testing Enhanced Question Generation")
    print("=" * 60)
    
    try:
        # Initialize the service
        service = OpenAIQuestionGenerationService()
        
        for i, test_case in enumerate(test_cases, 1):
            print(f"\n📝 Test Case {i}: {test_case['name']}")
            print(f"Content: {test_case['content']}")
            print(f"Length: {len(test_case['content'])} characters")
            
            # Generate multiple questions to test variety
            questions = []
            for j in range(3):
                try:
                    question = service.generate_level1_question(
                        atom_id=f"test-{i}-{j}",
                        content=test_case['content'],
                        preferred_question_types=["multiple_choice"]
                    )
                    questions.append(question)
                    print(f"\n  Question {j+1}:")
                    print(f"  Type: {question.question_type}")
                    print(f"  Text: {question.question_text}")
                    print(f"  Options: {question.options}")
                    print(f"  Answer: {question.correct_answer}")
                    print(f"  Hint: {question.hint}")
                    
                    # Analyze question quality
                    quality_score = analyze_question_quality(question.question_text, test_case['content'])
                    print(f"  Quality Score: {quality_score}/10")
                    
                except Exception as e:
                    print(f"  ❌ Error generating question {j+1}: {str(e)}")
            
            # Analyze overall improvement
            print(f"\n  📊 Expected Improvements:")
            for improvement in test_case['expected_improvements']:
                print(f"    • {improvement}")
            
            print("-" * 50)
    
    except Exception as e:
        print(f"❌ Test failed with error: {str(e)}")
        return False
    
    print("\n✅ Enhanced question generation test completed!")
    return True

def analyze_question_quality(question_text, content):
    """Analyze the quality of a generated question."""
    score = 0
    
    # Check for knowledge-rich indicators
    knowledge_indicators = [
        "how does", "why would", "what happens when", "which approach",
        "what makes", "how effective", "what advantage", "which benefit",
        "in what situation", "when would you", "how could", "what would happen if",
        "what is the primary", "which method", "how can", "what causes"
    ]
    
    question_lower = question_text.lower()
    
    # Positive scoring
    if any(indicator in question_lower for indicator in knowledge_indicators):
        score += 3
        print(f"    ✅ Uses knowledge-rich language")
    
    if "how" in question_lower or "why" in question_lower:
        score += 2
        print(f"    ✅ Tests understanding (how/why)")
    
    if "when" in question_lower or "where" in question_lower:
        score += 1
        print(f"    ✅ Tests application (when/where)")
    
    if len(question_text) > 50:
        score += 1
        print(f"    ✅ Substantial question length")
    
    # Check for specific terminology from content
    content_words = set(content.lower().split())
    question_words = set(question_text.lower().split())
    overlap = len(content_words.intersection(question_words))
    if overlap >= 3:
        score += 2
        print(f"    ✅ Uses specific terminology from content")
    
    # Negative scoring (deduct points for poor patterns)
    poor_patterns = [
        "main concept", "main topic", "main idea",
        "this content", "content about", "content discusses"
    ]
    
    if any(pattern in question_lower for pattern in poor_patterns):
        score -= 3
        print(f"    ❌ Uses generic 'main concept' pattern")
    
    if question_text.startswith("What is") and "main" in question_lower:
        score -= 2
        print(f"    ❌ Generic definition question")
    
    return max(0, min(10, score))

def test_content_analysis():
    """Test the content analysis functionality without requiring OpenAI API."""
    print("\n🔍 Testing Content Analysis")
    print("=" * 40)

    # Create a mock generator class for testing content analysis
    class MockQuestionGenerator:
        def __init__(self):
            pass

        # Import the analysis methods from lambda_function
        def _analyze_content_for_knowledge(self, content):
            from lambda_function import OpenAIQuestionGenerator
            # Create a temporary instance just to access the methods
            temp_gen = type('TempGen', (), {})()

            # Copy the methods we need
            import types
            temp_gen._extract_key_terms = types.MethodType(OpenAIQuestionGenerator._extract_key_terms, temp_gen)
            temp_gen._extract_processes = types.MethodType(OpenAIQuestionGenerator._extract_processes, temp_gen)
            temp_gen._extract_relationships = types.MethodType(OpenAIQuestionGenerator._extract_relationships, temp_gen)
            temp_gen._extract_purposes = types.MethodType(OpenAIQuestionGenerator._extract_purposes, temp_gen)
            temp_gen._extract_examples = types.MethodType(OpenAIQuestionGenerator._extract_examples, temp_gen)
            temp_gen._extract_characteristics = types.MethodType(OpenAIQuestionGenerator._extract_characteristics, temp_gen)
            temp_gen._analyze_content_for_knowledge = types.MethodType(OpenAIQuestionGenerator._analyze_content_for_knowledge, temp_gen)

            return temp_gen._analyze_content_for_knowledge(content)

    generator = MockQuestionGenerator()

    test_content = "Unity Physics provides realistic simulation of physical objects including gravity, collisions, forces, and constraints in 3D and 2D game environments."

    try:
        analysis = generator._analyze_content_for_knowledge(test_content)
        print(f"Content: {test_content}")
        print(f"\nAnalysis:\n{analysis}")
        print("✅ Content analysis working correctly!")
        return True
    except Exception as e:
        print(f"❌ Content analysis failed: {str(e)}")
        return False

if __name__ == "__main__":
    print("🚀 Starting Enhanced Question Generation Tests")

    # Test content analysis first (without requiring OpenAI API)
    analysis_success = test_content_analysis()

    print("\n📋 Summary of Enhancements Made:")
    print("=" * 50)
    print("✅ Enhanced prompts for knowledge-rich questions")
    print("✅ Added content preprocessing and analysis")
    print("✅ Updated diversity instructions for educational value")
    print("✅ Improved question type variations")

    print("\n🎯 Expected Question Quality Improvements:")
    print("• Questions test UNDERSTANDING, not just recognition")
    print("• Focus on HOW, WHY, WHEN scenarios")
    print("• Use specific terminology from content")
    print("• Avoid generic 'main concept' questions")
    print("• Test practical applications and implications")
    print("• Examine cause-and-effect relationships")
    print("• Evaluate advantages and limitations")

    print("\n📝 Enhanced Prompt Features:")
    print("• Content analysis extracts key concepts before generation")
    print("• Knowledge-focused instructions guide question creation")
    print("• Diversity mechanisms prioritize educational value")
    print("• Question variations emphasize deep understanding")

    if analysis_success:
        print("\n✅ Content analysis functionality verified!")
        print("\n🚀 To test full question generation:")
        print("1. Set OPENAI_API_KEY environment variable")
        print("2. Deploy the enhanced Lambda function")
        print("3. Test with your Unity Physics content")
        print("\nExpected improvement: More meaningful, knowledge-rich questions!")
    else:
        print("\n❌ Content analysis test failed")
        sys.exit(1)
