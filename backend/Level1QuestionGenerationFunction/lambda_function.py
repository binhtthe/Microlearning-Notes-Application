"""
OpenAI-Powered AWS Lambda Function for Level 1 Question Generation

This function generates Level 1 (Recognition) questions for the atom learning app
using OpenAI's API for high-quality, diverse question generation.
It's designed to be called via API Gateway from the main review system.
Level 1 questions focus on recognition and recall of key concepts.

Features:
- OpenAI-powered question generation for superior quality
- Support for 5 question types: multiple choice, true/false, fill-in-blank, flashcard, matching
- Automatic question type rotation to avoid repetition
- Fallback mechanisms for reliability
"""

import json
import logging
import traceback
import os
from typing import Dict, List, Optional, Any

# Import OpenAI-based modules
from modules import (
    QuestionType, GeneratedQuestion,
    OpenAIQuestionGenerator, AdaptiveCache
)

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)


class OpenAIQuestionGenerationService:
    """
    OpenAI-powered question generation service.

    This class provides a simple interface for generating high-quality questions
    using OpenAI's API, with optional caching for performance optimization.
    """

    def __init__(self):
        """Initialize the OpenAI question generation service."""
        try:
            # Initialize OpenAI question generator
            self.question_generator = OpenAIQuestionGenerator()

            # Initialize optional cache
            self.cache = None
            if AdaptiveCache:
                try:
                    self.cache = AdaptiveCache()
                    logger.info("Adaptive cache initialized")
                except Exception as cache_error:
                    logger.warning(f"Cache initialization failed: {cache_error}")
                    self.cache = None

            logger.info("OpenAI question generation service initialized successfully")

        except Exception as e:
            logger.error(f"Failed to initialize OpenAI question generation service: {str(e)}")
            raise

    def generate_level1_question(self, atom_id: str, content: str,
                                 last_question_type: Optional[str] = None,
                                 preferred_question_types: Optional[List[str]] = None) -> GeneratedQuestion:
        """
        Generate a Level 1 (Recognition) question using OpenAI.

        Args:
            atom_id: Unique identifier for the atom
            content: The content text to generate questions from
            last_question_type: Previous question type to avoid repetition
            preferred_question_types: Preferred question types to use

        Returns:
            GeneratedQuestion object
        """
        try:
            # Check cache for existing question (optional optimization)
            # Note: Cache functionality can be implemented later if needed

            # Determine question type
            question_type = self._determine_question_type(
                preferred_question_types, last_question_type
            )

            # Generate question using OpenAI
            question = self.question_generator.generate_question(
                atom_id, content, question_type, last_question_type
            )

            # Cache the generated question (optional - can be implemented later)

            logger.info(f"Generated {question.question_type} question using OpenAI")
            return question

        except Exception as e:
            logger.error(f"OpenAI question generation failed: {str(e)}")
            # Fallback to basic question generation
            return self._generate_fallback_question(atom_id, content)
    
    def _determine_question_type(self, preferred_types: Optional[List[str]],
                                last_question_type: Optional[str]) -> str:
        """Determine the best question type based on preferences."""
        # Available question types for Level 1
        available_types = [
            'multiple_choice',
            'true_false',
            'fill_in_blank',
            'flashcard',
            'matching'
        ]

        # Filter by preferences if provided
        if preferred_types:
            # Convert to lowercase and filter
            preferred_lower = [pref.lower() for pref in preferred_types]
            available_types = [qt for qt in available_types if qt in preferred_lower]

        # Avoid last question type to prevent repetition
        if last_question_type and last_question_type in available_types:
            available_types = [qt for qt in available_types if qt != last_question_type]

        # Return random choice or fallback
        if available_types:
            import random
            return random.choice(available_types)
        else:
            return 'multiple_choice'  # Fallback
    
    def _generate_fallback_question(self, atom_id: str, content: str) -> GeneratedQuestion:
        """Generate a basic fallback question when OpenAI generation fails."""
        import re

        # Simple keyword extraction
        words = re.findall(r'\b[a-zA-Z]{4,}\b', content)
        keywords = [w for w in words if w.lower() not in {'the', 'and', 'for', 'with', 'that', 'this'}]

        if keywords:
            main_concept = keywords[0]
            question_text = f"What is the main concept related to {main_concept}?"
            correct_answer = main_concept
        else:
            question_text = "What is the main topic of this content?"
            correct_answer = "main topic"

        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type='multiple_choice',
            text=question_text,
            correct_answer=correct_answer,
            options=[correct_answer, "alternative concept", "related topic", "other idea"],
            hint="Focus on the key terms in the content.",
            guidance="Choose the most relevant option.",
            explanation="This is a fallback question generated when the AI system is unavailable."
        )


def lambda_handler(event, context):
    """AWS Lambda handler function for HTTP API."""
    try:
        logger.info(f"Received event: {json.dumps(event)}")

        # Parse the request - HTTP API format
        if 'body' in event:
            if event['body'] is None:
                body = {}
            elif isinstance(event['body'], str):
                body = json.loads(event['body'])
            else:
                body = event['body']
        else:
            # Direct invocation format
            body = event

        # Extract required parameters
        atom_id = body.get('atomId')
        content = body.get('content')
        level = body.get('level', 1)
        last_question_type = body.get('lastQuestionType')
        preferred_question_types = body.get('preferredQuestionTypes', [])

        # Validate required parameters
        if not atom_id or not content:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
                },
                'body': json.dumps({
                    'error': 'Missing required parameters: atomId and content are required'
                })
            }

        # Generate question using OpenAI-powered system
        generator = OpenAIQuestionGenerationService()

        if level == 1:
            question = generator.generate_level1_question(atom_id, content, last_question_type, preferred_question_types)
        else:
            # This function only handles Level 1 questions
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
                },
                'body': json.dumps({
                    'error': f'This function only handles Level 1 questions. Use Level2QuestionGenerationFunction for Level {level} questions.'
                })
            }

        # Convert to dictionary for JSON response
        result = question.to_dict()

        logger.info(f"Generated Level 1 question: {result}")

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps(result)
        }

    except Exception as e:
        logger.error(f"Error in lambda_handler: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")

        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps({
                'error': 'Internal server error',
                'message': str(e)
            })
        }
