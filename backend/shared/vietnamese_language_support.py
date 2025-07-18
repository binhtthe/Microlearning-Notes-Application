"""
Vietnamese Language Support Module for Question Generation and Evaluation Systems

This module provides comprehensive Vietnamese language support for the microlearning
application's question generation and evaluation functions.

Features:
- Language detection for atoms and user responses
- Vietnamese text normalization and processing
- Vietnamese question patterns and templates
- Vietnamese feedback and evaluation language
- Cultural context appropriate for Vietnamese learners
"""

import re
import unicodedata
from typing import Dict, List, Optional, Tuple

def normalize_vietnamese_text(text: str) -> str:
    """Normalize Vietnamese text for better processing"""
    if not text:
        return text
    
    # Normalize Unicode (NFC form for Vietnamese)
    text = unicodedata.normalize('NFC', text)
    
    # Remove excessive whitespace while preserving structure
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\n\s*\n', '\n\n', text)  # Preserve paragraph breaks
    
    return text.strip()

def detect_language(text: str) -> str:
    """Detect if text is Vietnamese, English, or mixed"""
    if not text:
        return "unknown"
    
    # Count Vietnamese-specific characters
    vietnamese_chars = re.findall(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]', text)
    vietnamese_ratio = len(vietnamese_chars) / len(text) if text else 0
    
    # Vietnamese words patterns
    vietnamese_words = re.findall(r'\b(?:là|của|và|với|trong|cho|từ|có|được|này|đó|một|các|những|khi|nếu|để|về|theo|như|sẽ|đã|đang|bị|phải|cần|nên|có thể|không|chỉ|cũng|rất|nhiều|ít|lớn|nhỏ|tốt|xấu|mới|cũ|cao|thấp|học|máy|tính|dữ|liệu|thuật|toán|mạng|neural|trí|tuệ|nhân|tạo)\b', text.lower())
    vietnamese_word_ratio = len(vietnamese_words) / len(text.split()) if text.split() else 0
    
    if vietnamese_ratio > 0.02 or vietnamese_word_ratio > 0.15:
        return "vietnamese"
    elif vietnamese_ratio > 0.01 or vietnamese_word_ratio > 0.05:
        return "mixed"
    else:
        return "english"

def get_vietnamese_question_starters() -> Dict[str, List[str]]:
    """Get Vietnamese question starters for different levels"""
    return {
        "level1_recognition": [
            "Khái niệm {} là gì?",
            "{} có nghĩa là gì?",
            "Định nghĩa của {} là gì?",
            "Theo nội dung, {} là gì?",
            "{} được hiểu như thế nào?",
            "Thuật ngữ {} có ý nghĩa gì?",
            "Khái niệm {} được định nghĩa ra sao?",
            "Nội dung đề cập {} là gì?"
        ],
        "level1_identification": [
            "Đâu là đặc điểm của {}?",
            "Tính chất nào thuộc về {}?",
            "Đặc trưng của {} là gì?",
            "Yếu tố nào thuộc về {}?",
            "Thành phần của {} bao gồm gì?",
            "Loại nào thuộc về {}?",
            "Phương pháp nào liên quan đến {}?",
            "Kỹ thuật nào sử dụng {}?"
        ],
        "level2_explanation": [
            "Hãy giải thích về {}",
            "Trình bày hiểu biết của bạn về {}",
            "Mô tả cách thức hoạt động của {}",
            "Phân tích vai trò của {} trong {}",
            "Giải thích tại sao {} quan trọng",
            "Làm thế nào {} ảnh hưởng đến {}?",
            "Tại sao {} được sử dụng trong {}?",
            "So sánh {} với {} và giải thích sự khác biệt"
        ],
        "level3_application": [
            "Trong tình huống {}, bạn sẽ áp dụng {} như thế nào?",
            "Nếu bạn cần giải quyết vấn đề {}, làm sao sử dụng {}?",
            "Thiết kế một giải pháp sử dụng {} để {}",
            "Phân tích tình huống {} và đề xuất cách áp dụng {}",
            "Đánh giá hiệu quả của {} trong việc {}",
            "Tạo ra một kế hoạch sử dụng {} để đạt được {}",
            "Trong bối cảnh {}, {} có thể được tối ưu hóa ra sao?",
            "Kết hợp {} với {} để giải quyết {}"
        ]
    }

