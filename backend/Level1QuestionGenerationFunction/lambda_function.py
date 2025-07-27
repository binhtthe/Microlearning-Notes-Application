"""
OpenAI-Powered AWS Lambda Function for Level 1 Question Generation with Vietnamese Support

This function generates Level 1 (Recognition) questions for the atom learning app
using OpenAI's API for high-quality, diverse question generation.
It's designed to be called via API Gateway from the main review system.
Level 1 questions focus on recognition and recall of key concepts.

Features:
- OpenAI-powered question generation for superior quality
- Support for 5 question types: multiple choice, true/false, fill-in-blank, flashcard, matching
- Automatic question type rotation to avoid repetition
- Vietnamese language support with proper diacritics and cultural context
- Language detection and appropriate question generation
- Self-contained implementation without external modules

Updated: 2025-07-20 - Fixed Python 3.13 runtime configuration and dependency versions
"""

import json
import logging
import traceback
import os
import random
import sys
import unicodedata
import re
import asyncio
import requests
import time
import concurrent.futures
from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from enum import Enum

# Configure logging
# test
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Import OpenAI
try:
    from openai import OpenAI
except ImportError:
    logger.error("OpenAI library not installed. Please install with: pip install openai")
    raise

# Vietnamese language support functions (embedded for Lambda compatibility)
def detect_language(text: str) -> str:
    """Detect if text is Vietnamese, English, or mixed"""
    if not text:
        return "unknown"

    # Count Vietnamese-specific characters
    vietnamese_chars = re.findall(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]', text)
    vietnamese_ratio = len(vietnamese_chars) / len(text) if text else 0

    # Vietnamese words patterns
    vietnamese_words = re.findall(r'\b(?:là|của|và|với|trong|cho|từ|có|được|này|đó|một|các|những|khi|nếu|để|về|theo|như|sẽ|đã|đang|bị|phải|cần|nên|có thể|không|chỉ|cũng|rất|nhiều|ít|học|máy|tính|dữ|liệu|thuật|toán|mạng|neural|trí|tuệ|nhân|tạo)\b', text.lower())
    vietnamese_word_ratio = len(vietnamese_words) / len(text.split()) if text.split() else 0

    if vietnamese_ratio > 0.02 or vietnamese_word_ratio > 0.15:
        return "vietnamese"
    elif vietnamese_ratio > 0.01 or vietnamese_word_ratio > 0.05:
        return "mixed"
    else:
        return "english"

