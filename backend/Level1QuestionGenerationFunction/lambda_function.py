"""
AWS Lambda Function for Level 1 Question Generation

This function generates Level 1 (Recognition) questions for the atom learning app.
It's designed to be called via API Gateway from the main review system.
Level 1 questions focus on recognition and recall of key concepts.
"""

import json
import logging
import traceback
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict
from enum import Enum
import random
import re
# test
# test

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

class QuestionType(Enum):
    MULTIPLE_CHOICE = "multiple_choice"
    TRUE_FALSE = "true_false"
    FILL_IN_BLANK = "fill_in_blank"
    FLASHCARD = "flashcard"
    MATCHING = "matching"
    OPEN_ENDED = "open_ended"
    CODE = "code"
    SCENARIO = "scenario"

@dataclass
class GeneratedQuestion:
    atom_id: str
    level: int
    question_type: str
    text: str
    correct_answer: str
    options: Optional[List[str]] = None
    hint: Optional[str] = None
    guidance: Optional[str] = None
    pairs: Optional[List[Dict[str, str]]] = None
    front: Optional[str] = None
    back: Optional[str] = None

class QuestionGenerator:
    def __init__(self):
        # Universal synonym dictionary for creating variety across all professions
        self.synonyms = {
            "method": ["method", "approach", "technique", "way", "process"],
            "process": ["process", "procedure", "method", "approach", "technique"],
            "used": ["used", "utilized", "employed", "applied", "implemented"],
            "important": ["important", "crucial", "essential", "vital", "significant"],
            "helps": ["helps", "assists", "aids", "supports", "facilitates"],
            "creates": ["creates", "produces", "generates", "forms", "develops"],
            "involves": ["involves", "includes", "requires", "entails", "encompasses"],
            "effective": ["effective", "efficient", "successful", "productive", "beneficial"],
            "common": ["common", "typical", "standard", "usual", "frequent"],
            "primary": ["primary", "main", "principal", "key", "central"]
        }

        # Universal distractors that work across professions
        self.common_distractors = {
            "general_concepts": ["concept", "principle", "theory", "idea", "approach"],
            "action_words": ["analyze", "evaluate", "implement", "develop", "create"],
            "descriptive_terms": ["systematic", "comprehensive", "detailed", "specific", "general"],
            "professional_terms": ["standard", "protocol", "guideline", "framework", "model"],
            "measurement_terms": ["accurate", "precise", "approximate", "estimated", "calculated"]
        }

    def extract_keywords(self, content: str) -> List[str]:
        """Extract key terms from atom content using profession-agnostic patterns."""
        keywords = []

        # Extract terms in backticks (common for technical terms across professions)
        backtick_pattern = r'`([^`]+)`'
        backtick_terms = re.findall(backtick_pattern, content)
        keywords.extend(backtick_terms)

        # Extract quoted terms (definitions, specific terms)
        quoted_pattern = r'["\']([^"\']+)["\']'
        quoted_terms = re.findall(quoted_pattern, content)
        keywords.extend(quoted_terms)

        # Extract capitalized terms (proper nouns, specific concepts)
        capitalized_pattern = r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b'
        capitalized_terms = re.findall(capitalized_pattern, content)
        keywords.extend(capitalized_terms)

        # Extract terms that appear to be definitions (X is Y pattern)
        definition_pattern = r'(\w+(?:\s+\w+)*)\s+(?:is|are|refers to|means|involves)\s+'
        definition_terms = re.findall(definition_pattern, content, re.IGNORECASE)
        keywords.extend(definition_terms)

        # Extract numbered or bulleted list items
        list_pattern = r'(?:^\d+\.|^[-•*])\s*([^.\n]+)'
        list_items = re.findall(list_pattern, content, re.MULTILINE)
        keywords.extend([item.strip() for item in list_items])

        # Clean and filter keywords
        cleaned_keywords = []
        for keyword in keywords:
            keyword = keyword.strip()
            if len(keyword) > 2 and len(keyword) < 50:  # Reasonable length
                cleaned_keywords.append(keyword)

        # Remove duplicates and return
        return list(set(cleaned_keywords))

    def get_synonym(self, word: str) -> str:
        """Get a random synonym for a word to create variety."""
        word_lower = word.lower()
        if word_lower in self.synonyms:
            synonyms = self.synonyms[word_lower]
            return random.choice(synonyms)
        return word

    def get_distractors(self, atom_content: str, keywords: List[str], count: int = 3) -> List[str]:
        """Get distractor options for multiple choice questions based on content analysis."""
        distractors = []

        # Determine content type and select appropriate distractors
        content_lower = atom_content.lower()

        # Check for different professional domains
        if any(term in content_lower for term in ["analyze", "research", "study", "data"]):
            distractors.extend(self.common_distractors["action_words"])
        elif any(term in content_lower for term in ["process", "procedure", "step", "method"]):
            distractors.extend(self.common_distractors["professional_terms"])
        elif any(term in content_lower for term in ["measure", "calculate", "estimate", "assess"]):
            distractors.extend(self.common_distractors["measurement_terms"])
        else:
            # Use general concepts as fallback
            distractors.extend(self.common_distractors["general_concepts"])
            distractors.extend(self.common_distractors["descriptive_terms"])

        # Add some variations of the actual keywords as distractors
        if keywords:
            for keyword in keywords[:2]:  # Use first 2 keywords
                # Create variations by adding prefixes/suffixes
                variations = [
                    f"non-{keyword.lower()}",
                    f"pseudo-{keyword.lower()}",
                    f"{keyword.lower()}-like",
                    f"anti-{keyword.lower()}"
                ]
                distractors.extend(variations)

        # Remove duplicates and select random distractors
        unique_distractors = list(set(distractors))
        if len(unique_distractors) >= count:
            return random.sample(unique_distractors, count)
        else:
            # If not enough distractors, pad with generic ones
            generic_distractors = ["alternative approach", "different method", "unrelated concept", "opposite principle"]
            all_distractors = unique_distractors + generic_distractors
            return random.sample(all_distractors, min(count, len(all_distractors)))

    def generate_level1_question(self, atom_id: str, content: str, last_question_type: Optional[str] = None, preferred_question_types: Optional[List[str]] = None) -> GeneratedQuestion:
        """Generate a Level 1 (Recognition) question."""
        keywords = self.extract_keywords(content)

        # Available question types for Level 1
        available_types = [
            QuestionType.MULTIPLE_CHOICE,
            QuestionType.TRUE_FALSE,
            QuestionType.FILL_IN_BLANK,
            QuestionType.FLASHCARD,
            QuestionType.MATCHING
        ]

        # If user has preferred types, use them first
        if preferred_question_types:
            # Convert string preferences to QuestionType enums
            preferred_enums = []
            for pref in preferred_question_types:
                try:
                    preferred_enums.append(QuestionType(pref.lower()))
                except ValueError:
                    # Skip invalid question types
                    continue

            # Filter available types to only include preferred ones
            if preferred_enums:
                available_types = [qt for qt in available_types if qt in preferred_enums]

        # Remove the last question type to ensure variety (only if we have multiple options)
        if last_question_type and len(available_types) > 1:
            available_types = [qt for qt in available_types if qt.value != last_question_type]

        # If no types left, use all types
        if not available_types:
            available_types = [
                QuestionType.MULTIPLE_CHOICE,
                QuestionType.TRUE_FALSE,
                QuestionType.FILL_IN_BLANK,
                QuestionType.FLASHCARD,
                QuestionType.MATCHING
            ]

        # Select a question type (prefer user's choice if available)
        question_type = random.choice(available_types)
        
        # Generate question based on type
        if question_type == QuestionType.MULTIPLE_CHOICE:
            return self._generate_multiple_choice(atom_id, content, keywords)
        elif question_type == QuestionType.TRUE_FALSE:
            return self._generate_true_false(atom_id, content, keywords)
        elif question_type == QuestionType.FILL_IN_BLANK:
            return self._generate_fill_in_blank(atom_id, content, keywords)
        elif question_type == QuestionType.FLASHCARD:
            return self._generate_flashcard(atom_id, content, keywords)
        elif question_type == QuestionType.MATCHING:
            return self._generate_matching(atom_id, content, keywords)
        else:
            # Fallback to multiple choice
            return self._generate_multiple_choice(atom_id, content, keywords)

    def _generate_multiple_choice(self, atom_id: str, content: str, keywords: List[str]) -> GeneratedQuestion:
        """Generate a multiple choice question for any profession."""
        if not keywords:
            # Fallback question
            question_text = "What is the main concept described in this content?"
            correct_answer = "The primary concept explained"
            options = [correct_answer, "A secondary concept", "An unrelated topic", "None of the above"]
        else:
            main_keyword = keywords[0]

            # Create profession-agnostic question variations
            question_templates = [
                f"What is the {self.get_synonym('primary')} {self.get_synonym('method')} described for {main_keyword}?",
                f"Which {self.get_synonym('approach')} is {self.get_synonym('used')} when dealing with {main_keyword}?",
                f"What {self.get_synonym('process')} {self.get_synonym('involves')} {main_keyword}?",
                f"Which concept is most closely related to {main_keyword}?",
                f"What is the {self.get_synonym('important')} characteristic of {main_keyword}?",
                f"Which term best describes {main_keyword}?"
            ]

            question_text = random.choice(question_templates)
            correct_answer = main_keyword

            # Get distractors and create options
            distractors = self.get_distractors(content, keywords, 3)
            options = [correct_answer] + distractors
            random.shuffle(options)

        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.MULTIPLE_CHOICE.value,
            text=question_text,
            correct_answer=correct_answer,
            options=options,
            hint=f"Look for the main concept or term mentioned in the content.",
            guidance="Choose the correct option from the list below."
        )

    def _generate_true_false(self, atom_id: str, content: str, keywords: List[str]) -> GeneratedQuestion:
        """Generate a true/false question for any profession."""
        if keywords and len(keywords) > 0:
            main_keyword = keywords[0]

            # Randomly choose true or false
            is_true = random.choice([True, False])

            if is_true:
                # Create true statements based on content analysis
                true_templates = [
                    f"{main_keyword} is {self.get_synonym('important')} in this context.",
                    f"The {self.get_synonym('process')} {self.get_synonym('involves')} {main_keyword}.",
                    f"{main_keyword} is a {self.get_synonym('common')} {self.get_synonym('approach')} in this field.",
                    f"Understanding {main_keyword} {self.get_synonym('helps')} with this concept.",
                    f"{main_keyword} is {self.get_synonym('used')} as described in the content."
                ]
                statement = random.choice(true_templates)
                correct_answer = "true"
            else:
                # Create false statements by introducing incorrect information
                false_templates = [
                    f"{main_keyword} is rarely {self.get_synonym('used')} in professional practice.",
                    f"The {self.get_synonym('method')} does not {self.get_synonym('involve')} {main_keyword}.",
                    f"{main_keyword} is an outdated {self.get_synonym('approach')} in this field.",
                    f"Understanding {main_keyword} is not {self.get_synonym('important')} for this concept.",
                    f"{main_keyword} contradicts the {self.get_synonym('primary')} principle described."
                ]
                statement = random.choice(false_templates)
                correct_answer = "false"
        else:
            # Fallback statement
            statement = "This content describes a professional concept or practice."
            correct_answer = "true"

        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.TRUE_FALSE.value,
            text=statement,
            correct_answer=correct_answer,
            hint="Consider what the content actually states about this concept.",
            guidance="Choose True or False for the statement above."
        )

    def _generate_fill_in_blank(self, atom_id: str, content: str, keywords: List[str]) -> GeneratedQuestion:
        """Generate a fill-in-the-blank question for any profession."""
        if keywords and len(keywords) > 0:
            main_keyword = keywords[0]

            # Create profession-agnostic fill-in-blank templates
            templates = [
                f"The {self.get_synonym('primary')} ______ {self.get_synonym('used')} in this {self.get_synonym('process')} is {main_keyword}.",
                f"When implementing this {self.get_synonym('approach')}, the key ______ to consider is {main_keyword}.",
                f"The most {self.get_synonym('important')} ______ in this context is {main_keyword}.",
                f"This {self.get_synonym('method')} {self.get_synonym('involves')} understanding the ______ of {main_keyword}.",
                f"The ______ that best describes this concept is {main_keyword}.",
                f"In professional practice, ______ refers to {main_keyword}."
            ]

            question_text = random.choice(templates)
            correct_answer = main_keyword

            # Create options including the correct answer
            distractors = self.get_distractors(content, keywords, 2)
            options = [correct_answer] + distractors
            random.shuffle(options)
        else:
            question_text = "The main concept described in this content is ______."
            correct_answer = "the primary concept"
            options = [correct_answer, "a secondary idea", "an unrelated topic"]

        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.FILL_IN_BLANK.value,
            text=question_text,
            correct_answer=correct_answer,
            options=options,
            hint=f"Look for the key term that completes the statement meaningfully.",
            guidance="Fill in the blank with the correct term from the options."
        )

    def _generate_flashcard(self, atom_id: str, content: str, keywords: List[str]) -> GeneratedQuestion:
        """Generate a flashcard question for any profession."""
        if keywords and len(keywords) > 0:
            main_keyword = keywords[0]

            # Create profession-agnostic flashcard fronts
            front_templates = [
                f"What is the {self.get_synonym('primary')} concept related to {main_keyword}?",
                f"Define or explain {main_keyword} in this context.",
                f"What {self.get_synonym('method')} or {self.get_synonym('approach')} involves {main_keyword}?",
                f"How is {main_keyword} {self.get_synonym('used')} in professional practice?",
                f"What makes {main_keyword} {self.get_synonym('important')} in this field?",
                f"Describe the role of {main_keyword} in this {self.get_synonym('process')}."
            ]

            front = random.choice(front_templates)

            # Create a comprehensive back based on content analysis
            if len(content) > 100:
                # Use a portion of the content as the back
                back = content[:150] + "..." if len(content) > 150 else content
            else:
                back = content
        else:
            front = "What is the main concept described in this content?"
            back = "The primary concept or principle explained in the learning material"

        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.FLASHCARD.value,
            text="",  # Not used for flashcards
            correct_answer=back,
            front=front,
            back=back,
            hint="Think about the key information presented in the content.",
            guidance="Review the question, then check your understanding with the answer."
        )

    def _generate_matching(self, atom_id: str, content: str, keywords: List[str]) -> GeneratedQuestion:
        """Generate a matching question for any profession."""
        pairs = []

        if keywords and len(keywords) >= 2:
            # Create pairs from keywords and content analysis
            for i, keyword in enumerate(keywords[:4]):  # Use up to 4 keywords
                # Create descriptions based on content context
                descriptions = [
                    f"A {self.get_synonym('method')} or {self.get_synonym('approach')} involving {keyword}",
                    f"The {self.get_synonym('process')} that {self.get_synonym('involves')} {keyword}",
                    f"A {self.get_synonym('concept')} related to {keyword}",
                    f"The {self.get_synonym('principle')} behind {keyword}",
                    f"An {self.get_synonym('important')} aspect of {keyword}"
                ]

                # Select a description that makes sense
                description = descriptions[i % len(descriptions)]
                pairs.append({"term": keyword, "description": description})
        else:
            # Fallback pairs for generic content
            pairs = [
                {"term": "Primary Concept", "description": "The main idea presented in the content"},
                {"term": "Key Method", "description": "The approach or technique described"},
                {"term": "Important Process", "description": "The procedure or steps involved"},
                {"term": "Core Principle", "description": "The fundamental rule or guideline"}
            ]

        # Ensure we have at least 3 pairs for a good matching question
        while len(pairs) < 3:
            generic_pairs = [
                {"term": "Supporting Concept", "description": "Additional information that supports the main idea"},
                {"term": "Related Practice", "description": "A practice or application mentioned in the content"},
                {"term": "Key Factor", "description": "An important element or consideration"}
            ]
            pairs.extend(generic_pairs)
            break

        # Limit to 4 pairs maximum for usability
        pairs = pairs[:4]

        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.MATCHING.value,
            text="Match each term with its correct description:",
            correct_answer="All pairs matched correctly",
            pairs=pairs,
            hint="Look for relationships between terms and their meanings in the content.",
            guidance="Drag and drop or select to match each term with its corresponding description."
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
        
        # Extract parameters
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
                    'Content-Type': 'application/json'
                },
                'body': json.dumps({
                    'error': 'Missing required parameters: atomId and content'
                })
            }

        # Generate question
        generator = QuestionGenerator()

        if level == 1:
            question = generator.generate_level1_question(atom_id, content, last_question_type, preferred_question_types)
        else:
            # This function only handles Level 1 questions
            # Use Level2QuestionGenerationFunction for Level 2 questions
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
        result = asdict(question)
        
        logger.info(f"Generated question: {result}")
        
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
        logger.error(f"Error generating question: {str(e)}")
        logger.error(traceback.format_exc())
        
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps({
                'error': f'Internal server error: {str(e)}'
            })
        }