def get_vietnamese_feedback_templates() -> Dict[str, Dict[str, List[str]]]:
    """Get Vietnamese feedback templates for different evaluation levels"""
    return {
        "excellent": {
            "opening": [
                "🌟 Xuất sắc! Câu trả lời của bạn thể hiện sự hiểu biết sâu sắc về chủ đề.",
                "👏 Rất tốt! Bạn đã nắm vững các khái niệm chính một cách toàn diện.",
                "🎯 Hoàn hảo! Câu trả lời cho thấy bạn đã hiểu rõ và áp dụng tốt kiến thức.",
                "⭐ Tuyệt vời! Bạn đã trình bày một cách logic và đầy đủ."
            ],
            "encouragement": [
                "🚀 Bạn đã sẵn sàng để tiến lên cấp độ cao hơn!",
                "💪 Tiếp tục duy trì phong độ học tập tốt như vậy!",
                "🎓 Kiến thức của bạn đã vững chắc trong lĩnh vực này!",
                "✨ Bạn có thể tự tin áp dụng kiến thức này vào thực tế!"
            ]
        },
        "good": {
            "opening": [
                "👍 Tốt! Câu trả lời cho thấy bạn đã nắm được các khái niệm cơ bản.",
                "📚 Khá tốt! Bạn thể hiện sự hiểu biết vững chắc về chủ đề.",
                "✅ Đúng hướng! Câu trả lời của bạn có nhiều điểm tích cực.",
                "🎯 Tốt! Bạn đã đề cập đến những điểm quan trọng."
            ],
            "improvement": [
                "📈 Hãy thêm chi tiết để làm rõ hơn các khái niệm.",
                "💡 Cân nhắc bổ sung thêm ví dụ cụ thể để minh họa.",
                "🔍 Phân tích sâu hơn sẽ làm câu trả lời hoàn thiện hơn.",
                "📝 Giải thích thêm về mối liên hệ giữa các khái niệm."
            ]
        },
        "needs_improvement": {
            "opening": [
                "🤔 Câu trả lời cần được phát triển thêm để thể hiện đầy đủ sự hiểu biết.",
                "📚 Bạn đã có những hiểu biết cơ bản, nhưng cần mở rộng thêm.",
                "💭 Câu trả lời cho thấy bạn đang trên đúng hướng, nhưng cần chi tiết hơn.",
                "🎯 Bạn đã đề cập một số điểm, nhưng cần phát triển sâu hơn."
            ],
            "guidance": [
                "📖 Hãy xem lại tài liệu và tập trung vào các khái niệm chính.",
                "🔄 Thử giải thích lại bằng cách sử dụng từ ngữ của riêng bạn.",
                "💡 Tìm hiểu thêm về các ví dụ thực tế để hiểu rõ hơn.",
                "🎓 Ôn tập lại các định nghĩa cơ bản trước khi tiếp tục."
            ]
        },
        "inadequate": {
            "opening": [
                "📚 Câu trả lời cần được cải thiện đáng kể để đạt yêu cầu.",
                "🤔 Bạn cần dành thêm thời gian để hiểu sâu hơn về chủ đề này.",
                "💭 Câu trả lời chưa thể hiện được sự hiểu biết cần thiết.",
                "📖 Cần học tập và ôn luyện thêm về nội dung này."
            ],
            "support": [
                "💪 Đừng nản lòng! Học tập là một quá trình, hãy kiên trì.",
                "🎯 Tập trung vào việc hiểu từng khái niệm một cách từ từ.",
                "📚 Đọc lại tài liệu và ghi chú các điểm quan trọng.",
                "🤝 Đừng ngần ngại tìm kiếm sự hỗ trợ khi cần thiết."
            ]
        }
    }