def normalize_vietnamese_text(text: str) -> str:
    """Normalize Vietnamese text for better processing"""
    if not text:
        return text

    # Normalize Unicode (NFC form for Vietnamese)
    text = unicodedata.normalize('NFC', text)

    # First preserve paragraph breaks, then normalize spaces
    text = re.sub(r'\n\s*\n\s*\n+', '\n\n', text)  # Multiple line breaks to double
    text = re.sub(r'(?<!\n) +', ' ', text)  # Multiple spaces to single (but not after newlines)
    text = re.sub(r' +(?=\n)', '', text)  # Remove trailing spaces before newlines

    return text.strip()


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
    """OpenAI-powered question generator with multi-threading support."""

    def __init__(self):
        """Initialize the OpenAI client."""
        self.api_key = os.getenv('OPENAI_API_KEY')
        if not self.api_key:
            raise ValueError("OPENAI_API_KEY environment variable is required")

        self.model = "gpt-3.5-turbo"

        # Performance tracking
        self.start_time = None
        self.performance_metrics = {}

    async def generate_question_async(self, atom_id: str, content: str, question_type: str,
                                    last_question_type: Optional[str] = None) -> GeneratedQuestion:
        """Generate a question using OpenAI with async support for multi-threading."""
        try:
            prompt = self._create_prompt(content, question_type)

            # Detect language for system message
            language = detect_language(content)
            system_message = self._get_system_message(language)

            # Use requests in thread pool for multi-threading compatibility
            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            }

            payload = {
                "model": self.model,
                "messages": [
                    {"role": "system", "content": system_message},
                    {"role": "user", "content": prompt}
                ],
                "max_tokens": 500,
                "temperature": 0.7
            }

            # Run in thread pool to maintain async behavior
            loop = asyncio.get_event_loop()
            response = await loop.run_in_executor(
                None,
                lambda: requests.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers=headers,
                    json=payload,
                    timeout=15
                )
            )

            if response.status_code == 200:
                response_data = response.json()
                response_text = response_data['choices'][0]['message']['content'].strip()
                return self._parse_response(atom_id, question_type, response_text, content)
            else:
                raise Exception(f"OpenAI API error {response.status_code}: {response.text}")

        except Exception as e:
            logger.error(f"Async OpenAI API error: {str(e)}")
            raise

    def generate_question(self, atom_id: str, content: str, question_type: str,
                         last_question_type: Optional[str] = None) -> GeneratedQuestion:
        """Generate a question using OpenAI (synchronous fallback)."""
        try:
            # Run async function in sync context using asyncio.run for Python 3.13 compatibility
            return asyncio.run(
                self.generate_question_async(atom_id, content, question_type, last_question_type)
            )

        except Exception as e:
            logger.error(f"OpenAI API error: {str(e)}")
            raise

    async def generate_multiple_questions_async(self, requests: List[Dict]) -> List[GeneratedQuestion]:
        """Generate multiple questions simultaneously using true multi-threading."""
        self.start_time = time.time()

        logger.info(f"🚀 MULTI-THREADING: Processing {len(requests)} questions simultaneously")

        # Create tasks for all questions simultaneously
        tasks = []
        for req in requests:
            task = self.generate_question_async(
                req['atom_id'],
                req['content'],
                req['question_type'],
                req.get('last_question_type')
            )
            tasks.append(task)

        # Process ALL questions simultaneously - true parallelism
        results = await asyncio.gather(*tasks, return_exceptions=True)

        processing_time = time.time() - self.start_time
        successful_results = [r for r in results if isinstance(r, GeneratedQuestion)]
        failed_results = [r for r in results if isinstance(r, Exception)]

        # Performance metrics
        self.performance_metrics = {
            'processing_time': processing_time,
            'total_requests': len(requests),
            'successful_requests': len(successful_results),
            'failed_requests': len(failed_results),
            'requests_per_second': len(requests) / processing_time if processing_time > 0 else 0,
            'parallelism_efficiency': len(requests) * 3.0 / processing_time if processing_time > 0 else 0,  # 3s baseline per request
            'multi_threading_achieved': processing_time <= 15.0  # Target: all requests in 15s
        }

        logger.info(f"⚡ MULTI-THREADING COMPLETE: {len(successful_results)}/{len(requests)} successful in {processing_time:.2f}s")
        logger.info(f"🚀 Parallelism Efficiency: {self.performance_metrics['parallelism_efficiency']:.1f}x speedup")

        return successful_results

    def _get_system_message(self, language: str) -> str:
        """Get language-appropriate system message for OpenAI."""
        if language == "vietnamese":
            return """Bạn là một chuyên gia tạo nội dung giáo dục, chuyên về việc tạo ra các câu hỏi học tập chất lượng cao bằng tiếng Việt.
            Hãy tạo câu hỏi phù hợp với văn hóa học tập Việt Nam, sử dụng ngữ pháp tiếng Việt chính xác và duy trì các dấu thanh điệu đúng cách."""
        else:
            return "You are an expert educational content creator specializing in generating high-quality learning questions."

    def _create_prompt(self, content: str, question_type: str) -> str:
        """Create a prompt for Level 1 (Basic Recognition) questions with Vietnamese language support."""
        # Add randomization to encourage variety
        import random
        import time

        # Use current time and random seed to encourage different responses
        random_seed = int(time.time() * 1000) % 10000

        # Detect language and normalize content
        content = normalize_vietnamese_text(content)
        language = detect_language(content)

        logger.info(f"Detected language: {language} for content: {content[:100]}...")

        # Extract key concepts and knowledge elements from content
        knowledge_analysis = self._analyze_content_for_knowledge(content)
        diversity_instruction = self._get_diversity_instruction(random_seed)

        # Create language-specific instructions
        language_instruction = self._get_language_instruction(language)

        base_prompt = f"""CONTENT TO ANALYZE: '{content}'

KNOWLEDGE ANALYSIS:
{knowledge_analysis}

{diversity_instruction}

{language_instruction}

LEVEL 1 (BASIC RECOGNITION) REQUIREMENTS:
This is Level 1 - Basic Recognition. Questions must be SIMPLE and test only what is EXPLICITLY STATED in the content.

CRITICAL REQUIREMENTS FOR LEVEL 1 QUESTIONS:
1. Test RECOGNITION of keywords, terms, and facts directly stated in the content
2. Questions should be EASY to answer with close to 100% correct rate
3. Focus ONLY on what is explicitly mentioned in the content - NO inference required
4. Use SIMPLE, clear language that matches the content
5. Test recognition of main concepts and basic facts only
6. Questions should help users identify and remember key terms from the content

WHAT TO AVOID (These are for higher levels, NOT Level 1):
- WHY, HOW, or WHAT IF questions that require analysis
- Questions requiring knowledge application or inference
- Complex reasoning or problem-solving questions
- Questions about implications, advantages, or trade-offs
- Anything not directly stated in the content

LEVEL 1 FOCUS AREAS:
- Identify key terms mentioned in the content
- Recognize main concepts explicitly stated
- Match terms with their descriptions from the content
- Simple factual recall of what is written
- Basic definition recognition

"""

        if question_type == "multiple_choice":
            # Add specific variation prompt for multiple choice
            variation_prompt = self._get_question_type_variation(question_type, random_seed)
            return base_prompt + variation_prompt + """Generate a Level 1 multiple choice question with 4 options that tests BASIC RECOGNITION.

LEVEL 1 MULTIPLE CHOICE REQUIREMENTS:
1. The correct_answer MUST be exactly one of the options in the options array
2. Test RECOGNITION of terms, concepts, or facts directly stated in the content
3. Questions should be SIMPLE and EASY to answer
4. Focus on identifying what is explicitly mentioned in the content
5. Use clear, straightforward language from the content
6. Generate distractors that are clearly different from the correct answer
7. NEVER use meta-references like "according to the content", "the content states", etc.
8. Make questions sound NATURAL and DIRECT as if asking about the topic itself

LEVEL 1 QUESTION PATTERNS (Choose one approach):
- "What does [specific term] do?" (using the description from content)
- "What is [term] used for?"
- "[Term] [action/description from content]. What is this [term]?"
- "Which [category] [description from content]?"
- "What [action/function] does [term] perform?"
- "How does [term] work?" (only if process is described)
- "Where is [term] used?" (only if context is provided)

AVOID VAGUE META-REFERENCES:
- "According to the content" (users don't know what "content" means)
- "The content states" (awkward and artificial)
- "Which term is mentioned in the content?" (too generic)
- "Which of the following is mentioned?" (pattern matching, not learning)

EXAMPLES OF GOOD LEVEL 1 QUESTIONS (natural and direct):
For content "The print() function in Python displays data on the screen":
- EXCELLENT: "What does the print() function do?"
- EXCELLENT: "Where does the print() function display data?"
- EXCELLENT: "Which Python function displays data on the screen?"

For content "Variables store data values in programming":
- EXCELLENT: "What do variables store?"
- EXCELLENT: "What are variables used for?"
- EXCELLENT: "Which programming concept stores data values?"

For content "Machine Learning automates analytical model building":
- EXCELLENT: "What does Machine Learning automate?"
- EXCELLENT: "Machine Learning is used to automate what process?"

EXAMPLES OF BAD LEVEL 1 QUESTIONS (avoid these):
- BAD: "According to the content, what does Machine Learning automate?" (vague meta-reference)
- BAD: "The content states that variables store what?" (awkward phrasing)
- BAD: "Which term is mentioned in the content?" (too generic)
- BAD: Questions with options unrelated to the atom content

AVOID THESE (Too advanced for Level 1):
- Questions requiring analysis or reasoning
- "Why" or "How" questions unless explicitly answered in content
- Questions about advantages, disadvantages, or comparisons
- Application or scenario-based questions
- Inference beyond what's directly stated

DISTRACTOR GUIDELINES FOR LEVEL 1:
- Create distractors that are semantically related to the content domain
- Use variations of the correct answer that are clearly wrong
- Include plausible but incorrect functions/purposes related to the topic
- Make distractors easy to eliminate for someone who read the content
- Avoid completely unrelated terms (like "Machine Learning" for a print() function question)

EXAMPLES OF GOOD DISTRACTORS:
For "What does the print() function do?":
- GOOD: "Accepts user input", "Calculates numbers", "Stores data" (related to programming)
- BAD: "Machine Learning", "Artificial Intelligence" (unrelated to the specific content)

For "What do variables store?":
- GOOD: "Program instructions", "Function names", "Error messages" (related to programming)
- BAD: "Deep Learning", "Big Data Analysis" (unrelated to the specific content)

CRITICAL: Questions must be NATURAL and DIRECT. Never use phrases like:
- "According to the content"
- "The content states"
- "Based on the content"
- "In the content"
- "From the content"

Format your response as JSON:
{
  "question": "Your natural, direct question here (no meta-references)",
  "correct_answer": "The correct option",
  "options": ["The correct option", "Simple wrong option 1", "Simple wrong option 2", "Simple wrong option 3"],
  "hint": "A helpful hint",
  "guidance": "Simple explanation of why the answer is correct"
}

Make sure the correct_answer exactly matches one of the items in the options array."""

        elif question_type == "true_false":
            variation_prompt = self._get_question_type_variation(question_type, random_seed)
            return base_prompt + variation_prompt + """Generate a Level 1 true/false question for basic recognition.

LEVEL 1 TRUE/FALSE REQUIREMENTS:
1. Create statements that are DIRECTLY verifiable from the content
2. Use SIMPLE, clear statements about facts mentioned in the content
3. Test recognition of what is explicitly stated, not inference
4. Make statements easy to verify as true or false
5. Focus on key terms, facts, or concepts from the content

LEVEL 1 STATEMENT PATTERNS (Choose one approach):
- "[Specific fact from content]" (direct statement)
- "[Term] is used for [purpose mentioned in content]"
- "[Term] does [action mentioned in content]"
- "[Term] [characteristic/property from content]"
- "[Process] happens [how/where/when from content]"

EXAMPLES of good Level 1 true/false questions:
For content "The print() function in Python displays data on the screen":
- GOOD: "The print() function displays data on the screen" (True)
- GOOD: "The print() function is used for input" (False)
- GOOD: "Python uses the print() function to display data" (True)

For content "Variables store data values in programming":
- GOOD: "Variables store data values" (True)
- GOOD: "Variables delete data values" (False)
- GOOD: "Variables are used in programming" (True)

For content "Machine Learning automates analytical model building":
- GOOD: "Machine Learning automates analytical model building" (True)
- GOOD: "Machine Learning requires manual model building" (False)

AVOID THESE (Too advanced for Level 1):
- Statements requiring analysis or reasoning
- Complex conditional statements
- Comparative statements unless explicitly stated
- Statements about processes not mentioned in content
- Inference beyond what's directly stated

DIVERSITY STRATEGIES FOR LEVEL 1:
- Vary between positive and negative statements
- Test different key terms from the content
- Use different sentence structures while staying simple
- Focus on different facts mentioned in the content

CRITICAL: Statements must be NATURAL and DIRECT. Never use phrases like:
- "According to the content"
- "The content states"
- "Based on the content"

Format your response as JSON:
{
  "question": "Your natural, direct statement here (no meta-references)",
  "correct_answer": "True" or "False",
  "hint": "A helpful hint",
  "guidance": "Simple explanation of why the answer is correct"
}"""

        elif question_type == "fill_in_blank":
            return base_prompt + """Generate a Level 1 fill-in-the-blank question for basic recognition.

CRITICAL REQUIREMENT: Your question MUST contain exactly one blank represented by _____ (five underscores).

LEVEL 1 FILL-IN-THE-BLANK REQUIREMENTS:
1. Remove a KEY TERM or important word that is explicitly mentioned in the content
2. The missing word should be easily identifiable from the content
3. Create a simple sentence that directly relates to the content
4. The blank should test recognition of important terms, not complex concepts
5. Make the question easy to answer for someone who read the content
6. MANDATORY: Replace the removed word with exactly _____ (five underscores)

LEVEL 1 FILL-IN-THE-BLANK PATTERNS:
- Take a key sentence from the content and remove the main term
- Remove the subject or object that is clearly stated
- Remove action words (verbs) that are explicitly mentioned
- Remove descriptive terms that are directly stated

EXAMPLES of good Level 1 fill-in-the-blank questions:
For content "The print() function in Python displays data on the screen":
- GOOD: "The _____ function in Python displays data on the screen" (Answer: print())
- GOOD: "The print() function displays data on the _____" (Answer: screen)
- GOOD: "The print() function in _____ displays data" (Answer: Python)

For content "Variables store data values in programming":
- GOOD: "_____ store data values in programming" (Answer: Variables)
- GOOD: "Variables store _____ values in programming" (Answer: data)

AVOID THESE (Too advanced for Level 1):
- Removing words that require inference
- Complex sentences with multiple blanks
- Removing words not explicitly mentioned in content
- Questions requiring analysis or reasoning

CRITICAL: Questions must be NATURAL and DIRECT. Never use meta-references.
MANDATORY: The "question" field MUST contain _____ where the answer should go.

Format your response as JSON:
{
  "question": "Your sentence with _____ replacing the key term",
  "correct_answer": "The key term/word that fills the blank",
  "hint": "A helpful hint",
  "guidance": "Simple explanation of why this word is correct"
}

EXAMPLE RESPONSE:
{
  "question": "Rạn san hô đóng vai trò quan trọng trong việc _____ môi trường biển",
  "correct_answer": "bảo vệ",
  "hint": "Hành động giữ gìn và che chở",
  "guidance": "Rạn san hô có chức năng bảo vệ môi trường biển khỏi các tác động tiêu cực"
}"""

        elif question_type == "flashcard":
            variation_prompt = self._get_question_type_variation(question_type, random_seed)
            return base_prompt + variation_prompt + """Generate a Level 1 flashcard for basic recognition.

LEVEL 1 FLASHCARD REQUIREMENTS:
1. Front side should ask about specific terms or facts from the content
2. Back side should provide the answer directly from the content
3. Focus on simple recognition, not complex understanding
4. Test key terms, definitions, or facts explicitly mentioned
5. Keep questions simple and answers straightforward

LEVEL 1 FLASHCARD PATTERNS (Choose one approach):
- "What is [term]?" → "Definition from content"
- "What does [term] do?" → "Function/purpose from content"
- "What is [term] used for?" → "Purpose from content"
- "How does [term] work?" → "Process from content (if described)"
- "Where is [term] used?" → "Context from content (if mentioned)"

EXAMPLES of good Level 1 flashcards:
For content "The print() function in Python displays data on the screen":
- GOOD Front: "What does the print() function do?" Back: "Displays data on the screen"
- GOOD Front: "Where does print() display data?" Back: "On the screen"
- GOOD Front: "Which Python function displays data?" Back: "print() function"

For content "Variables store data values in programming":
- GOOD Front: "What do variables store?" Back: "Data values"
- GOOD Front: "What are variables used for?" Back: "Storing data values"
- GOOD Front: "Where are variables used?" Back: "In programming"

For content "Machine Learning automates analytical model building":
- GOOD Front: "What does Machine Learning automate?" Back: "Analytical model building"
- GOOD Front: "What is Machine Learning used for?" Back: "Automating analytical model building"

AVOID THESE (Too advanced for Level 1):
- "Why" questions requiring analysis
- "How" questions about processes not explained
- Comparison questions
- Application or scenario questions
- Questions requiring inference

DIVERSITY STRATEGIES FOR LEVEL 1:
- Focus on different key terms from the content
- Vary between asking about terms, functions, and purposes
- Use different question starters while keeping simple
- Test different facts mentioned in the content

CRITICAL: Questions must be NATURAL and DIRECT. Never use meta-references.

Format your response as JSON:
{
  "front": "Natural, direct question about the topic",
  "back": "Direct answer from the content",
  "hint": "A helpful hint",
  "guidance": "Simple explanation of the answer"
}"""

        elif question_type == "matching":
            return base_prompt + """Generate a Level 1 matching question for basic recognition.

LEVEL 1 MATCHING REQUIREMENTS:
1. Create 2-3 simple pairs based on content (don't force 4 if content is limited)
2. Match terms with their descriptions/functions as stated in the content
3. Use only information explicitly mentioned in the content
4. Keep terms and descriptions simple and clear
5. Focus on key concepts that are directly stated

LEVEL 1 MATCHING PATTERNS:
- Term → Definition (as stated in content)
- Function/Tool → Purpose (as mentioned in content)
- Concept → Description (directly from content)
- Action → Result (if explicitly stated)

EXAMPLES of good Level 1 matching:
For content "The print() function in Python displays data on the screen":
- print() function → Displays data on the screen
- Python → Programming language mentioned
- screen → Where data is displayed

For content "Variables store data values in programming":
- Variables → Store data values
- Programming → Field where variables are used
- Data values → What variables store

AVOID THESE (Too advanced for Level 1):
- Complex relationships not stated in content
- Inferred connections
- Technical details not mentioned
- Comparisons or advanced concepts

Format your response as JSON:
{
  "question": "Match the following terms with their descriptions",
  "pairs": [
    {"term": "Term from content", "description": "Description from content"},
    {"term": "Another term", "description": "Its description from content"}
  ],
  "hint": "A helpful hint about what to look for in the content",
  "guidance": "Simple explanation of the matches based on the content"
}"""

        else:
            # Unknown question type
            raise ValueError(f"Unsupported question type: {question_type}")

    def _get_diversity_instruction(self, random_seed: int) -> str:
        """Generate diversity instructions focused on Level 1 basic recognition."""
        import random
        random.seed(random_seed)

        # Level 1 focus areas for basic recognition
        recognition_focuses = [
            "Focus on TERM RECOGNITION - test identification of key terms mentioned in content",
            "Focus on FACT RECALL - test memory of specific facts stated in content",
            "Focus on DEFINITION RECOGNITION - test recognition of what terms mean as stated",
            "Focus on SIMPLE IDENTIFICATION - test ability to identify what is mentioned",
            "Focus on BASIC MATCHING - test connection between terms and their stated purposes",
            "Focus on CONTENT FAMILIARITY - test recognition of what was explicitly stated",
            "Focus on KEY WORD IDENTIFICATION - test recognition of important terms",
            "Focus on SIMPLE RECALL - test memory of basic facts from content"
        ]

        # Level 1 question approaches for recognition
        recognition_approaches = [
            "Create questions that test RECOGNITION of explicitly stated information",
            "Generate questions that test RECALL of key terms and basic facts",
            "Design questions that test IDENTIFICATION of concepts mentioned in content",
            "Build questions that test MEMORY of simple, directly stated information",
            "Craft questions that test FAMILIARITY with terms and concepts from content",
            "Develop questions that test BASIC UNDERSTANDING of what is explicitly stated"
        ]

        # Simple question starters appropriate for Level 1
        simple_starters = [
            "Use recognition starters: 'What is...', 'Which...', 'What does...', 'According to the content...'",
            "Use identification starters: 'Which term...', 'What function...', 'Which concept...', 'What type...'",
            "Use recall starters: 'The content mentions...', 'What is stated about...', 'Which is mentioned...'",
            "Use simple starters: 'What...', 'Which...', 'Where...', 'Who...'"
        ]

        selected_focus = random.choice(recognition_focuses)
        selected_approach = random.choice(recognition_approaches)
        selected_starter = random.choice(simple_starters)

        return f"""LEVEL 1 DIVERSITY INSTRUCTION #{random_seed}:
{selected_focus}
{selected_approach}
{selected_starter}

LEVEL 1 OBJECTIVE: Create questions that test basic recognition and recall of information explicitly stated in the content. Questions should be simple and easy to answer for someone who read the content."""

    def _get_question_type_variation(self, question_type: str, random_seed: int) -> str:
        """Generate Level 1 specific variation instructions for each question type."""
        import random
        random.seed(random_seed + 1000)  # Different seed for type-specific variations

        if question_type == "multiple_choice":
            variations = [
                "Create a FUNCTION RECOGNITION question that tests what specific terms do as stated.\n",
                "Create a PURPOSE question that tests what things are used for as mentioned.\n",
                "Create a DEFINITION question that tests recognition of what terms mean as stated.\n",
                "Create a DESCRIPTION question that tests how things are described in the content.\n",
                "Create a CONTEXT question that tests understanding of where/when things apply.\n",
                "Create a CHARACTERISTIC question that tests simple properties mentioned.\n",
                "Create a RELATIONSHIP question that tests simple connections stated in content.\n",
                "Create a RESULT question that tests what happens according to the content.\n"
            ]
        elif question_type == "true_false":
            variations = [
                "Create a FACTUAL statement testing a simple fact directly from the content.\n",
                "Create a DEFINITION statement testing whether a term definition is correct.\n",
                "Create a PURPOSE statement testing what something is used for as stated.\n",
                "Create a SIMPLE PROPERTY statement testing basic characteristics mentioned.\n",
                "Create a LOCATION statement testing where something happens as stated.\n",
                "Create a FUNCTION statement testing what something does as mentioned.\n",
                "Create a CATEGORY statement testing what type something is as stated.\n",
                "Create a BASIC RELATIONSHIP statement testing simple connections mentioned.\n"
            ]
        elif question_type == "flashcard":
            variations = [
                "Create a DEFINITION flashcard: Front asks 'What is [term]?' Back gives definition from content.\n",
                "Create a FUNCTION flashcard: Front asks 'What does [term] do?' Back explains function from content.\n",
                "Create a PURPOSE flashcard: Front asks 'What is [term] used for?' Back gives purpose from content.\n",
                "Create a IDENTIFICATION flashcard: Front asks 'Which [category] is mentioned?' Back gives specific term.\n",
                "Create a LOCATION flashcard: Front asks 'Where does [action] happen?' Back gives location from content.\n",
                "Create a SIMPLE FACT flashcard: Front asks about basic fact, Back gives answer from content.\n",
                "Create a CATEGORY flashcard: Front asks 'What type of [thing] is mentioned?' Back gives category.\n",
                "Create a BASIC PROPERTY flashcard: Front asks about characteristic, Back gives property from content.\n"
            ]
        else:
            variations = ["Create a simple recognition question based on the content.\n"]

        return random.choice(variations)

    def _get_language_instruction(self, language: str) -> str:
        """Get language-specific instructions for question generation."""
        if language == "vietnamese":
            return """
VIETNAMESE LANGUAGE REQUIREMENTS:
- Generate ALL questions, options, and answers in Vietnamese
- Use proper Vietnamese grammar and sentence structure
- Preserve Vietnamese diacritics and tone marks accurately (àáạảã, êềếệể, etc.)
- Use Vietnamese educational terminology and question patterns
- For technical terms: use Vietnamese explanation with English term in parentheses if needed
- Example: "Học Máy (Machine Learning)" not "Machine Learning"
- Maintain cultural context appropriate for Vietnamese learners
- Use respectful and encouraging tone suitable for Vietnamese educational culture

VIETNAMESE QUESTION PATTERNS:
- Recognition: "Khái niệm {} là gì?", "{} có nghĩa là gì?", "Định nghĩa của {} là gì?"
- Identification: "Đâu là đặc điểm của {}?", "Tính chất nào thuộc về {}?"
- True/False: "Câu nào sau đây đúng về {}?", "{} có đúng không?"
- Fill-in-blank: "Hoàn thành câu: {} là ___", "Điền vào chỗ trống: ___ là {}"
"""
        elif language == "mixed":
            return """
MIXED LANGUAGE CONTENT HANDLING:
- Detect the primary language of the content
- Generate questions in the primary language
- For Vietnamese content with English technical terms: use Vietnamese questions with English terms in parentheses
- Maintain consistency throughout the question and answers
- Preserve technical terminology accuracy
"""
        else:
            return """
ENGLISH LANGUAGE REQUIREMENTS:
- Generate all content in clear, educational English
- Use proper grammar and academic terminology
- Maintain professional tone appropriate for learning
- Use standard educational question patterns
"""

    def _analyze_content_for_knowledge(self, content: str) -> str:
        """Analyze content to extract key elements for Level 1 basic recognition questions."""
        import re

        analysis_parts = []

        # Extract key terms and concepts for recognition
        key_terms = self._extract_key_terms(content)
        if key_terms:
            analysis_parts.append(f"KEY TERMS TO RECOGNIZE: {', '.join(key_terms)}")

        # Identify simple functions or purposes mentioned
        purposes = self._extract_purposes(content)
        if purposes:
            analysis_parts.append(f"FUNCTIONS/PURPOSES MENTIONED: {', '.join(purposes)}")

        # Find basic facts or statements
        basic_facts = self._extract_basic_facts(content)
        if basic_facts:
            analysis_parts.append(f"BASIC FACTS STATED: {', '.join(basic_facts)}")

        # Identify simple characteristics mentioned
        characteristics = self._extract_characteristics(content)
        if characteristics:
            analysis_parts.append(f"CHARACTERISTICS MENTIONED: {', '.join(characteristics)}")

        if not analysis_parts:
            analysis_parts.append("CONTENT FOCUS: Identify main terms and basic facts for recognition")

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

    def _extract_basic_facts(self, content: str) -> List[str]:
        """Extract basic facts and statements for Level 1 recognition."""
        import re

        # Split content into sentences and extract simple factual statements
        sentences = re.split(r'[.!?]+', content)
        basic_facts = []

        for sentence in sentences:
            sentence = sentence.strip()
            if len(sentence) > 10 and len(sentence) < 100:  # Reasonable length for basic facts
                # Look for simple factual patterns
                if any(pattern in sentence.lower() for pattern in ['is', 'are', 'does', 'can', 'will', 'has', 'have']):
                    basic_facts.append(sentence)

        return basic_facts[:3]  # Return top 3 basic facts



    def _parse_response(self, atom_id: str, question_type: str, response_text: str, content: str) -> GeneratedQuestion:
        """Parse the OpenAI response into a GeneratedQuestion object."""
        try:
            logger.info(f"🔍 Parsing OpenAI response for {question_type} question")
            logger.info(f"📝 Raw response: {response_text[:500]}...")

            # Try to parse as JSON
            data = json.loads(response_text)
            logger.info(f"✅ Successfully parsed JSON response: {json.dumps(data, ensure_ascii=False)[:300]}...")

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
                # Generate a proper correct answer showing all the correct pairs
                pairs = data.get("pairs", [])
                if pairs:
                    correct_pairs = []
                    for pair in pairs:
                        term = pair.get("term", "")
                        description = pair.get("description", "")
                        if term and description:
                            correct_pairs.append(f"{term} → {description}")

                    correct_answer = "; ".join(correct_pairs) if correct_pairs else "See pairs"
                else:
                    correct_answer = "See pairs"

                return GeneratedQuestion(
                    atom_id=atom_id,
                    question_type=question_type,
                    question_text=data.get("question", "Match the following"),
                    correct_answer=correct_answer,
                    pairs=pairs,
                    hint=data.get("hint", ""),
                    guidance=data.get("guidance", "")
                )

            else:
                # For multiple choice and other question types, validate that correct answer is in options
                correct_answer = data.get("correct_answer", "")
                options = data.get("options", [])

                logger.info(f"🎯 Processing {question_type} question - correct_answer: '{correct_answer}', options: {options}")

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
                else:
                    logger.warning(f"⚠️  Multiple choice question has empty or missing options: correct_answer='{correct_answer}', options={options}")

                # Create the question object
                question_obj = GeneratedQuestion(
                    atom_id=atom_id,
                    question_type=question_type,
                    question_text=data.get("question", ""),
                    correct_answer=correct_answer,
                    options=options,
                    hint=data.get("hint", ""),
                    guidance=data.get("guidance", "")
                )

                logger.info(f"📋 Created question object with {len(options) if options else 0} options")
                return question_obj

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse JSON response from OpenAI: {response_text}")
            raise ValueError(f"OpenAI returned invalid JSON response: {str(e)}")









