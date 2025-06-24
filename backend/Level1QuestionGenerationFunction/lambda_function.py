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
        """Create a prompt for the specific question type with enhanced knowledge focus."""
        # Add randomization to encourage variety
        import random
        import time

        # Use current time and random seed to encourage different responses
        random_seed = int(time.time() * 1000) % 10000

        # Extract key concepts and knowledge elements from content
        knowledge_analysis = self._analyze_content_for_knowledge(content)
        diversity_instruction = self._get_diversity_instruction(random_seed)
        knowledge_focus = self._get_knowledge_focus_instruction(knowledge_analysis, random_seed)

        base_prompt = f"""CONTENT TO ANALYZE: '{content}'

KNOWLEDGE ANALYSIS:
{knowledge_analysis}

{knowledge_focus}

{diversity_instruction}

CRITICAL REQUIREMENTS FOR MEANINGFUL QUESTIONS:
1. Questions must test UNDERSTANDING, not just recognition
2. Focus on WHY, HOW, and WHAT IF scenarios when possible
3. Include specific details and concepts from the content
4. Avoid generic questions like "What is the main topic?"
5. Create questions that require knowledge application or analysis
6. Use precise terminology from the content

"""

        if question_type == "multiple_choice":
            # Add specific variation prompt for multiple choice
            variation_prompt = self._get_question_type_variation(question_type, random_seed)
            return base_prompt + variation_prompt + """Generate a multiple choice question with 4 options that tests DEEP UNDERSTANDING.

CRITICAL REQUIREMENTS FOR MEANINGFUL QUESTIONS:
1. The correct_answer MUST be exactly one of the options in the options array
2. Test UNDERSTANDING, not just recognition or recall
3. Focus on HOW, WHY, WHEN, or WHAT IF scenarios
4. Use specific concepts and terminology from the content
5. Create questions that require knowledge application or analysis
6. Generate distractors that are plausible but clearly wrong to someone who understands

QUESTION QUALITY STANDARDS:
- Test conceptual understanding, not just memorization
- Require reasoning or analysis to answer correctly
- Focus on practical applications or implications
- Examine cause-and-effect relationships
- Test knowledge of processes, methods, or procedures
- Evaluate understanding of advantages, limitations, or trade-offs

EXAMPLES OF KNOWLEDGE-RICH QUESTIONS:
- EXCELLENT: "What is the primary advantage of Unity Physics' constraint system for creating realistic joint behaviors in 3D simulations?"
- EXCELLENT: "How does Unity Physics handle collision detection to ensure accurate physical interactions between complex geometries?"
- EXCELLENT: "When would Unity Physics' force application methods be most effective for simulating realistic object movement?"
- EXCELLENT: "What happens when Unity Physics encounters conflicting constraints in a complex multi-body simulation?"

AVOID THESE GENERIC PATTERNS:
- "What is the main topic/concept/idea?"
- "What does this content discuss?"
- "Which term is mentioned?"
- Simple definition recall without context

DISTRACTOR GUIDELINES:
- Use related concepts from the same domain
- Include common misconceptions or alternatives
- Make them plausible but clearly incorrect
- Avoid obviously wrong or unrelated options

Format your response as JSON:
{
  "question": "Your knowledge-rich question here",
  "correct_answer": "The correct option",
  "options": ["The correct option", "Plausible wrong option 1", "Plausible wrong option 2", "Plausible wrong option 3"],
  "hint": "A helpful hint",
  "guidance": "Explanation of why the answer is correct"
}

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
        """Generate educational diversity instructions focused on meaningful learning."""
        import random
        random.seed(random_seed)

        # Educational focus areas that promote deep learning
        educational_focuses = [
            "Focus on CONCEPTUAL UNDERSTANDING - test why concepts matter and how they connect",
            "Focus on PRACTICAL APPLICATION - test how knowledge is used in real scenarios",
            "Focus on PROBLEM-SOLVING - test ability to apply concepts to solve challenges",
            "Focus on CRITICAL ANALYSIS - test evaluation of concepts' strengths and limitations",
            "Focus on CAUSE-AND-EFFECT - test understanding of relationships and consequences",
            "Focus on IMPLEMENTATION - test knowledge of how concepts work in practice",
            "Focus on CONTEXTUAL UNDERSTANDING - test when and where concepts apply",
            "Focus on COMPARATIVE ANALYSIS - test understanding through meaningful comparisons",
            "Focus on SYNTHESIS - test ability to combine multiple concepts meaningfully",
            "Focus on EVALUATION - test judgment about effectiveness and importance"
        ]

        # Knowledge-rich question approaches
        knowledge_approaches = [
            "Create questions that require REASONING and logical thinking",
            "Generate questions that test COMPREHENSION beyond memorization",
            "Design questions that require KNOWLEDGE TRANSFER to new situations",
            "Build questions that test UNDERSTANDING of underlying principles",
            "Craft questions that require ANALYSIS of components and relationships",
            "Develop questions that test SYNTHESIS of multiple concepts together"
        ]

        # Meaningful question starters that promote deeper thinking
        meaningful_starters = [
            "Use analytical starters: 'How does...', 'Why would...', 'What happens when...', 'Which approach...'",
            "Use evaluative starters: 'What makes...', 'How effective...', 'What advantage...', 'Which benefit...'",
            "Use application starters: 'In what situation...', 'When would you...', 'How could...', 'What would happen if...'",
            "Use comparative starters: 'How does X differ from...', 'What distinguishes...', 'Which is better for...'"
        ]

        selected_focus = random.choice(educational_focuses)
        selected_approach = random.choice(knowledge_approaches)
        selected_starter = random.choice(meaningful_starters)

        return f"""EDUCATIONAL DIVERSITY INSTRUCTION #{random_seed}:
{selected_focus}
{selected_approach}
{selected_starter}