def get_vietnamese_educational_terms() -> Dict[str, str]:
    """Get Vietnamese educational terminology"""
    return {
        "concept": "khái niệm",
        "definition": "định nghĩa", 
        "explanation": "giải thích",
        "example": "ví dụ",
        "application": "ứng dụng",
        "analysis": "phân tích",
        "evaluation": "đánh giá",
        "understanding": "hiểu biết",
        "knowledge": "kiến thức",
        "skill": "kỹ năng",
        "learning": "học tập",
        "study": "nghiên cứu",
        "practice": "thực hành",
        "review": "ôn tập",
        "mastery": "thành thạo",
        "progress": "tiến bộ",
        "improvement": "cải thiện",
        "development": "phát triển",
        "comprehension": "sự hiểu",
        "retention": "ghi nhớ"
    }

def create_vietnamese_question_prompt(content: str, question_type: str, level: int) -> str:
    """Create Vietnamese-specific prompts for question generation"""
    
    language_instruction = """
VIETNAMESE LANGUAGE REQUIREMENTS:
- Generate ALL content in Vietnamese
- Use proper Vietnamese grammar and sentence structure
- Preserve Vietnamese diacritics and tone marks accurately
- Use Vietnamese educational terminology
- Maintain cultural context appropriate for Vietnamese learners
- For technical terms: use Vietnamese explanation with English term in parentheses if needed
- Example: "Học Máy (Machine Learning)" not "Machine Learning"
"""
    
    level_instructions = {
        1: """
CẤP ĐỘ 1 - NHẬN BIẾT CƠ BẢN:
- Tạo câu hỏi đơn giản kiểm tra việc nhận biết khái niệm
- Tập trung vào định nghĩa, thuật ngữ và sự kiện cơ bản
- Câu hỏi phải dễ trả lời với tỷ lệ đúng gần 100%
- Sử dụng ngôn ngữ rõ ràng, đơn giản
- Kiểm tra khả năng nhận biết và ghi nhớ các khái niệm chính
""",
        2: """
CẤP ĐỘ 2 - HIỂU BIẾT VÀ GIẢI THÍCH:
- Tạo câu hỏi yêu cầu giải thích khái niệm bằng lời của học viên
- Kiểm tra khả năng hiểu và diễn đạt lại kiến thức
- Yêu cầu phân tích mối liên hệ giữa các khái niệm
- Câu hỏi dạng tự luận, yêu cầu trả lời chi tiết
- Đánh giá sự hiểu biết sâu sắc về chủ đề
""",
        3: """
CẤP ĐỘ 3 - ỨNG DỤNG VÀ PHÂN TÍCH:
- Tạo tình huống thực tế yêu cầu áp dụng kiến thức
- Kiểm tra khả năng giải quyết vấn đề và ra quyết định
- Yêu cầu phân tích, đánh giá và tổng hợp thông tin
- Câu hỏi phức tạp với nhiều yếu tố cần xem xét
- Đánh giá khả năng áp dụng kiến thức vào thực tế
"""
    }
    
    return f"""
{language_instruction}

{level_instructions.get(level, level_instructions[1])}

NỘI DUNG HỌC TẬP:
{content}

Hãy tạo câu hỏi phù hợp với cấp độ và yêu cầu trên.
"""