class OpenAIQuestionGenerationService:
    """
    OpenAI-powered question generation service with multi-threading support.

    This class provides a high-performance interface for generating questions
    using OpenAI's API with true parallel processing capabilities.
    """

    def __init__(self):
        """Initialize the OpenAI question generation service."""
        try:
            # Initialize OpenAI question generator
            self.question_generator = OpenAIQuestionGenerator()
            logger.info("OpenAI question generation service initialized successfully with multi-threading support")

        except Exception as e:
            logger.error(f"Failed to initialize OpenAI question generation service: {str(e)}")
            raise

    async def generate_multiple_questions_async(self, requests: List[Dict]) -> List[GeneratedQuestion]:
        """
        Generate multiple questions simultaneously using true multi-threading.

        Args:
            requests: List of question generation requests, each containing:
                - atom_id: Unique identifier for the atom
                - content: The content text to generate questions from
                - question_type: Type of question to generate
                - last_question_type: Previous question type (optional)

        Returns:
            List of GeneratedQuestion objects
        """
        try:
            logger.info(f"🚀 MULTI-THREADING: Starting parallel generation of {len(requests)} questions")

            # Use the generator's multi-threading capability
            results = await self.question_generator.generate_multiple_questions_async(requests)

            logger.info(f"✅ MULTI-THREADING SUCCESS: Generated {len(results)} questions")
            return results

        except Exception as e:
            logger.error(f"Multi-threaded question generation failed: {str(e)}")
            logger.error(f"Full traceback: {traceback.format_exc()}")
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


