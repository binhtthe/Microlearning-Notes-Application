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
        """Create a prompt for the specific question type with diversity enhancement."""
        # Add randomization to encourage variety
        import random
        import time

        # Use current time and random seed to encourage different responses
        random_seed = int(time.time() * 1000) % 10000
        diversity_instruction = self._get_diversity_instruction(random_seed)

        base_prompt = f"Based on this content: '{content}'\n\n{diversity_instruction}\n\n"

        if question_type == "multiple_choice":
            # Add specific variation prompt for multiple choice
            variation_prompt = self._get_question_type_variation(question_type, random_seed)
            return base_prompt + variation_prompt + """Generate a multiple choice question with 4 options.

CRITICAL REQUIREMENTS:
1. The correct_answer MUST be exactly one of the options in the options array
2. Generate distractors that are plausible but incorrect alternatives from the same domain/topic
3. Avoid obviously wrong or unrelated options
4. Make distractors challenging but fair
5. DO NOT ask about "main concept" or "this content" - be specific about what you're testing
6. Focus on specific facts, terms, processes, or relationships mentioned in the content
7. Ask about WHO, WHAT, WHERE, WHEN, HOW, or WHY rather than vague "main concept" questions

DIVERSITY REQUIREMENTS (VERY IMPORTANT):
8. Use VARIED question structures and approaches - avoid repetitive patterns
9. Explore DIFFERENT aspects of the content (definition, purpose, process, example, comparison, etc.)
10. Use DIFFERENT question starters: "Which", "What", "How", "When", "Where", "Why"
11. Focus on DIFFERENT elements: terms, processes, examples, relationships, characteristics
12. Create UNIQUE phrasings - avoid similar wording patterns

AVOID these question patterns:
- "What is the main concept in this content?"
- "Which is the main concept mentioned in this content?"
- "What is this content about?"
- Repetitive question structures like always starting with "What"

PREFER these VARIED question patterns:
- "What process is described when [specific process]?"
- "Which term refers to [specific definition]?"
- "How does [specific thing] work according to the content?"
- "When is [specific term] used?"
- "Why is [specific concept] important?"
- "Where would you typically find [specific thing]?"
- "Which characteristic best describes [specific term]?"
- "What happens as a result of [specific action]?"

QUESTION VARIETY STRATEGIES:
- Definition questions: "What is [term]?" or "Which term means [definition]?"
- Purpose questions: "Why is [thing] used?" or "What is the purpose of [thing]?"
- Process questions: "How does [process] work?" or "What steps are involved in [process]?"
- Example questions: "Which example demonstrates [concept]?" or "What illustrates [idea]?"
- Comparison questions: "How does [A] differ from [B]?" or "Which is true about [comparison]?"
- Application questions: "When would you use [tool/method]?" or "Where is [concept] applied?"

Format your response as JSON:
{
  "question": "Your specific and varied question here",
  "correct_answer": "The correct option",
  "options": ["The correct option", "Plausible wrong option 1", "Plausible wrong option 2", "Plausible wrong option 3"],
  "hint": "A helpful hint",
  "guidance": "Explanation of why the answer is correct"
}

Example for nuclear fusion content:
- GOOD: "What process combines light atomic nuclei to form heavier nuclei?"
- ALSO GOOD: "Why does nuclear fusion release energy?"
- ALSO GOOD: "Where does nuclear fusion naturally occur?"
- BAD: "What is the main concept in this content about nuclear fusion?"

Make sure the correct_answer exactly matches one of the items in the options array."""

        elif question_type == "true_false":
            variation_prompt = self._get_question_type_variation(question_type, random_seed)
            return base_prompt + variation_prompt + """Generate a true/false question.

DIVERSITY REQUIREMENTS (VERY IMPORTANT):
1. Use VARIED statement structures and approaches
2. Test DIFFERENT aspects: facts, processes, characteristics, relationships, examples
3. Use DIFFERENT statement types: positive, negative, comparative, conditional
4. Explore DIFFERENT elements of the content each time
5. Create UNIQUE phrasings - avoid repetitive patterns

STATEMENT VARIETY STRATEGIES:
- Factual statements: "[Specific fact] is true/false"
- Process statements: "[Process] involves [specific steps]"
- Characteristic statements: "[Thing] has the property of [characteristic]"
- Relationship statements: "[A] is related to [B] in [specific way]"
- Negative statements: "[Thing] does not [action/property]"
- Comparative statements: "[A] is more/less [property] than [B]"
- Conditional statements: "If [condition], then [result]"
- Example statements: "[Example] demonstrates [concept]"

EXAMPLES of varied true/false questions for programming content:
- "Functions in Python are defined using the 'def' keyword" (factual)
- "Variables cannot store different types of data" (negative factual)
- "The print() function converts arguments to strings before displaying them" (process)
- "Loops are only used for mathematical calculations" (limitation/scope)
- "Python requires semicolons at the end of each line" (syntax rule)

Format your response as JSON:
{
  "question": "Your varied true/false statement here",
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
            variation_prompt = self._get_question_type_variation(question_type, random_seed)
            return base_prompt + variation_prompt + """Generate a flashcard with front and back.

