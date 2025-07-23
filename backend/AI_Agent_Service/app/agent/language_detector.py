# app/agent/language_detector.py

import re
from typing import Tuple

class LanguageDetector:
    """
    Simple but effective language detector for Vietnamese vs English
    """
    
    def __init__(self):
        # Vietnamese diacritics and common words
        self.vietnamese_chars = [
            'à', 'á', 'ả', 'ã', 'ạ', 'ă', 'ằ', 'ắ', 'ẳ', 'ẵ', 'ặ',
            'â', 'ầ', 'ấ', 'ẩ', 'ẫ', 'ậ', 'è', 'é', 'ẻ', 'ẽ', 'ẹ',
            'ê', 'ề', 'ế', 'ể', 'ễ', 'ệ', 'ì', 'í', 'ỉ', 'ĩ', 'ị',
            'ò', 'ó', 'ỏ', 'õ', 'ọ', 'ô', 'ồ', 'ố', 'ổ', 'ỗ', 'ộ',
            'ơ', 'ờ', 'ớ', 'ở', 'ỡ', 'ợ', 'ù', 'ú', 'ủ', 'ũ', 'ụ',
            'ư', 'ừ', 'ứ', 'ử', 'ữ', 'ự', 'ỳ', 'ý', 'ỷ', 'ỹ', 'ỵ', 'đ'
        ]
        
        self.vietnamese_words = [
            'của', 'và', 'là', 'có', 'trong', 'với', 'về', 'cho', 'tôi', 'bạn',
            'này', 'đó', 'được', 'sẽ', 'đã', 'khi', 'nếu', 'để', 'từ', 'đến',
            'thông', 'tin', 'gì', 'như', 'thế', 'nào', 'tại', 'sao', 'làm',
            'cái', 'điều', 'việc', 'người', 'thời', 'gian', 'cách', 'lúc'
        ]
        
        self.english_words = [
            'the', 'and', 'is', 'are', 'was', 'were', 'have', 'has', 'had',
            'will', 'would', 'could', 'should', 'can', 'what', 'how', 'why',
            'when', 'where', 'who', 'which', 'this', 'that', 'these', 'those'
        ]
    
    def detect_language(self, text: str) -> Tuple[str, float]:
        """
        Detect language of text
        Returns: (language_code, confidence)
        """
        if not text or len(text.strip()) < 2:
            return "vi", 0.5  # Default to Vietnamese
        
        text_lower = text.lower().strip()
        words = re.findall(r'\b\w+\b', text_lower)
        
        vietnamese_score = 0
        english_score = 0
        total_indicators = 0
        
        # Check for Vietnamese diacritics
        diacritic_count = sum(1 for char in text_lower if char in self.vietnamese_chars)
        if diacritic_count > 0:
            vietnamese_score += diacritic_count * 2
            total_indicators += diacritic_count * 2
        
        # Check for Vietnamese words
        for word in words:
            if word in self.vietnamese_words:
                vietnamese_score += 1
                total_indicators += 1
            elif word in self.english_words:
                english_score += 1
                total_indicators += 1
        
        # Calculate confidence
        if total_indicators == 0:
            return "vi", 0.5  # Default to Vietnamese if uncertain
        
        vietnamese_confidence = vietnamese_score / total_indicators
        english_confidence = english_score / total_indicators
        
        if vietnamese_confidence > english_confidence:
            return "vi", vietnamese_confidence
        elif english_confidence > vietnamese_confidence:
            return "en", english_confidence
        else:
            return "vi", 0.5  # Default to Vietnamese on tie
    
    def get_language_name(self, lang_code: str) -> str:
        """Get language name from code"""
        names = {
            "vi": "Vietnamese",
            "en": "English"
        }
        return names.get(lang_code, "Vietnamese")