def handle_batch_request(requests: List[Dict], context) -> Dict:
    """
    Handle batch request for multiple questions with true multi-threading.

    Args:
        requests: List of question generation requests
        context: Lambda context

    Returns:
        HTTP response with all generated questions
    """
    try:
        start_time = time.time()
        logger.info(f"🚀 BATCH PROCESSING: {len(requests)} questions with multi-threading")

        # Initialize service
        service = OpenAIQuestionGenerationService()

        # Process all requests simultaneously using async
        try:
            # Use asyncio.run for Python 3.13 compatibility
            results = asyncio.run(service.generate_multiple_questions_async(requests))
        except RuntimeError as e:
            if "asyncio.run() cannot be called from a running event loop" in str(e):
                # If there's already a running event loop, use thread pool
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor() as executor:
                    def run_async():
                        return asyncio.run(service.generate_multiple_questions_async(requests))
                    future = executor.submit(run_async)
                    results = future.result()
            else:
                raise

        processing_time = time.time() - start_time

        # Convert results to response format
        questions = []
        for result in results:
            questions.append({
                'atomId': result.atom_id,
                'questionType': result.question_type,
                'questionText': result.question_text,
                'correctAnswer': result.correct_answer,
                'options': result.options,
                'explanation': result.explanation,
                'difficulty': result.difficulty,
                'keywords': result.keywords
            })

        # Get performance metrics
        performance_metrics = service.question_generator.performance_metrics

        response_body = {
            'success': True,
            'questions': questions,
            'totalQuestions': len(questions),
            'processingTimeSeconds': processing_time,
            'performance': {
                'multiThreadingEnabled': True,
                'parallelismEfficiency': performance_metrics.get('parallelism_efficiency', 0),
                'requestsPerSecond': performance_metrics.get('requests_per_second', 0),
                'multiThreadingAchieved': performance_metrics.get('multi_threading_achieved', False),
                'successRate': len(questions) / len(requests) * 100 if requests else 0
            },
            'message': f'Generated {len(questions)} questions in {processing_time:.2f}s using multi-threading'
        }

        logger.info(f"✅ BATCH SUCCESS: {len(questions)}/{len(requests)} questions in {processing_time:.2f}s")

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps(response_body)
        }

    except Exception as e:
        logger.error(f"Batch processing failed: {str(e)}")
        logger.error(f"Full traceback: {traceback.format_exc()}")

        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps({
                'success': False,
                'error': f'Batch processing failed: {str(e)}'
            })
        }


