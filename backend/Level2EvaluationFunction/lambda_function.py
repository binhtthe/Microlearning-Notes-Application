# Updated: 2025-07-20 - Fixed Python 3.13 compatibility + Multi-threading support
import json
import logging
import re
import math
import unicodedata
import asyncio
import aiohttp
import time
import concurrent.futures
from dataclasses import dataclass, asdict
from typing import List, Dict, Tuple
from collections import Counter

# Configure logging
# test

logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Version: 1.1.0 - Enhanced NLP evaluation with Vietnamese language support

# Vietnamese language support functions
def detect_language(text: str) -> str:
    """Enhanced language detection for Vietnamese vs English with improved accuracy"""
    if not text or not text.strip():
        return "english"  # Default to English for empty text

    # Normalize text for analysis
    text_normalized = text.strip().lower()

    # Count Vietnamese-specific characters
    vietnamese_chars = re.findall(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]', text)
    vietnamese_char_ratio = len(vietnamese_chars) / len(text) if text else 0

    # Enhanced Vietnamese words patterns with more comprehensive coverage
    vietnamese_pattern = r'\b(?:là|của|và|với|trong|cho|từ|có|được|này|đó|một|các|những|khi|nếu|để|về|theo|như|sẽ|đã|đang|bị|phải|cần|nên|có thể|không|chỉ|cũng|rất|nhiều|ít|học|máy|tính|dữ|liệu|thuật|toán|mạng|neural|trí|tuệ|nhân|tạo|kiến|thức|hiểu|biết|nghĩ|suy|nghiệm|phân|tích|đánh|giá|khái|niệm|quan|điểm|nhận|xét|kết|luận|giải|thích|mô|tả|làm|thực|hiện|tạo|xây|dựng|phát|triển|cải|thiện|tốt|xấu|đúng|sai|quan|trọng|cần|thiết|hữu|ích|bổ|ích|hiệu|quả|người|thời|năm|ngày|sau|vào|đến|tại|trên|dưới|giữa|bên|cạnh|gần|xa|lớn|nhỏ|cao|thấp)\b'
    vietnamese_words = re.findall(vietnamese_pattern, text_normalized)
    vietnamese_word_ratio = len(vietnamese_words) / len(text_normalized.split()) if text_normalized.split() else 0

    # Check for Vietnamese sentence patterns
    vietnamese_sentence_patterns = ['là một', 'của việc', 'trong việc', 'để có thể', 'có thể', 'cần phải', 'không thể', 'đã được', 'sẽ được', 'được sử dụng']
    pattern_count = sum(1 for pattern in vietnamese_sentence_patterns if pattern in text_normalized)
    pattern_ratio = pattern_count / max(1, len(text_normalized.split()) // 3)  # Normalize by approximate phrase count

    # Enhanced decision logic with multiple criteria
    # Strong Vietnamese indicators
    if vietnamese_char_ratio > 0.04 or vietnamese_word_ratio > 0.2 or pattern_ratio > 0.3:
        return "vietnamese"

    # Medium Vietnamese indicators
    if vietnamese_char_ratio > 0.015 or vietnamese_word_ratio > 0.1 or pattern_ratio > 0.1:
        # Additional verification for edge cases
        if vietnamese_char_ratio > 0.008 or pattern_count > 0:
            return "vietnamese"

    # Weak Vietnamese indicators (mixed content)
    if vietnamese_char_ratio > 0.005 or vietnamese_word_ratio > 0.03:
        return "mixed"

    return "english"

def translate_concept_to_language(concept: str, target_language: str) -> str:
    """Translate concept terms to the target language for consistent feedback"""
    if target_language != "vietnamese":
        return concept

    # Basic concept translation dictionary (English to Vietnamese)
    concept_translations = {
        # Technical terms
        'machine learning': 'học máy',
        'artificial intelligence': 'trí tuệ nhân tạo',
        'neural network': 'mạng neural',
        'deep learning': 'học sâu',
        'algorithm': 'thuật toán',
        'data': 'dữ liệu',
        'database': 'cơ sở dữ liệu',
        'system': 'hệ thống',
        'network': 'mạng',
        'computer': 'máy tính',
        'software': 'phần mềm',
        'hardware': 'phần cứng',
        'programming': 'lập trình',
        'development': 'phát triển',
        'application': 'ứng dụng',
        'technology': 'công nghệ',
        'digital': 'số hóa',
        'internet': 'internet',
        'web': 'web',
        'mobile': 'di động',

        # Academic terms
        'knowledge': 'kiến thức',
        'understanding': 'hiểu biết',
        'concept': 'khái niệm',
        'theory': 'lý thuyết',
        'practice': 'thực hành',
        'method': 'phương pháp',
        'approach': 'cách tiếp cận',
        'strategy': 'chiến lược',
        'solution': 'giải pháp',
        'problem': 'vấn đề',
        'analysis': 'phân tích',
        'evaluation': 'đánh giá',
        'assessment': 'đánh giá',
        'research': 'nghiên cứu',
        'study': 'nghiên cứu',
        'learning': 'học tập',
        'education': 'giáo dục',
        'training': 'đào tạo',
        'skill': 'kỹ năng',
        'ability': 'khả năng',
        'competency': 'năng lực',

        # General terms
        'process': 'quy trình',
        'procedure': 'thủ tục',
        'step': 'bước',
        'stage': 'giai đoạn',
        'phase': 'pha',
        'level': 'cấp độ',
        'type': 'loại',
        'kind': 'loại',
        'category': 'danh mục',
        'group': 'nhóm',
        'class': 'lớp',
        'structure': 'cấu trúc',
        'organization': 'tổ chức',
        'management': 'quản lý',
        'control': 'kiểm soát',
        'quality': 'chất lượng',
        'performance': 'hiệu suất',
        'efficiency': 'hiệu quả',
        'effectiveness': 'hiệu lực',
        'improvement': 'cải thiện',
        'optimization': 'tối ưu hóa',
        'innovation': 'đổi mới',
        'creativity': 'sáng tạo'
    }

    # Try exact match first
    concept_lower = concept.lower().strip()
    if concept_lower in concept_translations:
        return concept_translations[concept_lower]

    # Try partial matches for compound terms
    for english_term, vietnamese_term in concept_translations.items():
        if english_term in concept_lower:
            return concept.lower().replace(english_term, vietnamese_term)

    # If no translation found, return original concept
    return concept

def generate_language_appropriate_concepts(concepts: List[str], language: str) -> List[str]:
    """Generate language-appropriate concept descriptions"""
    if language != "vietnamese":
        return concepts

    # Translate concepts to Vietnamese if they're in English
    translated_concepts = []
    for concept in concepts:
        translated = translate_concept_to_language(concept, language)
        translated_concepts.append(translated)

    return translated_concepts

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
class Level2EvaluationResult:
    """Data class for Level 2 evaluation results"""
    is_correct: bool
    score: int  # 0-100
    semantic_similarity: float  # 0.0-1.0
    concept_coverage: float  # 0.0-1.0
    identified_concepts: List[str]
    missing_concepts: List[str]
    detailed_feedback: str
    evaluation_level: str  # Excellent, Good, NeedsImprovement, Inadequate
    next_action: str
    should_unlock_level3: bool
    review_interval_days: int
class Level2NLPEvaluator:
    """NLP-based evaluator for Level 2 essay responses with Vietnamese language support"""

    def __init__(self):
        # English stop words
        self.english_stop_words = {
            'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
            'by', 'from', 'up', 'about', 'into', 'through', 'during', 'before', 'after',
            'above', 'below', 'between', 'among', 'is', 'are', 'was', 'were', 'be', 'been',
            'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
            'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those',
            'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them'
        }

        # Vietnamese stop words
        self.vietnamese_stop_words = {
            'là', 'của', 'và', 'với', 'trong', 'cho', 'từ', 'có', 'được', 'này', 'đó', 'một', 'các', 'những',
            'khi', 'nếu', 'để', 'về', 'theo', 'như', 'sẽ', 'đã', 'đang', 'bị', 'phải', 'cần', 'nên', 'có thể',
            'không', 'chỉ', 'cũng', 'rất', 'nhiều', 'ít', 'lớn', 'nhỏ', 'tốt', 'xấu', 'mới', 'cũ', 'cao', 'thấp',
            'thì', 'mà', 'hay', 'hoặc', 'nhưng', 'tuy', 'vì', 'do', 'bởi', 'nên', 'nó', 'họ', 'chúng', 'tôi',
            'bạn', 'anh', 'chị', 'em', 'ông', 'bà', 'con', 'người', 'ai', 'gì', 'đâu', 'nào', 'sao', 'bao giờ',
            'làm', 'đi', 'đến', 'về', 'lên', 'xuống', 'vào', 'ra', 'qua', 'sang', 'lại', 'tới', 'đây', 'đấy',
            'ở', 'tại', 'trên', 'dưới', 'giữa', 'bên', 'cạnh', 'gần', 'xa', 'trong', 'ngoài', 'trước', 'sau'
        }

    def preprocess_text(self, text: str, language: str = "english") -> List[str]:
        """Preprocess text for analysis with Vietnamese language support"""
        # Normalize Vietnamese text first
        text = normalize_vietnamese_text(text)

        # Convert to lowercase and remove punctuation (preserve Vietnamese characters)
        if language == "vietnamese":
            text = re.sub(r'[^\w\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]', ' ', text.lower())
            stop_words = self.vietnamese_stop_words
        else:
            text = re.sub(r'[^\w\s]', ' ', text.lower())
            stop_words = self.english_stop_words

        # Split into words and remove stop words
        words = [word for word in text.split() if word and word not in stop_words and len(word) > 2]
        return words

    def calculate_cosine_similarity(self, text1: str, text2: str, language: str = "english") -> float:
        """Calculate cosine similarity between two texts with language support"""
        words1 = self.preprocess_text(text1, language)
        words2 = self.preprocess_text(text2, language)
        
        # Create word frequency vectors
        all_words = set(words1 + words2)
        vector1 = [words1.count(word) for word in all_words]
        vector2 = [words2.count(word) for word in all_words]
        
        # Calculate cosine similarity
        dot_product = sum(a * b for a, b in zip(vector1, vector2))
        magnitude1 = math.sqrt(sum(a * a for a in vector1))
        magnitude2 = math.sqrt(sum(a * a for a in vector2))
        
        if magnitude1 == 0 or magnitude2 == 0:
            return 0.0
        
        return dot_product / (magnitude1 * magnitude2)

    def extract_concepts_from_text(self, text: str) -> List[str]:
        """Extract key concepts from text"""
        concepts = []
        
        # Extract quoted terms
        quoted_terms = re.findall(r'["\']([^"\']+)["\']', text)
        concepts.extend(quoted_terms)
        
        # Extract terms in backticks
        backtick_terms = re.findall(r'`([^`]+)`', text)
        concepts.extend(backtick_terms)
        
        # Extract capitalized terms
        capitalized_terms = re.findall(r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b', text)
        concepts.extend([term for term in capitalized_terms if len(term) > 3])
        
        # Extract significant words (4+ characters, not common words)
        words = self.preprocess_text(text)
        word_freq = Counter(words)
        significant_words = [word for word, freq in word_freq.most_common(10) if len(word) > 3]
        concepts.extend(significant_words)
        
        # Clean and deduplicate
        cleaned_concepts = []
        for concept in concepts:
            cleaned = concept.strip()
            if cleaned and len(cleaned) > 2 and cleaned.lower() not in [c.lower() for c in cleaned_concepts]:
                cleaned_concepts.append(cleaned)
        
        return cleaned_concepts

    def calculate_concept_coverage(self, user_answer: str, reference_concepts: List[str]) -> Tuple[float, List[str], List[str]]:
        """Calculate how well user answer covers the reference concepts"""
        user_concepts = self.extract_concepts_from_text(user_answer)
        user_text_lower = user_answer.lower()
        
        identified_concepts = []
        missing_concepts = []
        
        for concept in reference_concepts:
            concept_lower = concept.lower()
            # Check if concept or similar term appears in user answer
            if (concept_lower in user_text_lower or 
                any(concept_lower in user_concept.lower() or user_concept.lower() in concept_lower 
                    for user_concept in user_concepts)):
                identified_concepts.append(concept)
            else:
                missing_concepts.append(concept)
        
        coverage = len(identified_concepts) / len(reference_concepts) if reference_concepts else 0.0
        return coverage, identified_concepts, missing_concepts

    def generate_detailed_feedback(self, user_answer: str, note_paragraph: str,
                                 semantic_similarity: float, concept_coverage: float,
                                 identified_concepts: List[str], missing_concepts: List[str],
                                 language: str = "english") -> str:
        """Generate detailed AI-like feedback with Vietnamese language support"""

        feedback_parts = []

        # Language-specific overall assessment
        if language == "vietnamese":
            if semantic_similarity >= 0.8 and concept_coverage >= 0.8:
                feedback_parts.append("🌟 Xuất sắc! Câu trả lời của bạn thể hiện sự hiểu biết toàn diện về tài liệu.")
            elif semantic_similarity >= 0.7 and concept_coverage >= 0.7:
                feedback_parts.append("👍 Câu trả lời tốt! Bạn cho thấy sự nắm bắt vững chắc các khái niệm chính.")
            elif semantic_similarity >= 0.5 and concept_coverage >= 0.5:
                feedback_parts.append("📚 Câu trả lời của bạn cho thấy một số hiểu biết, nhưng có thể toàn diện hơn.")
            else:
                feedback_parts.append("🤔 Câu trả lời của bạn cần được phát triển thêm để thể hiện đầy đủ sự hiểu biết.")
        else:
            if semantic_similarity >= 0.8 and concept_coverage >= 0.8:
                feedback_parts.append("🌟 Excellent work! Your response demonstrates a comprehensive understanding of the material.")
            elif semantic_similarity >= 0.7 and concept_coverage >= 0.7:
                feedback_parts.append("👍 Good response! You show a solid grasp of the key concepts.")
            elif semantic_similarity >= 0.5 and concept_coverage >= 0.5:
                feedback_parts.append("📚 Your response shows some understanding, but could be more comprehensive.")
            else:
                feedback_parts.append("🤔 Your response needs more development to fully demonstrate understanding.")

        # Language-specific concept coverage feedback
        if identified_concepts:
            if language == "vietnamese":
                feedback_parts.append(f"✅ Bạn đã giải quyết thành công: {', '.join(identified_concepts[:3])}.")
            else:
                feedback_parts.append(f"✅ You successfully addressed: {', '.join(identified_concepts[:3])}.")

        # Language-specific missing concepts feedback
        if missing_concepts:
            if language == "vietnamese":
                feedback_parts.append(f"💡 Hãy xem xét mở rộng về: {', '.join(missing_concepts[:3])}.")
            else:
                feedback_parts.append(f"💡 Consider elaborating on: {', '.join(missing_concepts[:3])}.")

        # Language-specific specific suggestions
        word_count = len(user_answer.split())
        if word_count < 30:
            if language == "vietnamese":
                feedback_parts.append("📝 Hãy cố gắng cung cấp lời giải thích chi tiết hơn để thể hiện đầy đủ sự hiểu biết của bạn.")
            else:
                feedback_parts.append("📝 Try to provide more detailed explanations to fully demonstrate your understanding.")

        if semantic_similarity < 0.6:
            if language == "vietnamese":
                feedback_parts.append("🎯 Tập trung vào các chủ đề chính từ tài liệu nguồn và giải thích chúng bằng lời của bạn.")
            else:
                feedback_parts.append("🎯 Focus on the main themes from the source material and explain them in your own words.")

        # Language-specific encouragement and next steps
        if semantic_similarity >= 0.8:
            if language == "vietnamese":
                feedback_parts.append("🚀 Bạn đã sẵn sàng để tiến tới các ứng dụng nâng cao hơn!")
            else:
                feedback_parts.append("🚀 You're ready to progress to more advanced applications!")
        elif semantic_similarity >= 0.6:
            if language == "vietnamese":
                feedback_parts.append("📈 Bạn đang đi đúng hướng! Thêm một chút chi tiết sẽ làm cho câu trả lời của bạn mạnh mẽ hơn.")
            else:
                feedback_parts.append("📈 You're on the right track! A bit more detail would strengthen your response.")
        else:
            if language == "vietnamese":
                feedback_parts.append("💪 Ôn tập lại tài liệu và cố gắng giải thích các ý tưởng chính một cách kỹ lưỡng hơn.")
            else:
                feedback_parts.append("💪 Review the material and try to explain the key ideas more thoroughly.")

        return " ".join(feedback_parts)

    def determine_evaluation_level(self, semantic_similarity: float, concept_coverage: float) -> str:
        """Determine evaluation level based on metrics"""
        combined_score = (semantic_similarity + concept_coverage) / 2

        if combined_score >= 0.90:
            return "Excellent"
        elif combined_score >= 0.75:
            return "Good"
        elif combined_score >= 0.50:
            return "NeedsImprovement"
        else:
            return "Inadequate"

    def calculate_review_interval(self, evaluation_level: str) -> int:
        """Calculate review interval based on evaluation level"""
        intervals = {
            "Excellent": 7,      # 1 week
            "Good": 3,           # 3 days
            "NeedsImprovement": 1, # 1 day
            "Inadequate": 0      # 12 hours (0.5 days)
        }
        return intervals.get(evaluation_level, 1)

    def evaluate_level2_response(self, user_answer: str, note_paragraph: str,
                               key_concepts: List[str]) -> Level2EvaluationResult:
        """Evaluate Level 2 essay response using NLP techniques with Vietnamese language support"""

        # Normalize text and detect language
        user_answer = normalize_vietnamese_text(user_answer)
        note_paragraph = normalize_vietnamese_text(note_paragraph)

        # Detect language (use user's answer language for feedback)
        language = detect_language(user_answer)
        logger.info(f"Detected language for Level 2 evaluation: {language}")

        # Calculate semantic similarity with language awareness
        semantic_similarity = self.calculate_cosine_similarity(user_answer, note_paragraph, language)

        # Calculate concept coverage with language awareness
        concept_coverage, identified_concepts, missing_concepts = self.calculate_concept_coverage(
            user_answer, key_concepts)

        # Apply language-aware concept translation for consistent feedback
        identified_concepts_localized = generate_language_appropriate_concepts(identified_concepts, language)
        missing_concepts_localized = generate_language_appropriate_concepts(missing_concepts, language)

        # Determine evaluation level
        evaluation_level = self.determine_evaluation_level(semantic_similarity, concept_coverage)

        # Calculate score (0-100)
        score = int((semantic_similarity * 0.6 + concept_coverage * 0.4) * 100)

        # Generate detailed feedback with language support
        detailed_feedback = self.generate_detailed_feedback(
            user_answer, note_paragraph, semantic_similarity, concept_coverage,
            identified_concepts_localized, missing_concepts_localized, language)

        # Determine next action and Level 3 unlock
        is_correct = evaluation_level in ["Excellent", "Good"]
        should_unlock_level3 = evaluation_level in ["Excellent", "Good"] and score >= 75
        next_action = ""  # NextAction now determined by session service based on atom progression

        # Calculate review interval
        review_interval_days = self.calculate_review_interval(evaluation_level)

        logger.info(f"Level 2 evaluation completed - Language: {language}, Score: {score}, Level: {evaluation_level}")

        return Level2EvaluationResult(
            is_correct=is_correct,
            score=score,
            semantic_similarity=semantic_similarity,
            concept_coverage=concept_coverage,
            identified_concepts=identified_concepts_localized,
            missing_concepts=missing_concepts_localized,
            detailed_feedback=detailed_feedback,
            evaluation_level=evaluation_level,
            next_action=next_action,
            should_unlock_level3=should_unlock_level3,
            review_interval_days=review_interval_days
        )

def lambda_handler(event, context):
    """AWS Lambda handler for Level 2 NLP evaluation"""
    
    try:
        logger.info(f"Received event: {json.dumps(event)}")
        
        # Parse request body
        if isinstance(event.get('body'), str):
            body = json.loads(event['body'])
        else:
            body = event.get('body', event)
        
        # Extract required parameters
        user_answer = body.get('user_answer')
        note_paragraph = body.get('note_paragraph')
        key_concepts = body.get('key_concepts', [])
        
        # Validate inputs
        if not user_answer:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
                },
                'body': json.dumps({'error': 'user_answer is required'})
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
        
        # Evaluate response
        evaluator = Level2NLPEvaluator()
        result = evaluator.evaluate_level2_response(user_answer, note_paragraph, key_concepts)
        
        # Convert to dictionary for JSON response
        result_dict = asdict(result)
        
        logger.info(f"Evaluation result: {result_dict}")
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps(result_dict)
        }
        
    except Exception as e:
        logger.error(f"Error evaluating Level 2 response: {str(e)}")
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
