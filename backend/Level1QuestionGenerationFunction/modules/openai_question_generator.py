"""
OpenAI-powered Question Generator for Level 1 Questions

This module uses OpenAI's API to generate high-quality, diverse questions
from atom content. It replaces the complex rule-based system with AI-powered
question generation that can handle any domain effectively.
"""

import json
import logging
import os
import random
from typing import Dict, List, Optional, Any
from openai import OpenAI
from .models import GeneratedQuestion, QuestionType

logger = logging.getLogger(__name__)


class OpenAIQuestionGenerator:
    """
    OpenAI-powered question generator that creates diverse, high-quality questions
    from atom content using GPT models.
    """
    
    def __init__(self):
        """Initialize the OpenAI client."""
        try:
            # Load environment variables from .env file if it exists
            env_file = os.path.join(os.path.dirname(__file__), '..', '.env')
            if os.path.exists(env_file):
                with open(env_file, 'r') as f:
                    for line in f:
                        if line.strip() and not line.startswith('#'):
                            key, value = line.strip().split('=', 1)
                            os.environ[key] = value

            # Initialize OpenAI client
            # API key should be set as environment variable OPENAI_API_KEY
            api_key = os.getenv('OPENAI_API_KEY')
            if not api_key:
                raise ValueError("OPENAI_API_KEY environment variable not set")

            self.client = OpenAI(api_key=api_key)
            
            # Question type mapping
            self.question_types = {
                'multiple_choice': QuestionType.MULTIPLE_CHOICE,
                'true_false': QuestionType.TRUE_FALSE,
                'fill_in_blank': QuestionType.FILL_IN_BLANK,
                'flashcard': QuestionType.FLASHCARD,
                'matching': QuestionType.MATCHING
            }
            
            logger.info("OpenAI question generator initialized successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize OpenAI client: {str(e)}")
            raise
    
    def generate_question(self, atom_id: str, content: str, 
                         question_type: Optional[str] = None,
                         last_question_type: Optional[str] = None) -> GeneratedQuestion:
        """
        Generate a question using OpenAI API.
        
        Args:
            atom_id: Unique identifier for the atom
            content: The content text to generate questions from
            question_type: Specific question type to generate (optional)
            last_question_type: Previous question type to avoid repetition
            
        Returns:
            GeneratedQuestion object
        """
        try:
            # Determine question type if not specified
            if not question_type:
                question_type = self._select_question_type(last_question_type)
            
            # Generate question using OpenAI
            question_data = self._call_openai_api(content, question_type)
            
            # Create GeneratedQuestion object
            question = GeneratedQuestion(
                atom_id=atom_id,
                level=1,
                question_type=question_type,
                text=question_data.get('question', ''),
                correct_answer=question_data.get('correct_answer', ''),
                options=question_data.get('options', []),
                hint=question_data.get('hint', ''),
                guidance=question_data.get('guidance', ''),
                explanation=question_data.get('explanation', ''),
                difficulty_score=question_data.get('difficulty_score', 0.5),
                keywords=question_data.get('keywords', [])
            )

            # Add type-specific fields
            if question_type == 'flashcard':
                question.front = question_data.get('front', question_data.get('question', ''))
                question.back = question_data.get('back', question_data.get('correct_answer', ''))
            elif question_type == 'matching':
                question.pairs = question_data.get('pairs', [])
            
            logger.info(f"Generated {question_type} question using OpenAI")
            return question
            
        except Exception as e:
            logger.error(f"Failed to generate question with OpenAI: {str(e)}")
            # Return a fallback question
            return self._generate_fallback_question(atom_id, content, question_type)
    
    def _select_question_type(self, last_question_type: Optional[str] = None) -> str:
        """Select a random question type, avoiding the last one used."""
        available_types = list(self.question_types.keys())
        
        # Remove last question type to avoid repetition
        if last_question_type and last_question_type in available_types:
            available_types.remove(last_question_type)
        
        return random.choice(available_types)
    
    def _call_openai_api(self, content: str, question_type: str) -> Dict[str, Any]:
        """
        Call OpenAI API to generate a question based on content and type.
        
        Args:
            content: The content to generate questions from
            question_type: Type of question to generate
            
        Returns:
            Dictionary containing question data
        """
        # Create the prompt based on question type
        prompt = self._create_prompt(content, question_type)
        
        try:
            response = self.client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {
                        "role": "system",
                        "content": "You are an expert educational content creator specializing in generating high-quality learning questions. You create questions that test understanding and recognition of key concepts."
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                temperature=0.7,
                max_tokens=500
            )
            
            # Parse the response
            response_text = response.choices[0].message.content.strip()
            return self._parse_openai_response(response_text, question_type)
            
        except Exception as e:
            logger.error(f"OpenAI API call failed: {str(e)}")
            raise
    
    def _create_prompt(self, content: str, question_type: str) -> str:
        """Create a prompt for OpenAI based on content and question type."""
        
        base_prompt = f"""
Based on the following content, generate a Level 1 (Recognition/Recall) question that tests understanding of key concepts:

CONTENT:
{content}

"""
        
        if question_type == 'multiple_choice':
            prompt = base_prompt + """
Generate a MULTIPLE CHOICE question with the following format:
- Question: [Clear, specific question]
- Correct Answer: [The correct answer]
- Distractor 1: [Plausible but incorrect option]
- Distractor 2: [Plausible but incorrect option]
- Distractor 3: [Plausible but incorrect option]
- Hint: [Helpful hint without giving away the answer]
- Explanation: [Brief explanation of why the correct answer is right]
- Keywords: [3-5 key terms from the content]

Return your response in JSON format with keys: question, correct_answer, distractors, hint, explanation, keywords
"""
        
        elif question_type == 'true_false':
            prompt = base_prompt + """
Generate a TRUE/FALSE question with the following format:
- Question: [A statement that can be clearly true or false]
- Correct Answer: [True or False]
- Hint: [Helpful hint without giving away the answer]
- Explanation: [Brief explanation of why the answer is correct]
- Keywords: [3-5 key terms from the content]

Return your response in JSON format with keys: question, correct_answer, hint, explanation, keywords
"""
        
        elif question_type == 'fill_in_blank':
            prompt = base_prompt + """
Generate a FILL-IN-THE-BLANK question with the following format:
- Question: [Sentence with one key term replaced by ______]
- Correct Answer: [The missing word/phrase]
- Hint: [Helpful hint about the missing term]
- Explanation: [Brief explanation of the term]
- Keywords: [3-5 key terms from the content]

Return your response in JSON format with keys: question, correct_answer, hint, explanation, keywords
"""
        
        elif question_type == 'flashcard':
            prompt = base_prompt + """
Generate a FLASHCARD question with the following format:
- Question: [What is...? or Define...]
- Correct Answer: [Clear, concise definition or explanation]
- Hint: [Context clue or category]
- Explanation: [Additional context or examples]
- Keywords: [3-5 key terms from the content]

Return your response in JSON format with keys: question, correct_answer, hint, explanation, keywords
"""
        
        elif question_type == 'matching':
            prompt = base_prompt + """
Generate a MATCHING question with the following format:
- Question: [Instructions for matching]
- Pairs: [4 term-definition pairs from the content]
- Hint: [General guidance for matching]
- Explanation: [Brief explanation of the relationships]
- Keywords: [3-5 key terms from the content]

Return your response in JSON format with keys: question, pairs, hint, explanation, keywords
The pairs should be an array of objects with 'term' and 'definition' keys.
"""
        
        return prompt
    
    def _parse_openai_response(self, response_text: str, question_type: str) -> Dict[str, Any]:
        """Parse OpenAI response into structured question data."""
        try:
            # Clean the response text (remove markdown code blocks if present)
            clean_text = response_text.strip()
            if clean_text.startswith('```json'):
                clean_text = clean_text[7:]  # Remove ```json
            if clean_text.endswith('```'):
                clean_text = clean_text[:-3]  # Remove ```
            clean_text = clean_text.strip()

            # Try to parse as JSON
            data = json.loads(clean_text)
            
            # Process based on question type
            if question_type == 'multiple_choice':
                return {
                    'question': data.get('question', ''),
                    'correct_answer': data.get('correct_answer', ''),
                    'options': [data.get('correct_answer', '')] + data.get('distractors', []),
                    'hint': data.get('hint', ''),
                    'explanation': data.get('explanation', ''),
                    'keywords': data.get('keywords', []),
                    'difficulty_score': 0.5
                }
            
            elif question_type == 'true_false':
                # Ensure correct_answer is a string
                correct_answer = data.get('correct_answer', '')
                if isinstance(correct_answer, bool):
                    correct_answer = str(correct_answer).lower()

                return {
                    'question': data.get('question', ''),
                    'correct_answer': correct_answer,
                    'options': ['true', 'false'],
                    'hint': data.get('hint', ''),
                    'explanation': data.get('explanation', ''),
                    'keywords': data.get('keywords', []),
                    'difficulty_score': 0.4
                }

            elif question_type == 'fill_in_blank':
                return {
                    'question': data.get('question', ''),
                    'correct_answer': data.get('correct_answer', ''),
                    'options': [data.get('correct_answer', '')] + data.get('distractors', []),
                    'hint': data.get('hint', ''),
                    'explanation': data.get('explanation', ''),
                    'keywords': data.get('keywords', []),
                    'difficulty_score': 0.5
                }

            elif question_type == 'flashcard':
                return {
                    'question': data.get('question', ''),
                    'correct_answer': data.get('correct_answer', ''),
                    'front': data.get('question', ''),
                    'back': data.get('correct_answer', ''),
                    'options': [],
                    'hint': data.get('hint', ''),
                    'explanation': data.get('explanation', ''),
                    'keywords': data.get('keywords', []),
                    'difficulty_score': 0.3
                }

            elif question_type == 'matching':
                pairs = data.get('pairs', [])
                # Convert pairs to the format expected by the frontend
                terms = [pair.get('term', '') for pair in pairs]
                definitions = [pair.get('definition', '') for pair in pairs]

                return {
                    'question': data.get('question', ''),
                    'correct_answer': json.dumps({'terms': terms, 'definitions': definitions}),
                    'pairs': pairs,  # Include pairs for validation
                    'options': [],
                    'hint': data.get('hint', ''),
                    'explanation': data.get('explanation', ''),
                    'keywords': data.get('keywords', []),
                    'difficulty_score': 0.6
                }

            else:
                # Default fallback
                return {
                    'question': data.get('question', ''),
                    'correct_answer': data.get('correct_answer', ''),
                    'options': [],
                    'hint': data.get('hint', ''),
                    'explanation': data.get('explanation', ''),
                    'keywords': data.get('keywords', []),
                    'difficulty_score': 0.5
                }
                
        except json.JSONDecodeError:
            logger.error(f"Failed to parse OpenAI response as JSON: {response_text}")
            # Fallback parsing for non-JSON responses
            return self._fallback_parse(response_text, question_type)
    
    def _fallback_parse(self, response_text: str, question_type: str) -> Dict[str, Any]:
        """Fallback parsing when JSON parsing fails."""
        lines = response_text.strip().split('\n')
        
        # Basic extraction
        question = ""
        correct_answer = ""
        
        for line in lines:
            if line.startswith('Question:'):
                question = line.replace('Question:', '').strip()
            elif line.startswith('Correct Answer:') or line.startswith('Answer:'):
                correct_answer = line.replace('Correct Answer:', '').replace('Answer:', '').strip()
        
        return {
            'question': question or "What is the main concept in this content?",
            'correct_answer': correct_answer or "main concept",
            'options': [],
            'hint': "Focus on the key terms in the content.",
            'explanation': "This question tests recognition of key concepts.",
            'keywords': [],
            'difficulty_score': 0.5
        }
    
    def _generate_fallback_question(self, atom_id: str, content: str, question_type: str) -> GeneratedQuestion:
        """Generate a basic fallback question when OpenAI fails."""
        # Extract some basic keywords
        words = content.split()
        keywords = [w for w in words if len(w) > 4 and w.isalpha()][:3]
        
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
            question_type=question_type,
            text=question_text,
            correct_answer=correct_answer,
            options=[correct_answer, "alternative concept", "related topic", "other idea"] if question_type == 'multiple_choice' else [],
            hint="Focus on the key terms in the content.",
            guidance="Choose the most relevant option.",
            explanation="This is a fallback question generated when the AI system is unavailable."
        )