def lambda_handler(event, context):
    """AWS Lambda handler function for HTTP API with multi-threading support."""
    try:
        logger.info(f"🚀 Level1 Question Generation - Processing request")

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

        # Check if this is a batch request (multiple questions)
        if 'requests' in body and isinstance(body['requests'], list):
            return handle_batch_request(body['requests'], context)

        # Single question request - support multiple parameter name formats
        atom_id = body.get('atom_id') or body.get('atomId') or body.get('AtomId')
        content = body.get('content') or body.get('Content') or body.get('atomContent')
        level = body.get('level', body.get('Level', 1))
        last_question_type = body.get('last_question_type') or body.get('lastQuestionType') or body.get('LastQuestionType')
        preferred_question_types = body.get('preferred_question_types') or body.get('preferredQuestionTypes') or body.get('PreferredQuestionTypes') or ['multiple_choice']

        # Also check for question_type parameter (single type)
        question_type = body.get('question_type') or body.get('questionType') or body.get('QuestionType')
        if question_type and not preferred_question_types:
            preferred_question_types = [question_type]

        # Log received parameters for debugging
        logger.info(f"📥 Received request body keys: {list(body.keys())}")
        logger.info(f"📝 Extracted parameters - atom_id: {atom_id}, content length: {len(content) if content else 0}, level: {level}")
        logger.info(f"🎯 Question preferences: {preferred_question_types}")

        logger.info(f"Generating Level 1 question for atom {atom_id}")
        logger.info(f"Preferred question types: {preferred_question_types}")

        # Validate required parameters
        if not atom_id or not content:
            error_details = {
                'atom_id_provided': bool(atom_id),
                'content_provided': bool(content),
                'received_keys': list(body.keys()),
                'atom_id_value': atom_id,
                'content_length': len(content) if content else 0
            }
            logger.error(f"❌ Missing required parameters: {error_details}")

            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
                },
                'body': json.dumps({
                    'success': False,
                    'error': 'Missing required parameters: atom_id and content',
                    'details': error_details,
                    'expected_parameters': ['atom_id', 'content'],
                    'supported_parameter_names': {
                        'atom_id': ['atom_id', 'atomId', 'AtomId'],
                        'content': ['content', 'Content', 'atomContent']
                    }
                })
            }

        # Generate question using OpenAI-powered system
        logger.info("🤖 Initializing OpenAI question generation service...")
        generator = OpenAIQuestionGenerationService()

        if level == 1:
            logger.info(f"🎯 Generating Level 1 question with parameters: atom_id={atom_id}, content_length={len(content)}, preferred_types={preferred_question_types}")
            question = generator.generate_level1_question(atom_id, content, last_question_type, preferred_question_types)
            logger.info(f"✅ Generated {question.question_type} question successfully")
            logger.info(f"📝 Question details: text_length={len(question.question_text)}, options_count={len(question.options) if hasattr(question, 'options') and question.options else 0}")

            # Log the actual question for debugging
            question_dict = question.to_dict()
            logger.info(f"🔍 Generated question structure: {json.dumps(question_dict, ensure_ascii=False)[:500]}...")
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
                    'success': False,
                    'error': f'Level {level} questions not supported by this function'
                })
            }

        # Return successful response
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps({
                'success': True,
                'question': question.to_dict(),
                'metadata': {
                    'atom_id': atom_id,
                    'question_type': question.question_type,
                    'generation_method': 'openai_gpt35_turbo',
                    'processing_time_ms': 0  # Will be calculated by the service
                }
            })
        }

    except Exception as e:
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
                'success': False,
                'error': f'Internal server error: {str(e)}'
            })
        }