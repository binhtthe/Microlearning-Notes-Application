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
- Self-contained implementation without external modules
- Fixed question type selection logic to respect user choices

Updated: 2025-06-20 - Fixed question type selection bug
"""

import json
import logging
import traceback
import os
import random
from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from enum import Enum

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Import OpenAI
try:
    from openai import OpenAI
except ImportError:
    logger.error("OpenAI library not installed. Please install with: pip install openai")
    raise


class QuestionType(Enum):
    """Enumeration of supported question types."""
    MULTIPLE_CHOICE = "multiple_choice"
    TRUE_FALSE = "true_false"
    FILL_IN_BLANK = "fill_in_blank"
    FLASHCARD = "flashcard"
    MATCHING = "matching"


@dataclass
class GeneratedQuestion:
    """Data class representing a generated question."""
    atom_id: str
    question_type: str
    question_text: str
    correct_answer: str
    options: Optional[List[str]] = None
    hint: Optional[str] = None
    guidance: Optional[str] = None
    front: Optional[str] = None  # For flashcards
    back: Optional[str] = None   # For flashcards
    pairs: Optional[List[Dict[str, str]]] = None  # For matching questions

    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization."""
        result = {
            'atomId': self.atom_id,
            'questionType': self.question_type,
            'questionText': self.question_text,
            'correctAnswer': self.correct_answer
        }

        if self.options:
            result['options'] = self.options
        if self.hint:
            result['hint'] = self.hint
        if self.guidance:
            result['guidance'] = self.guidance
        if self.front:
            result['front'] = self.front
        if self.back:
            result['back'] = self.back
        if self.pairs:
            result['pairs'] = self.pairs

        return result