REQUIREMENTS:
1. DO NOT ask "What is the main concept?" or "What is this content about?"
2. Focus on specific terms, definitions, processes, or facts from the content
3. Make the front side test specific knowledge, not general understanding

DIVERSITY REQUIREMENTS (VERY IMPORTANT):
4. Use VARIED question types and approaches on the front
5. Test DIFFERENT aspects: definitions, purposes, examples, processes, characteristics
6. Use DIFFERENT question formats: direct questions, fill-in-the-blank, scenario-based
7. Explore DIFFERENT elements of the content each time
8. Create UNIQUE phrasings - avoid repetitive patterns

AVOID these front-side patterns:
- "What is the main concept in this content?"
- "What is this content about?"
- Always using the same question starter

FLASHCARD VARIETY STRATEGIES:
- Definition cards: "What is [term]?" → "Definition of [term]"
- Purpose cards: "Why is [thing] used?" → "Purpose and benefits of [thing]"
- Process cards: "How does [process] work?" → "Steps and mechanism of [process]"
- Example cards: "Give an example of [concept]" → "Example: [specific example]"
- Characteristic cards: "What are the properties of [thing]?" → "Key characteristics of [thing]"
- Application cards: "When would you use [tool/method]?" → "Use cases and applications"
- Comparison cards: "How does [A] differ from [B]?" → "Key differences between [A] and [B]"
- Syntax cards: "What is the syntax for [operation]?" → "Syntax: [code/format]"

EXAMPLES of varied flashcard fronts for programming content:
- "What is a variable?" (definition)
- "Why are functions useful in programming?" (purpose)
- "How do you create a function in Python?" (process)
- "Give an example of a loop" (example)
- "What happens when you call print()?" (behavior)
- "When would you use a while loop instead of a for loop?" (application)