LEARNING OBJECTIVE: Create questions that test genuine understanding and knowledge application, not just recognition or recall. The question should help learners demonstrate they truly comprehend the material."""

    def _get_question_type_variation(self, question_type: str, random_seed: int) -> str:
        """Generate specific variation instructions for each question type."""
        import random
        random.seed(random_seed + 1000)  # Different seed for type-specific variations

        if question_type == "multiple_choice":
            variations = [
                "Create a DEEP UNDERSTANDING question that tests WHY concepts work the way they do.\n",
                "Create an APPLICATION question that tests HOW concepts are used in practice.\n",
                "Create a PROBLEM-SOLVING question that tests ability to apply knowledge to scenarios.\n",
                "Create a CAUSE-AND-EFFECT question that tests understanding of relationships.\n",
                "Create an ADVANTAGE/LIMITATION question that tests evaluation of trade-offs.\n",
                "Create a COMPARISON question that tests understanding through contrasts.\n",
                "Create a CONSEQUENCE question that tests 'what happens when' scenarios.\n",
                "Create an IMPLEMENTATION question that tests knowledge of how things work.\n"
            ]
        elif question_type == "true_false":
            variations = [
                "Create a CAUSAL statement testing understanding of cause-and-effect relationships.\n",
                "Create a FUNCTIONAL statement testing knowledge of how things work in practice.\n",
                "Create a CONDITIONAL statement testing 'if-then' logical understanding.\n",
                "Create a LIMITATION statement testing knowledge of boundaries and constraints.\n",
                "Create a COMPARISON statement testing understanding of differences.\n",
                "Create an APPLICATION statement testing when/where concepts are used.\n",
                "Create a CONSEQUENCE statement testing what happens in specific scenarios.\n",
                "Create an ADVANTAGE statement testing understanding of benefits or drawbacks.\n"
            ]
        elif question_type == "flashcard":
            variations = [
                "Create a CONCEPTUAL flashcard: Front asks 'Why is [concept] important?' Back explains significance.\n",
                "Create a PRACTICAL flashcard: Front asks 'How would you use [tool/method]?' Back gives application.\n",
                "Create a PROBLEM-SOLVING flashcard: Front asks 'What would happen if [scenario]?' Back explains consequences.\n",
                "Create a COMPARISON flashcard: Front asks 'What's the key difference between [A] and [B]?' Back contrasts.\n",
                "Create an ADVANTAGE flashcard: Front asks 'What makes [concept] effective?' Back explains benefits.\n",
                "Create a TROUBLESHOOTING flashcard: Front asks 'When would [method] fail?' Back explains limitations.\n",
                "Create an IMPLEMENTATION flashcard: Front asks 'How does [process] actually work?' Back explains mechanism.\n",
                "Create an EVALUATION flashcard: Front asks 'When is [approach] the best choice?' Back explains criteria.\n"
            ]
        else:
            variations = ["Create a varied and unique question.\n"]

        return random.choice(variations)

    def _analyze_content_for_knowledge(self, content: str) -> str:
        """Analyze content to extract key knowledge elements for meaningful question generation."""
        import re

        analysis_parts = []

        # Extract key terms and concepts
        key_terms = self._extract_key_terms(content)
        if key_terms:
            analysis_parts.append(f"KEY TERMS: {', '.join(key_terms)}")

        # Identify processes, methods, or procedures
        processes = self._extract_processes(content)
        if processes:
            analysis_parts.append(f"PROCESSES/METHODS: {', '.join(processes)}")

        # Find relationships and connections
        relationships = self._extract_relationships(content)
        if relationships:
            analysis_parts.append(f"RELATIONSHIPS: {', '.join(relationships)}")

        # Identify purposes and functions
        purposes = self._extract_purposes(content)
        if purposes:
            analysis_parts.append(f"PURPOSES/FUNCTIONS: {', '.join(purposes)}")

        # Find examples or applications
        examples = self._extract_examples(content)
        if examples:
            analysis_parts.append(f"EXAMPLES/APPLICATIONS: {', '.join(examples)}")

        # Identify characteristics or properties
        characteristics = self._extract_characteristics(content)
        if characteristics:
            analysis_parts.append(f"CHARACTERISTICS: {', '.join(characteristics)}")

        if not analysis_parts:
            analysis_parts.append("GENERAL CONTENT: Focus on the main concepts and their significance")

        return "\n".join(analysis_parts)

    def _extract_key_terms(self, content: str) -> List[str]:
        """Extract key technical terms and important concepts."""
        import re

        # Look for capitalized terms, technical terms, and important concepts
        patterns = [
            r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b',  # Capitalized terms
            r'\b\w+(?:ing|tion|sion|ment|ness|ity|ism)\b',  # Terms with common suffixes
            r'\b(?:system|method|process|technique|approach|framework|model|theory)\b',  # Technical terms
        ]

        key_terms = set()
        for pattern in patterns:
            matches = re.findall(pattern, content, re.IGNORECASE)
            key_terms.update([match.strip() for match in matches if len(match.strip()) > 2])

        # Filter out common words
        common_words = {'the', 'and', 'for', 'are', 'with', 'this', 'that', 'from', 'they', 'have', 'been', 'will', 'can', 'all', 'any', 'may', 'use', 'used', 'using'}
        key_terms = [term for term in key_terms if term.lower() not in common_words]

        return list(key_terms)[:5]  # Return top 5 key terms

    def _extract_processes(self, content: str) -> List[str]:
        """Extract processes, methods, or procedures mentioned in content."""
        import re

        process_indicators = [
            r'(?:provides?|enables?|allows?|performs?|executes?|implements?|processes?)\s+([^.]+)',
            r'(?:how|when|where)\s+([^.]+)',
            r'(?:step|process|method|procedure|technique|approach)\s+(?:of|for|to)\s+([^.]+)',
        ]

        processes = []
        for pattern in process_indicators:
            matches = re.findall(pattern, content, re.IGNORECASE)
            processes.extend([match.strip() for match in matches if len(match.strip()) > 5])

        return processes[:3]  # Return top 3 processes

    def _extract_relationships(self, content: str) -> List[str]:
        """Extract relationships and connections between concepts."""
        import re

        relationship_patterns = [
            r'(\w+)\s+(?:includes?|contains?|consists? of|comprises?)\s+([^.]+)',
            r'(\w+)\s+(?:is|are)\s+(?:part of|component of|element of)\s+([^.]+)',
            r'(\w+)\s+(?:works? with|interacts? with|connects? to)\s+([^.]+)',
        ]

        relationships = []
        for pattern in relationship_patterns:
            matches = re.findall(pattern, content, re.IGNORECASE)
            for match in matches:
                if len(match) == 2:
                    relationships.append(f"{match[0]} → {match[1]}")

        return relationships[:3]  # Return top 3 relationships

    def _extract_purposes(self, content: str) -> List[str]:
        """Extract purposes, functions, or goals mentioned in content."""
        import re

        purpose_patterns = [
            r'(?:for|to)\s+([^.]+?)(?:\.|,|$)',
            r'(?:purpose|goal|aim|objective|function)\s+(?:is|of)\s+([^.]+)',
            r'(?:used|designed|intended)\s+(?:for|to)\s+([^.]+)',
        ]

        purposes = []
        for pattern in purpose_patterns:
            matches = re.findall(pattern, content, re.IGNORECASE)
            purposes.extend([match.strip() for match in matches if len(match.strip()) > 5])

        return purposes[:3]  # Return top 3 purposes

    def _extract_examples(self, content: str) -> List[str]:
        """Extract examples or applications mentioned in content."""
        import re

        example_patterns = [
            r'(?:such as|including|like|for example|e\.g\.)\s+([^.]+)',
            r'(?:examples?|instances?|cases?)\s+(?:of|include)\s+([^.]+)',
        ]

        examples = []
        for pattern in example_patterns:
            matches = re.findall(pattern, content, re.IGNORECASE)
            examples.extend([match.strip() for match in matches if len(match.strip()) > 3])

        return examples[:3]  # Return top 3 examples

    def _extract_characteristics(self, content: str) -> List[str]:
        """Extract characteristics, properties, or features mentioned in content."""
        import re

        characteristic_patterns = [
            r'(?:is|are)\s+((?:very|highly|extremely)?\s*\w+(?:ly)?)',
            r'(?:has|have|features?|properties?|characteristics?)\s+([^.]+)',
            r'(?:realistic|accurate|efficient|effective|powerful|advanced|simple|complex)\s+(\w+)',
        ]

        characteristics = []
        for pattern in characteristic_patterns:
            matches = re.findall(pattern, content, re.IGNORECASE)
            characteristics.extend([match.strip() for match in matches if len(match.strip()) > 3])

        return characteristics[:3]  # Return top 3 characteristics

    def _get_knowledge_focus_instruction(self, knowledge_analysis: str, random_seed: int) -> str:
        """Generate knowledge-focused instructions based on content analysis."""
        import random
        random.seed(random_seed + 2000)

        focus_strategies = [
            "Focus on testing DEEP UNDERSTANDING of the concepts and their practical implications.",
            "Create questions that require ANALYTICAL THINKING about the relationships between concepts.",
            "Generate questions that test COMPREHENSION of how the concepts work in practice.",
            "Focus on CONCEPTUAL UNDERSTANDING rather than simple memorization.",
            "Create questions that require KNOWLEDGE APPLICATION to new scenarios.",
            "Test CRITICAL THINKING about the significance and impact of the concepts.",
            "Focus on SYNTHESIS of multiple concepts and their interconnections.",
            "Generate questions that require EVALUATION of the concepts' effectiveness or importance."
        ]

        knowledge_types = [
            "Test understanding of CAUSE-AND-EFFECT relationships",
            "Focus on PROBLEM-SOLVING applications of the concepts",
            "Examine the CONTEXT and CONDITIONS where concepts apply",
            "Test knowledge of ADVANTAGES and LIMITATIONS",
            "Focus on COMPARISON with alternative approaches or concepts",
            "Test understanding of IMPLEMENTATION details and requirements"
        ]

        selected_strategy = random.choice(focus_strategies)
        selected_type = random.choice(knowledge_types)

        return f"""KNOWLEDGE FOCUS INSTRUCTION:
{selected_strategy}
{selected_type}

DEPTH REQUIREMENT: Create questions that go beyond surface-level recognition to test genuine understanding and knowledge application."""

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