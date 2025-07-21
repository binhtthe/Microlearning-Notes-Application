# Updated: 2025-07-20 - Fixed Python 3.13 compatibility
import json
import logging
import random
import re
import unicodedata
from dataclasses import dataclass, asdict
from typing import List, Optional

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Vietnamese language support functions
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
    """Generator for Level 2 essay questions from note paragraphs with Vietnamese support"""

    def __init__(self):
        # English question templates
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

        # Vietnamese question templates
        self.vietnamese_question_templates = [
            "Hãy giải thích bằng lời của bạn các khái niệm chính được thảo luận trong nội dung này.",
            "Mô tả cách bạn hiểu về những ý tưởng chính được trình bày trong tài liệu này.",
            "Tóm tắt những điểm quan trọng và giải thích ý nghĩa của chúng.",
            "Những điểm chính rút ra từ nội dung này là gì? Hãy giải thích chi tiết.",
            "Bạn sẽ giải thích những khái niệm này như thế nào cho người chưa đọc tài liệu này?",
            "Phân tích các chủ đề chính và giải thích mối quan hệ giữa chúng.",
            "Thảo luận về những ý tưởng chính và trình bày hiểu biết của bạn về cách chúng kết nối.",
            "Trình bày chi tiết về các khái niệm trung tâm và ý nghĩa của chúng."
        ]

        # English guidance templates
        self.guidance_templates = [
            "Write a comprehensive explanation that demonstrates your understanding of the key concepts.",
            "Focus on the main ideas and explain them clearly in your own words.",
            "Provide a detailed response that shows you grasp the essential points.",
            "Demonstrate your comprehension by explaining the concepts thoroughly.",
            "Show your understanding by discussing the important elements in detail."
        ]

        # Vietnamese guidance templates
        self.vietnamese_guidance_templates = [
            "Viết một lời giải thích toàn diện thể hiện sự hiểu biết của bạn về các khái niệm chính.",
            "Tập trung vào những ý tưởng chính và giải thích chúng một cách rõ ràng bằng lời của bạn.",
            "Đưa ra phản hồi chi tiết cho thấy bạn nắm bắt được những điểm cần thiết.",
            "Thể hiện sự hiểu biết của bạn bằng cách giải thích các khái niệm một cách kỹ lưỡng.",
            "Cho thấy sự hiểu biết của bạn bằng cách thảo luận chi tiết về các yếu tố quan trọng."
        ]

    def extract_key_concepts(self, content: str) -> List[str]:
        """Extract key concepts from the note paragraph with Vietnamese support"""
        concepts = []
        language = detect_language(content)

        # Extract terms in quotes or emphasis
        quoted_terms = re.findall(r'["\']([^"\']+)["\']', content)
        concepts.extend(quoted_terms)

        # Extract terms in backticks (technical terms)
        backtick_terms = re.findall(r'`([^`]+)`', content)
        concepts.extend(backtick_terms)

        # Extract terms in parentheses (often technical terms in Vietnamese content)
        parentheses_terms = re.findall(r'\(([^)]+)\)', content)
        concepts.extend([term for term in parentheses_terms if len(term) > 3])

        # Extract capitalized terms (proper nouns, concepts) - works for both languages
        capitalized_terms = re.findall(r'\b[A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+)*\b', content)
        concepts.extend([term for term in capitalized_terms if len(term) > 3])

        # Language-specific definition patterns
        if language == "vietnamese":
            definition_patterns = [
                r'([a-zA-ZÀ-ỹ\s]+)\s+(?:là|được định nghĩa là|có nghĩa là|được hiểu là)\s+',
                r'([a-zA-ZÀ-ỹ\s]+)\s*:\s*',
                r'([a-zA-ZÀ-ỹ\s]+)\s*-\s*',
                r'Khái niệm\s+([a-zA-ZÀ-ỹ\s]+)',
                r'Thuật ngữ\s+([a-zA-ZÀ-ỹ\s]+)'
            ]
        else:
            definition_patterns = [
                r'(\w+(?:\s+\w+)*)\s+(?:is|are|refers to|means|involves)\s+',
                r'(\w+(?:\s+\w+)*)\s*:\s*',
                r'(\w+(?:\s+\w+)*)\s*-\s*'
            ]

        for pattern in definition_patterns:
            matches = re.findall(pattern, content, re.IGNORECASE)
            concepts.extend(matches)

        # Extract significant words with language-specific stop words
        if language == "vietnamese":
            words = re.findall(r'\b[a-zA-ZÀ-ỹ]{3,}\b', content.lower())
            vietnamese_stop_words = {'này', 'đó', 'một', 'các', 'những', 'khi', 'nếu', 'để', 'về', 'theo', 'như', 'sẽ', 'đã', 'đang', 'bị', 'phải', 'cần', 'nên', 'có thể', 'không', 'chỉ', 'cũng', 'rất', 'nhiều', 'ít', 'lớn', 'nhỏ', 'tốt', 'xấu', 'mới', 'cũ', 'cao', 'thấp', 'trong', 'ngoài', 'trên', 'dưới', 'với', 'của', 'cho', 'từ', 'được', 'có'}
            significant_words = [word for word in set(words) if word not in vietnamese_stop_words and len(word) > 3]
        else:
            words = re.findall(r'\b\w{4,}\b', content.lower())
            english_stop_words = {'this', 'that', 'with', 'have', 'will', 'from', 'they', 'been', 'have', 'their', 'said', 'each', 'which', 'them', 'than', 'many', 'some', 'what', 'would', 'make', 'like', 'into', 'time', 'very', 'when', 'come', 'here', 'just', 'know', 'take', 'people', 'year', 'good', 'work', 'could', 'life', 'other', 'after', 'first', 'well', 'also', 'want', 'because', 'these', 'give', 'most'}
            significant_words = [word for word in set(words) if word not in english_stop_words and len(word) > 4]

        concepts.extend(significant_words[:5])  # Add top 5 significant words

        # Clean and deduplicate
        cleaned_concepts = []
        for concept in concepts:
            cleaned = concept.strip()
            if cleaned and len(cleaned) > 2 and cleaned.lower() not in [c.lower() for c in cleaned_concepts]:
                cleaned_concepts.append(cleaned)

        return cleaned_concepts[:8]  # Limit to 8 key concepts

    def generate_example_answer(self, content: str, key_concepts: List[str], language: str = "english") -> str:
        """Generate an example answer based on the content with language support"""
        # Extract first few sentences as basis
        sentences = re.split(r'[.!?]+', content)
        main_sentences = [s.strip() for s in sentences[:3] if s.strip() and len(s.strip()) > 20]

        if main_sentences:
            example = " ".join(main_sentences)
            if len(example) > 200:
                example = example[:200] + "..."

            if language == "vietnamese":
                return f"Câu trả lời tốt nên bao gồm các điểm chính như: {example}"
            else:
                return f"A good answer should cover the main points such as: {example}"

        # Fallback using key concepts
        if key_concepts:
            if language == "vietnamese":
                return f"Câu trả lời toàn diện nên thảo luận về các khái niệm như: {', '.join(key_concepts[:4])} và giải thích ý nghĩa cũng như mối quan hệ của chúng."
            else:
                return f"A comprehensive answer should discuss concepts like: {', '.join(key_concepts[:4])} and explain their significance and relationships."

        if language == "vietnamese":
            return "Câu trả lời tốt nên thể hiện sự hiểu biết về các khái niệm chính và giải thích chúng một cách rõ ràng bằng lời của bạn."
        else:
            return "A good answer should demonstrate understanding of the main concepts and explain them clearly in your own words."

    def create_hint(self, key_concepts: List[str], language: str = "english") -> str:
        """Create hint based on key concepts with language support"""
        if not key_concepts:
            if language == "vietnamese":
                return "Hãy tập trung vào các khái niệm chính trong nội dung."
            else:
                return "Focus on the main concepts in the content."

        if language == "vietnamese":
            return f"Hãy xem xét thảo luận về: {', '.join(key_concepts[:3])}"
        else:
            return f"Consider discussing: {', '.join(key_concepts[:3])}"

    def generate_level2_question(self, atom_id: str, note_paragraph: str, last_question_style: Optional[str] = None) -> Level2Question:
        """Generate a Level 2 essay question from note paragraph with Vietnamese support"""

        # Normalize content and detect language
        note_paragraph = normalize_vietnamese_text(note_paragraph)
        language = detect_language(note_paragraph)

        logger.info(f"Generating Level 2 question for language: {language}")

        # Extract key concepts
        key_concepts = self.extract_key_concepts(note_paragraph)

        # Select appropriate templates based on language
        if language == "vietnamese":
            available_templates = self.vietnamese_question_templates.copy()
            guidance_templates = self.vietnamese_guidance_templates.copy()
        else:
            available_templates = self.question_templates.copy()
            guidance_templates = self.guidance_templates.copy()

        # Select question template (avoid repetition if possible)
        if last_question_style:
            # Try to avoid similar question styles
            available_templates = [t for t in available_templates if last_question_style.lower() not in t.lower()]
            if not available_templates:
                available_templates = (self.vietnamese_question_templates if language == "vietnamese"
                                     else self.question_templates).copy()

        question_text = random.choice(available_templates)
        guidance = random.choice(guidance_templates)

        # Generate example answer with language support
        example_answer = self.generate_example_answer(note_paragraph, key_concepts, language)

        # Create hint based on key concepts with language support
        hint = self.create_hint(key_concepts, language)
        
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