class OpenAIQuestionGenerator:
    """OpenAI-powered question generator."""

    def __init__(self):
        """Initialize the OpenAI client."""
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key:
            raise ValueError("OPENAI_API_KEY environment variable is required")

        # Initialize OpenAI client with custom HTTP client to avoid version conflicts
        try:
            import httpx
            # Create a custom HTTP client without problematic parameters
            http_client = httpx.Client(timeout=30.0)
            self.client = OpenAI(api_key=api_key, http_client=http_client)
            self.use_legacy_api = False
        except Exception as e:
            logger.error(f"Failed to initialize OpenAI client with custom HTTP client: {str(e)}")
            # Try without custom HTTP client as fallback
            try:
                self.client = OpenAI(api_key=api_key)
                self.use_legacy_api = False
            except Exception as e2:
                logger.error(f"Failed to initialize OpenAI client: {str(e2)}")
                raise

        self.model = "gpt-3.5-turbo"

    def generate_question(self, atom_id: str, content: str, question_type: str,
                         last_question_type: Optional[str] = None) -> GeneratedQuestion:
        """Generate a question using OpenAI."""
        try:
            prompt = self._create_prompt(content, question_type)

            # Use the new OpenAI API (v1.0+)
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are an expert educational content creator specializing in generating high-quality learning questions."},
                    {"role": "user", "content": prompt}
                ],
                max_tokens=500,
                temperature=0.7
            )

            response_text = response.choices[0].message.content.strip()
            return self._parse_response(atom_id, question_type, response_text, content)

        except Exception as e:
            logger.error(f"OpenAI API error: {str(e)}")
            raise

    def _create_prompt(self, content: str, question_type: str) -> str:
        """Create a prompt for the specific question type."""
        base_prompt = f"Based on this content: '{content}'\n\n"

        if question_type == "multiple_choice":
            return base_prompt + """Generate a multiple choice question with 4 options.

CRITICAL REQUIREMENTS:
1. The correct_answer MUST be exactly one of the options in the options array
2. Generate distractors that are plausible but incorrect alternatives from the same domain/topic
3. Avoid obviously wrong or unrelated options
4. Make distractors challenging but fair

Format your response as JSON:
{
  "question": "Your question here",
  "correct_answer": "The correct option",
  "options": ["The correct option", "Plausible wrong option 1", "Plausible wrong option 2", "Plausible wrong option 3"],
  "hint": "A helpful hint",
  "guidance": "Explanation of why the answer is correct"
}

Example for nuclear fusion content:
- If correct answer is "Nuclear fusion", good distractors might be "Nuclear fusion", "Chemical bonding", "Radioactive decay"
- Avoid unrelated options like "Photosynthesis" unless the content is comparing biological vs physical processes

Make sure the correct_answer exactly matches one of the items in the options array."""

        elif question_type == "true_false":
            return base_prompt + """Generate a true/false question.
Format your response as JSON:
{
  "question": "Your true/false statement here",
  "correct_answer": "True" or "False",
  "hint": "A helpful hint",
  "guidance": "Explanation of why the answer is correct"
}"""

        elif question_type == "fill_in_blank":
            return base_prompt + """Generate a fill-in-the-blank question.
Format your response as JSON:
{
  "question": "Your question with _____ blank",
  "correct_answer": "The word/phrase that fills the blank",
  "hint": "A helpful hint",
  "guidance": "Explanation of the answer"
}"""

        elif question_type == "flashcard":
            return base_prompt + """Generate a flashcard with front and back.
Format your response as JSON:
{
  "front": "Question or term on front of card",
  "back": "Answer or definition on back of card",
  "hint": "A helpful hint",
  "guidance": "Additional context or explanation"
}"""

        elif question_type == "matching":
            return base_prompt + """Generate a matching question with 3-4 pairs.
Format your response as JSON:
{
  "question": "Match the following terms with their descriptions",
  "pairs": [
    {"term": "Term 1", "description": "Description 1"},
    {"term": "Term 2", "description": "Description 2"},
    {"term": "Term 3", "description": "Description 3"}
  ],
  "hint": "A helpful hint",
  "guidance": "Explanation of the matches"
}"""

        else:
            # Fallback to multiple choice
            return self._create_prompt(content, "multiple_choice")

    def _parse_response(self, atom_id: str, question_type: str, response_text: str, content: str) -> GeneratedQuestion:
        """Parse the OpenAI response into a GeneratedQuestion object."""
        try:
            # Try to parse as JSON
            data = json.loads(response_text)

            if question_type == "flashcard":
                return GeneratedQuestion(
                    atom_id=atom_id,
                    question_type=question_type,
                    question_text=data.get("front", ""),
                    correct_answer=data.get("back", ""),
                    front=data.get("front", ""),
                    back=data.get("back", ""),
                    hint=data.get("hint", ""),
                    guidance=data.get("guidance", "")
                )

            elif question_type == "matching":
                return GeneratedQuestion(
                    atom_id=atom_id,
                    question_type=question_type,
                    question_text=data.get("question", "Match the following"),
                    correct_answer="See pairs",
                    pairs=data.get("pairs", []),
                    hint=data.get("hint", ""),
                    guidance=data.get("guidance", "")
                )

            else:
                # For multiple choice and other question types, validate that correct answer is in options
                correct_answer = data.get("correct_answer", "")
                options = data.get("options", [])

                # Critical fix: Ensure correct answer is always included in options
                if question_type == "multiple_choice" and correct_answer and options:
                    # Check if correct answer is in options (case-insensitive)
                    correct_answer_in_options = any(
                        option.strip().lower() == correct_answer.strip().lower()
                        for option in options
                    )

                    if not correct_answer_in_options:
                        logger.warning(f"Correct answer '{correct_answer}' not found in options {options}. Fixing...")
                        # Replace the last option with the correct answer to maintain 4 options
                        if len(options) >= 4:
                            options[-1] = correct_answer
                        else:
                            options.append(correct_answer)

                        # Shuffle options to randomize position of correct answer
                        import random
                        random.shuffle(options)
                        logger.info(f"Fixed options: {options}")

                return GeneratedQuestion(
                    atom_id=atom_id,
                    question_type=question_type,
                    question_text=data.get("question", ""),
                    correct_answer=correct_answer,
                    options=options,
                    hint=data.get("hint", ""),
                    guidance=data.get("guidance", "")
                )

        except json.JSONDecodeError:
            logger.warning(f"Failed to parse JSON response, creating fallback question")
            return self._create_fallback_question(atom_id, question_type, content)


    def _create_fallback_question(self, atom_id: str, question_type: str, content: str) -> GeneratedQuestion:
        """Create a fallback question when OpenAI parsing fails."""
        content_preview = content[:100] + "..." if len(content) > 100 else content

        if question_type == "multiple_choice":
            return GeneratedQuestion(
                atom_id=atom_id,
                question_type=question_type,
                question_text=f"What is the main concept in: {content_preview}?",
                correct_answer="The main concept described",
                options=[
                    "The main concept described",
                    "A different concept",
                    "An unrelated topic",
                    "None of the above"
                ],
                hint="Look for the key idea in the content",
                guidance="Choose the option that best represents the main concept"
            )

        elif question_type == "true_false":
            return GeneratedQuestion(
                atom_id=atom_id,
                question_type=question_type,
                question_text=f"The content describes a specific concept or idea.",
                correct_answer="True",
                hint="Consider what the content is about",
                guidance="The statement is true if the content has a clear main concept"
            )

        elif question_type == "fill_in_blank":
            return GeneratedQuestion(
                atom_id=atom_id,
                question_type=question_type,
                question_text=f"The main concept discussed is _____.",
                correct_answer="the key idea",
                hint="What is the central theme?",
                guidance="Fill in with the main concept from the content"
            )

        elif question_type == "flashcard":
            return GeneratedQuestion(
                atom_id=atom_id,
                question_type=question_type,
                question_text="What is this content about?",
                correct_answer=content_preview,
                front="What is this content about?",
                back=content_preview,
                hint="Review the content carefully",
                guidance="This is the main content being studied"
            )

        else:  # matching or unknown
            return GeneratedQuestion(
                atom_id=atom_id,
                question_type="multiple_choice",
                question_text=f"What is the main concept in: {content_preview}?",
                correct_answer="The main concept described",
                options=[
                    "The main concept described",
                    "A different concept",
                    "An unrelated topic",
                    "None of the above"
                ],
                hint="Look for the key idea in the content",
                guidance="Choose the option that best represents the main concept"
            )


