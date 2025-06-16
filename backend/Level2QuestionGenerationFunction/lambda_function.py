import json
import logging
import random
import re
from dataclasses import dataclass, asdict
from typing import List, Optional

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)
# test
# test

@dataclass
class Level2Question:
    """Data class for Level 2 essay questions"""
    atom_id: str
    level: int
    question_type: str
    question_text: str
    hint: str
    guidance: str
    explanation: str
    note_paragraph: str
    example_answer: str
    max_characters: int
    min_words: int
    key_concepts: List[str]

class Level2QuestionGenerator:
    """Generator for Level 2 essay questions from note paragraphs"""
    
    def __init__(self):
        self.question_templates = [
            "Explain in your own words the main concepts discussed in this content.",
            "Describe how you understand the key ideas presented in this material.",
            "Summarize the important points and explain their significance.",
            "What are the main takeaways from this content? Explain in detail.",
            "How would you explain these concepts to someone who hasn't read this material?",
            "Analyze the key themes and explain their relationships.",
            "Discuss the main ideas and provide your understanding of how they connect.",
            "Elaborate on the central concepts and their implications."
        ]
        
        self.guidance_templates = [
            "Write a comprehensive explanation that demonstrates your understanding of the key concepts.",
            "Focus on the main ideas and explain them clearly in your own words.",
            "Provide a detailed response that shows you grasp the essential points.",
            "Demonstrate your comprehension by explaining the concepts thoroughly.",
            "Show your understanding by discussing the important elements in detail."
        ]

    def extract_key_concepts(self, content: str) -> List[str]:
        """Extract key concepts from the note paragraph"""
        concepts = []
        
        # Extract terms in quotes or emphasis
        quoted_terms = re.findall(r'["\']([^"\']+)["\']', content)
        concepts.extend(quoted_terms)
        
        # Extract terms in backticks (technical terms)
        backtick_terms = re.findall(r'`([^`]+)`', content)
        concepts.extend(backtick_terms)
        
        # Extract capitalized terms (proper nouns, concepts)
        capitalized_terms = re.findall(r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b', content)
        concepts.extend([term for term in capitalized_terms if len(term) > 3])
        
        # Extract definition patterns
        definition_patterns = [
            r'(\w+(?:\s+\w+)*)\s+(?:is|are|refers to|means|involves)\s+',
            r'(\w+(?:\s+\w+)*)\s*:\s*',
            r'(\w+(?:\s+\w+)*)\s*-\s*'
        ]
        
        for pattern in definition_patterns:
            matches = re.findall(pattern, content, re.IGNORECASE)
            concepts.extend(matches)
        
        # Extract significant words (fallback)
        words = re.findall(r'\b\w{4,}\b', content.lower())
        common_words = {'this', 'that', 'with', 'have', 'will', 'from', 'they', 'been', 'have', 'their', 'said', 'each', 'which', 'them', 'than', 'many', 'some', 'what', 'would', 'make', 'like', 'into', 'time', 'very', 'when', 'come', 'here', 'just', 'know', 'take', 'people', 'year', 'good', 'work', 'could', 'life', 'other', 'after', 'first', 'well', 'also', 'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most', 'us'}
        
        significant_words = [word for word in set(words) if word not in common_words and len(word) > 4]
        concepts.extend(significant_words[:5])  # Add top 5 significant words
        
        # Clean and deduplicate
        cleaned_concepts = []
        for concept in concepts:
            cleaned = concept.strip()
            if cleaned and len(cleaned) > 2 and cleaned.lower() not in [c.lower() for c in cleaned_concepts]:
                cleaned_concepts.append(cleaned)
        
        return cleaned_concepts[:8]  # Limit to 8 key concepts

    def generate_example_answer(self, content: str, key_concepts: List[str]) -> str:
        """Generate an example answer based on the content"""
        # Extract first few sentences as basis
        sentences = re.split(r'[.!?]+', content)
        main_sentences = [s.strip() for s in sentences[:3] if s.strip() and len(s.strip()) > 20]
        
        if main_sentences:
            example = " ".join(main_sentences)
            if len(example) > 200:
                example = example[:200] + "..."
            return f"A good answer should cover the main points such as: {example}"
        
        # Fallback using key concepts
        if key_concepts:
            return f"A comprehensive answer should discuss concepts like: {', '.join(key_concepts[:4])} and explain their significance and relationships."
        
        return "A good answer should demonstrate understanding of the main concepts and explain them clearly in your own words."

    def generate_level2_question(self, atom_id: str, note_paragraph: str, last_question_style: Optional[str] = None) -> Level2Question:
        """Generate a Level 2 essay question from note paragraph"""
        
        # Extract key concepts
        key_concepts = self.extract_key_concepts(note_paragraph)
        
        # Select question template (avoid repetition if possible)
        available_templates = self.question_templates.copy()
        if last_question_style:
            # Try to avoid similar question styles
            available_templates = [t for t in available_templates if last_question_style.lower() not in t.lower()]
            if not available_templates:
                available_templates = self.question_templates.copy()
        
        question_text = random.choice(available_templates)
        guidance = random.choice(self.guidance_templates)
        
        # Generate example answer
        example_answer = self.generate_example_answer(note_paragraph, key_concepts)
        
        # Create hint based on key concepts
        hint = ""
        if key_concepts:
            hint = f"Consider discussing: {', '.join(key_concepts[:3])}"
        
        # Determine word count requirements based on content length
        content_length = len(note_paragraph.split())
        min_words = max(50, min(100, content_length // 3))
        max_characters = max(500, min(1500, len(note_paragraph) * 2))
        
        return Level2Question(
            atom_id=atom_id,
            level=2,
            question_type="essay",
            question_text=question_text,
            hint=hint,
            guidance=guidance,
            explanation="Level 2 tests your understanding by asking you to explain concepts in your own words.",
            note_paragraph=note_paragraph,
            example_answer=example_answer,
            max_characters=max_characters,
            min_words=min_words,
            key_concepts=key_concepts
        )

def lambda_handler(event, context):
    """AWS Lambda handler for Level 2 question generation"""
    
    try:
        logger.info(f"Received event: {json.dumps(event)}")
        
        # Parse request body
        if isinstance(event.get('body'), str):
            body = json.loads(event['body'])
        else:
            body = event.get('body', event)
        
        # Extract required parameters
        atom_id = body.get('atom_id')
        note_paragraph = body.get('note_paragraph')
        last_question_style = body.get('last_question_style')
        
        # Validate inputs
        if not atom_id:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
                },
                'body': json.dumps({'error': 'atom_id is required'})
            }
        
        if not note_paragraph:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
                },
                'body': json.dumps({'error': 'note_paragraph is required'})
            }
        
        # Generate question
        generator = Level2QuestionGenerator()
        question = generator.generate_level2_question(atom_id, note_paragraph, last_question_style)
        
        # Convert to dictionary for JSON response
        result = asdict(question)
        
        logger.info(f"Generated Level 2 question: {result}")
        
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
        logger.error(f"Error generating Level 2 question: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps({'error': f'Internal server error: {str(e)}'})
        }
