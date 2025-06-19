#!/usr/bin/env python3
"""
Test script for OpenAI-powered question generation.

This script tests the new OpenAI-based question generation system
with diverse content examples to ensure it generates high-quality
questions across different domains.

Usage:
    python test_openai_generation.py

Note: Requires OPENAI_API_KEY environment variable to be set.
"""

import os
import sys
import json
import logging
from typing import List, Dict

# Add the current directory to Python path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from modules.openai_question_generator import OpenAIQuestionGenerator
from modules.models import GeneratedQuestion

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def test_content_examples() -> List[Dict[str, str]]:
    """Return diverse content examples for testing."""
    return [
        {
            "domain": "Technology",
            "content": "Machine learning is a subset of artificial intelligence that enables computers to learn and improve from experience without being explicitly programmed. It uses algorithms to analyze data, identify patterns, and make predictions or decisions."
        },
        {
            "domain": "Medicine", 
            "content": "Antibiotics are medications that fight bacterial infections by either killing bacteria or preventing their growth. They work by targeting specific bacterial processes like cell wall synthesis or protein production, but are ineffective against viral infections."
        },
        {
            "domain": "Language",
            "content": "Phonemes are the smallest units of sound in a language that can distinguish meaning between words. For example, the sounds /p/ and /b/ are different phonemes in English because they distinguish words like 'pat' and 'bat'."
        },
        {
            "domain": "Marketing",
            "content": "Brand positioning is the process of creating a unique image and identity for a product or service in the consumer's mind. It involves differentiating the brand from competitors and establishing a clear value proposition that resonates with the target audience."
        },
        {
            "domain": "Astronomy",
            "content": "Black holes are regions of spacetime where gravity is so strong that nothing, not even light, can escape once it crosses the event horizon. They form when massive stars collapse at the end of their life cycle, creating an infinitely dense point called a singularity."
        }
    ]


def test_question_types() -> List[str]:
    """Return the question types to test."""
    return ['multiple_choice', 'true_false', 'fill_in_blank', 'flashcard', 'matching']


def test_openai_question_generation():
    """Test OpenAI question generation with diverse content and question types."""
    
    # Check if OpenAI API key is set
    if not os.getenv('OPENAI_API_KEY'):
        logger.error("OPENAI_API_KEY environment variable not set!")
        logger.info("Please set your OpenAI API key: export OPENAI_API_KEY='your-api-key-here'")
        return False
    
    try:
        # Initialize the generator
        logger.info("Initializing OpenAI question generator...")
        generator = OpenAIQuestionGenerator()
        
        # Get test data
        content_examples = test_content_examples()
        question_types = test_question_types()
        
        results = []
        
        # Test each content example with each question type
        for i, example in enumerate(content_examples):
            logger.info(f"\n{'='*60}")
            logger.info(f"Testing {example['domain']} content...")
            logger.info(f"Content: {example['content'][:100]}...")
            
            for question_type in question_types:
                try:
                    logger.info(f"\nGenerating {question_type} question...")
                    
                    # Generate question
                    question = generator.generate_question(
                        atom_id=f"test_atom_{i}_{question_type}",
                        content=example['content'],
                        question_type=question_type
                    )
                    
                    # Log results
                    logger.info(f"✓ Generated {question_type} question successfully")
                    logger.info(f"  Question: {question.text}")
                    logger.info(f"  Answer: {question.correct_answer}")
                    if question.options:
                        logger.info(f"  Options: {question.options}")
                    if question.hint:
                        logger.info(f"  Hint: {question.hint}")
                    
                    # Store result
                    results.append({
                        'domain': example['domain'],
                        'question_type': question_type,
                        'success': True,
                        'question': question.to_dict()
                    })
                    
                except Exception as e:
                    logger.error(f"✗ Failed to generate {question_type} question: {str(e)}")
                    results.append({
                        'domain': example['domain'],
                        'question_type': question_type,
                        'success': False,
                        'error': str(e)
                    })
        
        # Summary
        logger.info(f"\n{'='*60}")
        logger.info("TEST SUMMARY")
        logger.info(f"{'='*60}")
        
        total_tests = len(content_examples) * len(question_types)
        successful_tests = sum(1 for r in results if r['success'])
        failed_tests = total_tests - successful_tests
        
        logger.info(f"Total tests: {total_tests}")
        logger.info(f"Successful: {successful_tests}")
        logger.info(f"Failed: {failed_tests}")
        logger.info(f"Success rate: {(successful_tests/total_tests)*100:.1f}%")
        
        # Show failures
        if failed_tests > 0:
            logger.info(f"\nFailed tests:")
            for result in results:
                if not result['success']:
                    logger.info(f"  - {result['domain']} / {result['question_type']}: {result['error']}")
        
        # Save detailed results
        with open('test_results.json', 'w') as f:
            json.dump(results, f, indent=2)
        logger.info(f"\nDetailed results saved to test_results.json")
        
        return successful_tests == total_tests
        
    except Exception as e:
        logger.error(f"Test setup failed: {str(e)}")
        return False


def test_lambda_function():
    """Test the lambda function directly."""
    logger.info(f"\n{'='*60}")
    logger.info("Testing Lambda Function")
    logger.info(f"{'='*60}")
    
    try:
        # Import lambda function
        from lambda_function import lambda_handler
        
        # Test event
        test_event = {
            'body': json.dumps({
                'atomId': 'test_atom_lambda',
                'content': 'Photosynthesis is the process by which plants convert sunlight, carbon dioxide, and water into glucose and oxygen.',
                'level': 1
            })
        }
        
        # Call lambda function
        response = lambda_handler(test_event, None)
        
        # Check response
        if response['statusCode'] == 200:
            body = json.loads(response['body'])
            logger.info("✓ Lambda function test successful")
            logger.info(f"  Question Type: {body.get('question_type')}")
            logger.info(f"  Question: {body.get('text')}")
            logger.info(f"  Answer: {body.get('correct_answer')}")
            return True
        else:
            logger.error(f"✗ Lambda function test failed: {response}")
            return False
            
    except Exception as e:
        logger.error(f"✗ Lambda function test failed: {str(e)}")
        return False


if __name__ == "__main__":
    logger.info("Starting OpenAI Question Generation Tests")
    
    # Test OpenAI question generation
    openai_success = test_openai_question_generation()
    
    # Test lambda function
    lambda_success = test_lambda_function()
    
    # Final result
    if openai_success and lambda_success:
        logger.info("\n🎉 All tests passed! OpenAI question generation is working correctly.")
    else:
        logger.error("\n❌ Some tests failed. Please check the logs above.")
        sys.exit(1)