def create_vietnamese_evaluation_prompt(user_response: str, question: str, content: str, level: int) -> str:
    """Create Vietnamese-specific prompts for response evaluation"""
    
    language_instruction = """
VIETNAMESE EVALUATION REQUIREMENTS:
- Provide ALL feedback in Vietnamese
- Use Vietnamese educational terminology
- Maintain respectful and encouraging tone appropriate for Vietnamese culture
- Use proper Vietnamese grammar and diacritics
- Provide culturally appropriate learning guidance
"""
    
    evaluation_criteria = {
        2: """
TIÊU CHÍ ĐÁNH GIÁ CẤP ĐỘ 2:
- Độ chính xác của khái niệm (30%)
- Khả năng giải thích bằng lời riêng (25%)
- Tính logic và mạch lạc (20%)
- Độ đầy đủ của nội dung (15%)
- Sử dụng ví dụ minh họa (10%)
""",
        3: """
TIÊU CHÍ ĐÁNH GIÁ CẤP ĐỘ 3:
- Khả năng phân tích tình huống (25%)
- Tính khả thi của giải pháp (25%)
- Sự sáng tạo và đổi mới (20%)
- Khả năng tổng hợp kiến thức (15%)
- Kỹ năng giao tiếp và trình bày (15%)
"""
    }
    
    return f"""
{language_instruction}

{evaluation_criteria.get(level, evaluation_criteria[2])}

CÂU HỎI: {question}
NỘI DUNG THAM KHẢO: {content}
CÂU TRẢ LỜI CỦA HỌC VIÊN: {user_response}

Hãy đánh giá câu trả lời và đưa ra phản hồi bằng tiếng Việt.
"""

def extract_vietnamese_keywords(text: str) -> List[str]:
    """Extract Vietnamese keywords from text"""
    if not text:
        return []
    
    # Vietnamese word pattern (including diacritics)
    words = re.findall(r'\b[a-zA-ZàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]{2,}\b', text.lower())
    
    # Vietnamese stop words
    vietnamese_stop_words = {
        'là', 'của', 'và', 'với', 'trong', 'cho', 'từ', 'có', 'được', 'này', 'đó', 'một', 'các', 'những', 
        'khi', 'nếu', 'để', 'về', 'theo', 'như', 'sẽ', 'đã', 'đang', 'bị', 'phải', 'cần', 'nên', 'có thể', 
        'không', 'chỉ', 'cũng', 'rất', 'nhiều', 'ít', 'lớn', 'nhỏ', 'tốt', 'xấu', 'mới', 'cũ', 'cao', 'thấp',
        'thì', 'mà', 'hay', 'hoặc', 'nhưng', 'tuy', 'vì', 'do', 'bởi', 'nên', 'nó', 'họ', 'chúng', 'tôi', 
        'bạn', 'anh', 'chị', 'em', 'ông', 'bà', 'con', 'người', 'ai', 'gì', 'đâu', 'nào', 'sao', 'bao giờ'
    }
    
    # Filter out stop words and short words
    keywords = [word for word in words if word not in vietnamese_stop_words and len(word) > 2]
    
    # Remove duplicates while preserving order
    seen = set()
    unique_keywords = []
    for word in keywords:
        if word not in seen:
            seen.add(word)
            unique_keywords.append(word)
    
    return unique_keywords[:10]  # Return top 10 keywords

def format_vietnamese_score_explanation(score: int, level: int) -> str:
    """Format score explanation in Vietnamese"""
    
    if score >= 90:
        return f"Điểm {score}/100 - Xuất sắc! Bạn đã thành thạo nội dung cấp độ {level}."
    elif score >= 80:
        return f"Điểm {score}/100 - Tốt! Bạn đã hiểu rõ hầu hết nội dung cấp độ {level}."
    elif score >= 70:
        return f"Điểm {score}/100 - Khá! Bạn đã nắm được các khái niệm cơ bản cấp độ {level}."
    elif score >= 60:
        return f"Điểm {score}/100 - Trung bình! Cần ôn tập thêm để nắm vững cấp độ {level}."
    elif score >= 50:
        return f"Điểm {score}/100 - Yếu! Cần học tập và luyện tập nhiều hơn ở cấp độ {level}."
    else:
        return f"Điểm {score}/100 - Chưa đạt! Hãy ôn lại kiến thức cơ bản trước khi tiếp tục cấp độ {level}."