class OpenAIQuestionGenerationService:
    """
    OpenAI-powered question generation service.

    This class provides a simple interface for generating high-quality questions
    using OpenAI's API.
    """

    def __init__(self):
        """Initialize the OpenAI question generation service."""
        try:
            # Initialize OpenAI question generator
            self.question_generator = OpenAIQuestionGenerator()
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
            # Determine question type
            question_type = self._determine_question_type(
                preferred_question_types, last_question_type
            )

            logger.info(f"Generating {question_type} question for atom {atom_id} using OpenAI")
            logger.info(f"Content length: {len(content)} characters")
            logger.info(f"Preferred types: {preferred_question_types}")
            logger.info(f"Last question type: {last_question_type}")

            # Generate question using OpenAI
            question = self.question_generator.generate_question(
                atom_id, content, question_type, last_question_type
            )

            logger.info(f"Successfully generated {question.question_type} question using OpenAI")
            return question

        except Exception as e:
            # Log detailed error information
            logger.error(f"OpenAI question generation failed for atom {atom_id}")
            logger.error(f"Error type: {type(e).__name__}")
            logger.error(f"Error message: {str(e)}")
            logger.error(f"Question type attempted: {question_type if 'question_type' in locals() else 'Unknown'}")
            logger.error(f"Content preview: {content[:100]}..." if len(content) > 100 else f"Content: {content}")
            logger.error(f"Full traceback: {traceback.format_exc()}")

            # Re-raise the exception instead of falling back
            raise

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

        # If user has specified exactly one preferred type, use it directly (user selection)
        if preferred_types and len(preferred_types) == 1:
            user_selected_type = preferred_types[0].lower()
            if user_selected_type in available_types:
                logger.info(f"Using user-selected question type: {user_selected_type}")
                return user_selected_type
            else:
                logger.warning(f"Invalid user-selected type '{user_selected_type}', falling back to multiple_choice")
                return 'multiple_choice'

        # Filter by preferences if provided (multiple preferences)
        if preferred_types:
            # Convert to lowercase and filter
            preferred_lower = [pref.lower() for pref in preferred_types]
            available_types = [qt for qt in available_types if qt in preferred_lower]

        # Avoid last question type to prevent repetition (only if not user-selected)
        # Don't apply repetition avoidance if we only have one type left (user's explicit choice)
        if last_question_type and last_question_type in available_types and len(available_types) > 1:
            available_types = [qt for qt in available_types if qt != last_question_type]

        # Return random choice or fallback
        if available_types:
            return random.choice(available_types)
        else:
            return 'multiple_choice'  # Fallback
    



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

        # Log key parameters
        logger.info(f"Generating Level {level} question for atom {atom_id}")
        logger.info(f"Preferred question types: {preferred_question_types}")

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
            logger.info(f"Generated {question.question_type} question successfully")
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

        # Ensure field names match what backend expects
        if 'questionText' not in result and 'question_text' in result:
            result['questionText'] = result['question_text']
        if 'correctAnswer' not in result and 'correct_answer' in result:
            result['correctAnswer'] = result['correct_answer']
        if 'questionType' not in result and 'question_type' in result:
            result['questionType'] = result['question_type']

        # Add text field for backend compatibility
        if 'text' not in result and 'questionText' in result:
            result['text'] = result['questionText']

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
# test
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
#test 