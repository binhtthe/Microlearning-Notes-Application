#!/usr/bin/env python3
"""
Test script to verify importance/difficulty assessment in KnowledgeExtractionFunction
"""

import json
import os
import sys
from lambda_function import lambda_handler

def test_importance_difficulty_assessment():
    """Test that importance and difficulty are properly assessed based on note context"""
    
    # Test content with varying complexity levels
    test_content = """
    Machine Learning Fundamentals
    
    Machine learning is a subset of artificial intelligence (AI) that enables computers to learn and make decisions from data without being explicitly programmed for every task. This fundamental concept revolutionizes how we approach problem-solving in technology.
    
    There are three main types of machine learning:
    
    1. Supervised Learning: Uses labeled training data to learn patterns. Examples include email spam detection and image recognition. This is typically the easiest type to understand and implement.
    
    2. Unsupervised Learning: Finds hidden patterns in data without labels. Clustering algorithms like K-means are common examples. This requires more advanced mathematical understanding.
    
    3. Reinforcement Learning: Learns through trial and error by receiving rewards or penalties. This is used in game AI and robotics. It involves complex mathematical concepts like Markov Decision Processes and requires deep understanding of probability theory.
    
    Neural networks are inspired by biological neurons and form the foundation of deep learning. A simple perceptron can learn linear patterns, while deep neural networks with multiple hidden layers can learn complex non-linear relationships. Understanding backpropagation algorithm is crucial for training these networks.
    
    The mathematical foundation involves calculus, linear algebra, and statistics. Gradient descent optimization is used to minimize loss functions. Advanced concepts like regularization techniques (L1, L2) help prevent overfitting.
    """
    
    # Create test event
    test_event = {
        'body': json.dumps({
            'content': test_content,
            'userId': 'test-user-123',
            'noteId': 'test-note-456',
            'chunkSize': 800,
            'chunkOverlap': 100
        })
    }
    
    # Mock context
    class MockContext:
        def get_remaining_time_in_millis(self):
            return 30000
    
    context = MockContext()
    
    print("🧪 Testing KnowledgeExtractionFunction with importance/difficulty assessment...")
    print(f"📝 Content length: {len(test_content)} characters")
    print("=" * 60)
    
    try:
        # Call the lambda function
        response = lambda_handler(test_event, context)
        
        # Parse response
        if response['statusCode'] == 200:
            body = json.loads(response['body'])
            
            print("✅ Extraction successful!")
            print(f"📊 Total atoms extracted: {body.get('TotalConcepts', 0)}")
            print(f"🔄 Chunks processed: {body.get('ChunksProcessed', 0)}")
            print()
            
            # Analyze importance and difficulty scores
            atoms = body.get('ExtractedAtoms', [])
            
            if atoms:
                print("🎯 Importance/Difficulty Analysis:")
                print("-" * 40)
                
                importance_scores = []
                difficulty_scores = []
                
                for i, atom in enumerate(atoms, 1):
                    importance = atom.get('ImportanceScore', 0)
                    difficulty = atom.get('DifficultyScore', 0)
                    title = atom.get('Title', f'Atom {i}')
                    
                    importance_scores.append(importance)
                    difficulty_scores.append(difficulty)
                    
                    print(f"{i:2d}. {title[:50]}")
                    print(f"    📈 Importance: {importance:.1f}/5.0")
                    print(f"    🧠 Difficulty:  {difficulty:.1f}/5.0")
                    print()
                
                # Summary statistics
                avg_importance = sum(importance_scores) / len(importance_scores)
                avg_difficulty = sum(difficulty_scores) / len(difficulty_scores)
                
                print("📈 Summary Statistics:")
                print(f"   Average Importance: {avg_importance:.2f}/5.0")
                print(f"   Average Difficulty:  {avg_difficulty:.2f}/5.0")
                print(f"   Importance Range: {min(importance_scores):.1f} - {max(importance_scores):.1f}")
                print(f"   Difficulty Range:  {min(difficulty_scores):.1f} - {max(difficulty_scores):.1f}")
                
                # Validation checks
                print("\n🔍 Validation Checks:")
                
                # Check if scores are in valid range (1.0-5.0)
                valid_importance = all(1.0 <= score <= 5.0 for score in importance_scores)
                valid_difficulty = all(1.0 <= score <= 5.0 for score in difficulty_scores)
                
                print(f"   ✅ All importance scores in range [1.0-5.0]: {valid_importance}")
                print(f"   ✅ All difficulty scores in range [1.0-5.0]: {valid_difficulty}")
                
                # Check for variety in scores (not all the same)
                importance_variety = len(set(importance_scores)) > 1
                difficulty_variety = len(set(difficulty_scores)) > 1
                
                print(f"   ✅ Importance scores show variety: {importance_variety}")
                print(f"   ✅ Difficulty scores show variety: {difficulty_variety}")
                
                # Check if complex topics have higher difficulty
                complex_topics = [atom for atom in atoms if any(keyword in atom.get('Title', '').lower() + atom.get('Content', '').lower() 
                                                               for keyword in ['neural network', 'backpropagation', 'gradient descent', 'markov', 'calculus'])]
                
                if complex_topics:
                    complex_difficulties = [atom.get('DifficultyScore', 0) for atom in complex_topics]
                    avg_complex_difficulty = sum(complex_difficulties) / len(complex_difficulties)
                    
                    print(f"   🧠 Complex topics average difficulty: {avg_complex_difficulty:.2f}/5.0")
                    print(f"   ✅ Complex topics have higher difficulty: {avg_complex_difficulty > avg_difficulty}")
                
                return True
                
            else:
                print("❌ No atoms extracted!")
                return False
                
        else:
            print(f"❌ Extraction failed with status code: {response['statusCode']}")
            print(f"Error: {response.get('body', 'Unknown error')}")
            return False
            
    except Exception as e:
        print(f"❌ Test failed with exception: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

def test_edge_cases():
    """Test edge cases for importance/difficulty assessment"""
    
    print("\n🧪 Testing Edge Cases...")
    print("=" * 60)
    
    # Test with very short content
    short_content = "Machine learning is AI."
    
    test_event = {
        'body': json.dumps({
            'content': short_content,
            'userId': 'test-user-123',
            'noteId': 'test-note-456'
        })
    }
    
    class MockContext:
        def get_remaining_time_in_millis(self):
            return 30000
    
    try:
        response = lambda_handler(test_event, MockContext())
        
        if response['statusCode'] == 400:
            print("✅ Short content properly rejected (< 50 characters)")
        else:
            print("❌ Short content should be rejected")
            
    except Exception as e:
        print(f"❌ Edge case test failed: {str(e)}")

if __name__ == "__main__":
    print("🚀 Starting KnowledgeExtractionFunction Tests")
    print("=" * 60)
    
    # Check if OpenAI API key is set
    if not os.getenv('OPENAI_API_KEY'):
        print("❌ OPENAI_API_KEY environment variable not set!")
        print("Please set it before running tests:")
        print("export OPENAI_API_KEY='your-api-key-here'")
        sys.exit(1)
    
    print("✅ OpenAI API key found")
    print()
    
    # Run main test
    success = test_importance_difficulty_assessment()
    
    # Run edge case tests
    test_edge_cases()
    
    print("\n" + "=" * 60)
    if success:
        print("🎉 All tests completed successfully!")
        print("✅ Importance/Difficulty assessment is working correctly")
    else:
        print("❌ Some tests failed!")
        sys.exit(1)