Format your response as JSON:
{
  "front": "Specific and varied question or term on front of card",
  "back": "Detailed answer or definition on back of card",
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
            # Unknown question type
            raise ValueError(f"Unsupported question type: {question_type}")

    def _get_diversity_instruction(self, random_seed: int) -> str:
        """Generate randomized diversity instructions to encourage varied question generation."""
        import random
        random.seed(random_seed)

        # Randomized focus areas
        focus_areas = [
            "Focus on DEFINITIONS and terminology",
            "Focus on PROCESSES and how things work",
            "Focus on PURPOSES and why things are used",
            "Focus on EXAMPLES and practical applications",
            "Focus on CHARACTERISTICS and properties",
            "Focus on RELATIONSHIPS and connections",
            "Focus on COMPARISONS and differences",
            "Focus on SYNTAX and structure",
            "Focus on BEHAVIOR and what happens",
            "Focus on CONDITIONS and when things apply"
        ]

        # Randomized question starters
        question_starters = [
            "Use question starters like: What, Which, How, Why, When, Where",
            "Vary your question beginnings: How does, What happens, Which term, Why is",
            "Start with different words: What, How, Which, Why, When, Where, Who",
            "Use diverse openings: What process, How does, Which characteristic, Why would"
        ]

        # Randomized approach instructions
        approaches = [
            "Take a TECHNICAL approach focusing on specific details",
            "Take a PRACTICAL approach focusing on real-world usage",
            "Take a CONCEPTUAL approach focusing on understanding",
            "Take a COMPARATIVE approach focusing on differences",
            "Take a PROCEDURAL approach focusing on steps and processes",
            "Take an ANALYTICAL approach focusing on components and parts"
        ]

        selected_focus = random.choice(focus_areas)
        selected_starter = random.choice(question_starters)
        selected_approach = random.choice(approaches)

        return f"""DIVERSITY INSTRUCTION #{random_seed}:
{selected_focus}
{selected_starter}
{selected_approach}

IMPORTANT: Create a UNIQUE question that is DIFFERENT from typical patterns. Be creative and explore the content from a fresh angle."""

    def _get_question_type_variation(self, question_type: str, random_seed: int) -> str:
        """Generate specific variation instructions for each question type."""
        import random
        random.seed(random_seed + 1000)  # Different seed for type-specific variations

        if question_type == "multiple_choice":
            variations = [
                "Create a DEFINITION-focused question asking what a specific term means.\n",
                "Create a PURPOSE-focused question asking why something is used or important.\n",
                "Create a PROCESS-focused question asking how something works or happens.\n",
                "Create an EXAMPLE-focused question asking for a specific instance or case.\n",
                "Create a CHARACTERISTIC-focused question asking about properties or features.\n",
                "Create a COMPARISON-focused question asking about differences or similarities.\n",
                "Create an APPLICATION-focused question asking when or where something is used.\n",
                "Create a SYNTAX-focused question asking about structure or format.\n"
            ]
        elif question_type == "true_false":
            variations = [
                "Create a FACTUAL statement about a specific detail from the content.\n",
                "Create a NEGATIVE statement using 'does not' or 'cannot' or 'is not'.\n",
                "Create a PROCESS statement about how something works or what it does.\n",
                "Create a COMPARATIVE statement comparing two things.\n",
                "Create a CONDITIONAL statement using 'if...then' logic.\n",
                "Create a SCOPE statement about limitations or boundaries.\n",
                "Create a CHARACTERISTIC statement about properties or features.\n",
                "Create an EXAMPLE statement about a specific case or instance.\n"
            ]
        elif question_type == "flashcard":
            variations = [
                "Create a DEFINITION flashcard: Front asks 'What is [term]?'\n",
                "Create a PURPOSE flashcard: Front asks 'Why is [thing] used?'\n",
                "Create a PROCESS flashcard: Front asks 'How does [process] work?'\n",
                "Create an EXAMPLE flashcard: Front asks 'Give an example of [concept]'\n",
                "Create a SYNTAX flashcard: Front asks 'What is the syntax for [operation]?'\n",
                "Create a BEHAVIOR flashcard: Front asks 'What happens when [action]?'\n",
                "Create an APPLICATION flashcard: Front asks 'When would you use [tool]?'\n",
                "Create a COMPARISON flashcard: Front asks 'How does [A] differ from [B]?'\n"
            ]
        else:
            variations = ["Create a varied and unique question.\n"]

        return random.choice(variations)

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

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse JSON response from OpenAI: {response_text}")
            raise ValueError(f"OpenAI returned invalid JSON response: {str(e)}")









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

        # Return random choice or raise error if no types available
        if available_types:
            return random.choice(available_types)
        else:
            raise ValueError("No valid question types available after filtering preferences and repetition avoidance")
    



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
    except ValueError as e:
        # Handle specific validation errors (invalid question type, parsing errors, etc.)
        logger.error(f"Validation error in lambda_handler: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")

        return {
            'statusCode': 400,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps({
                'error': 'Question generation failed',
                'message': str(e),
                'type': 'validation_error'
            })
        }

    except Exception as e:
        # Handle unexpected errors
        logger.error(f"Unexpected error in lambda_handler: {str(e)}")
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
                'error': 'Question generation failed due to an unexpected error',
                'message': str(e),
                'type': 'internal_error'
            })
        }
#test 