"""
Enhanced Level 3 Question Generation Function
High-quality educational questions with fast performance
Optimized balance between speed and educational value
"""
import json
import os
import logging
import requests
import re
from datetime import datetime

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Get OpenAI API key from environment
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')

def detect_language(text: str) -> str:
    """Enhanced language detection with better accuracy"""
    if not text:
        return "english"

    # Check for Vietnamese characters
    vietnamese_chars = 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ'
    vietnamese_char_count = sum(1 for char in text if char in vietnamese_chars)

    # Check for Vietnamese words
    vietnamese_words = ['là', 'của', 'và', 'với', 'trong', 'cho', 'từ', 'có', 'được', 'này', 'đó', 'một', 'các', 'những', 'khi', 'nếu', 'để', 'về', 'theo', 'như', 'sẽ', 'đã', 'đang', 'phải', 'cần', 'nên', 'không', 'chỉ', 'cũng', 'rất', 'nhiều']
    vietnamese_word_count = sum(1 for word in vietnamese_words if word in text.lower())

    # Calculate Vietnamese indicators
    char_ratio = vietnamese_char_count / len(text) if text else 0
    word_indicator = vietnamese_word_count > 2

    return "vietnamese" if (char_ratio > 0.02 or word_indicator) else "english"



def create_enhanced_prompt(content: str, language: str) -> str:
    """Create sophisticated prompts that leverage OpenAI's domain recognition capabilities"""

    if language == "vietnamese":
        return f"""Bạn là chuyên gia thiết kế câu hỏi giáo dục chuyên nghiệp. Dựa trên nội dung sau, hãy tạo một câu hỏi ứng dụng thực tế (Level 3 - Application) chất lượng cao:

NỘI DUNG HỌC TẬP:
{content}

HƯỚNG DẪN THÔNG MINH:

🎯 **Phân tích tự động lĩnh vực**:
   - Tự động xác định lĩnh vực học thuật/chuyên môn của nội dung (công nghệ, kinh doanh, khoa học, y tế, giáo dục, v.v.)
   - Điều chỉnh phong cách câu hỏi, thuật ngữ và bối cảnh phù hợp với lĩnh vực đã phát hiện
   - Sử dụng các ví dụ và tình huống thực tế đặc trưng cho lĩnh vực đó

1. **Câu hỏi ứng dụng thực tế**:
   - Tạo tình huống thực tế cụ thể yêu cầu áp dụng kiến thức vào lĩnh vực chuyên môn
   - Câu hỏi phải có tính thách thức và khuyến khích tư duy phản biện
   - Yêu cầu phân tích, tổng hợp và đánh giá thông tin trong bối cảnh chuyên nghiệp
   - Liên kết với môi trường làm việc thực tế của lĩnh vực

2. **Bối cảnh/Tình huống chuyên nghiệp**:
   - Tạo kịch bản thực tế, cụ thể phù hợp với lĩnh vực đã phát hiện
   - Sử dụng thuật ngữ và bối cảnh chuyên môn phù hợp
   - Cung cấp đủ thông tin để học viên hiểu vấn đề trong ngữ cảnh chuyên nghiệp

3. **Gợi ý hướng dẫn thông minh** (2-3 gợi ý):
   - Gợi ý 1: Hướng dẫn cách tiếp cận phù hợp với lĩnh vực chuyên môn
   - Gợi ý 2: Các yếu tố quan trọng đặc trưng cho lĩnh vực cần xem xét
   - Gợi ý 3: Phương pháp thực hiện hoặc tiêu chí đánh giá theo chuẩn chuyên nghiệp

ĐỊNH DẠNG TRẢ VỀ (JSON chính xác):
{{
    "question": "Câu hỏi ứng dụng thực tế cụ thể, yêu cầu học viên phân tích và đề xuất giải pháp chuyên nghiệp",
    "scenario": "Bối cảnh/tình huống chuyên nghiệp thực tế phù hợp với lĩnh vực đã phát hiện",
    "hints": [
        "Gợi ý 1: Hướng dẫn cách tiếp cận chuyên môn",
        "Gợi ý 2: Các yếu tố quan trọng đặc trưng cho lĩnh vực",
        "Gợi ý 3: Phương pháp thực hiện theo chuẩn chuyên nghiệp"
    ]
}}

LưU Ý: Tự động nhận diện lĩnh vực và điều chỉnh toàn bộ câu hỏi cho phù hợp. Đảm bảo câu hỏi có tính ứng dụng cao trong bối cảnh chuyên nghiệp thực tế."""

    else:
        return f"""You are a professional educational question designer. Based on the following content, create a high-quality Level 3 Application question:

LEARNING CONTENT:
{content}

INTELLIGENT INSTRUCTIONS:

🎯 **Automatic Domain Recognition**:
   - Automatically identify the academic/professional domain of the content (technology, business, science, healthcare, education, etc.)
   - Adapt question style, terminology, and context to match the detected domain
   - Use domain-specific examples and realistic scenarios characteristic of that field

1. **Real-World Application Question**:
   - Create a specific, realistic scenario requiring knowledge application within the professional domain
   - Question should be challenging and encourage critical thinking appropriate to the field
   - Require analysis, synthesis, and evaluation of information in professional contexts
   - Connect to actual work environments and industry practices

2. **Professional Scenario/Context**:
   - Develop a realistic, domain-appropriate scenario that professionals would encounter
   - Use proper terminology and context specific to the detected field
   - Provide sufficient information for learners to understand the professional problem

3. **Intelligent Guiding Hints** (2-3 hints):
   - Hint 1: Domain-appropriate approach guidance and analysis framework
   - Hint 2: Field-specific factors and professional considerations
   - Hint 3: Implementation methods or evaluation criteria following industry standards

RETURN FORMAT (exact JSON):
{{
    "question": "Specific real-world application question requiring professional analysis and solution development",
    "scenario": "Realistic professional context/situation appropriate to the detected domain",
    "hints": [
        "Hint 1: Professional approach and analysis guidance",
        "Hint 2: Domain-specific factors and considerations",
        "Hint 3: Implementation methods following professional standards"
    ]
}}

NOTE: Automatically detect the domain and adapt the entire question accordingly. Ensure high application value in real professional contexts."""

def generate_level3_question(content: str, language: str = None) -> dict:
    """Generate enhanced Level 3 application question leveraging OpenAI's domain intelligence"""

    if not language:
        language = detect_language(content)

    # Create sophisticated prompt that leverages OpenAI's domain recognition
    prompt = create_enhanced_prompt(content, language)

    # Enhanced OpenAI API call with optimized parameters
    headers = {
        'Authorization': f'Bearer {OPENAI_API_KEY}',
        'Content-Type': 'application/json'
    }

    # Optimized payload for quality and performance balance
    payload = {
        'model': 'gpt-3.5-turbo',  # Fast and cost-effective while maintaining quality
        'messages': [
            {
                'role': 'system',
                'content': 'You are an expert educational question designer with advanced domain recognition capabilities. Automatically identify the academic/professional domain of any content and create high-quality Level 3 application questions that require real-world problem-solving skills. Always return valid JSON format exactly as requested. Focus on practical scenarios that challenge learners to apply knowledge creatively within their professional context.'
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'temperature': 0.7,  # Balanced creativity and consistency
        'max_tokens': 1200,  # Sufficient for detailed questions and hints
        'top_p': 0.9,       # Focus on high-probability tokens for quality
        'frequency_penalty': 0.3,  # Encourage varied language
        'presence_penalty': 0.2    # Encourage comprehensive responses
    }

    try:
        logger.info(f"Making OpenAI API call for {language} content with automatic domain detection")

        response = requests.post(
            'https://api.openai.com/v1/chat/completions',
            headers=headers,
            json=payload,
            timeout=25  # Slightly reduced timeout for faster failure detection
        )

        if response.status_code == 200:
            result = response.json()
            content_text = result['choices'][0]['message']['content'].strip()

            # Enhanced JSON parsing with multiple fallback methods
            question_data = parse_openai_response(content_text, logger)

            # Validate and enhance the response
            validated_data = validate_and_enhance_response(question_data, language, logger)

            if validated_data:
                logger.info("Successfully generated high-quality Level 3 question with hints")
                return validated_data
            else:
                logger.warning("Generated question failed validation, using fallback")
                return create_fallback_question(content, language)
            
        else:
            logger.error(f"OpenAI API error: {response.status_code} - {response.text}")
            return create_fallback_question(content, language)

    except Exception as e:
        logger.error(f"Error generating question: {str(e)}")
        return create_fallback_question(content, language)

def parse_openai_response(content_text: str, logger) -> dict:
    """Enhanced JSON parsing with multiple fallback methods"""
    try:
        # Method 1: Direct JSON parsing
        if content_text.startswith('{') and content_text.endswith('}'):
            return json.loads(content_text)

        # Method 2: Remove markdown code blocks
        if '```json' in content_text:
            start = content_text.find('```json') + 7
            end = content_text.find('```', start)
            if end != -1:
                json_content = content_text[start:end].strip()
                return json.loads(json_content)

        # Method 3: Find JSON object within text
        start = content_text.find('{')
        end = content_text.rfind('}')
        if start != -1 and end != -1 and end > start:
            json_content = content_text[start:end+1]
            return json.loads(json_content)

        # Method 4: Try to extract JSON using regex
        import re
        json_pattern = r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}'
        matches = re.findall(json_pattern, content_text, re.DOTALL)
        if matches:
            return json.loads(matches[0])

        logger.error("Could not extract valid JSON from OpenAI response")
        return None

    except json.JSONDecodeError as e:
        logger.error(f"JSON parsing error: {str(e)}")
        return None
    except Exception as e:
        logger.error(f"Unexpected error in JSON parsing: {str(e)}")
        return None

def validate_and_enhance_response(question_data: dict, language: str, logger) -> dict:
    """Validate and enhance the generated question response"""
    if not question_data:
        return None

    try:
        # Check required fields
        required_fields = ['question', 'scenario', 'hints']
        if not all(key in question_data for key in required_fields):
            logger.warning(f"Missing required fields. Found: {list(question_data.keys())}")
            return None

        # Validate question quality
        question = question_data.get('question', '').strip()
        scenario = question_data.get('scenario', '').strip()
        hints = question_data.get('hints', [])

        # Quality checks
        if len(question) < 20:
            logger.warning("Question too short, likely low quality")
            return None

        if len(scenario) < 10:
            logger.warning("Scenario too short, likely low quality")
            return None

        if not isinstance(hints, list) or len(hints) < 2:
            logger.warning("Insufficient hints provided")
            return None

        # Enhance hints if needed
        enhanced_hints = []
        for hint in hints:
            if isinstance(hint, str) and len(hint.strip()) > 5:
                enhanced_hints.append(hint.strip())

        if len(enhanced_hints) < 2:
            logger.warning("Hints quality too low")
            return None

        # Return validated and enhanced data
        return {
            'question': question,
            'scenario': scenario,
            'hints': enhanced_hints[:3]  # Limit to 3 hints maximum
        }

    except Exception as e:
        logger.error(f"Error in response validation: {str(e)}")
        return None

def create_fallback_question(content: str, language: str) -> dict:
    """Create a high-quality fallback question when OpenAI fails"""

    # Extract key concepts from content for better fallback
    content_preview = content[:300] if len(content) > 300 else content

    if language == "vietnamese":
        return {
            "question": f"Dựa trên kiến thức về '{content_preview}', hãy phân tích tình huống và đề xuất một giải pháp toàn diện trong môi trường chuyên nghiệp thực tế. Giải pháp của bạn cần bao gồm phân tích vấn đề, đánh giá các lựa chọn khả thi, và kế hoạch triển khai cụ thể phù hợp với lĩnh vực chuyên môn.",
            "scenario": "Bạn đang làm việc trong môi trường chuyên nghiệp và cần áp dụng kiến thức này để giải quyết một thách thức thực tế. Tình huống yêu cầu bạn không chỉ hiểu lý thuyết mà còn biết cách ứng dụng hiệu quả trong bối cảnh chuyên môn cụ thể.",
            "hints": [
                "Bắt đầu bằng việc xác định và phân tích các yếu tố cốt lõi của vấn đề trong bối cảnh chuyên nghiệp",
                "Đánh giá ưu nhược điểm của các phương pháp tiếp cận khác nhau dựa trên tiêu chuẩn chuyên môn",
                "Phát triển kế hoạch triển khai chi tiết với các bước thực hiện và tiêu chí đánh giá thành công theo chuẩn ngành"
            ]
        }
    else:
        return {
            "question": f"Based on the knowledge of '{content_preview}', analyze the situation and propose a comprehensive solution in a professional environment. Your solution should include problem analysis, evaluation of feasible options, and a specific implementation plan appropriate to the professional domain.",
            "scenario": "You are working in a professional environment and need to apply this knowledge to solve a real-world challenge. The situation requires you to not only understand the theory but also know how to apply it effectively in the specific professional context.",
            "hints": [
                "Start by identifying and analyzing the core factors of the problem within the professional context",
                "Evaluate the advantages and disadvantages of different approaches based on professional standards",
                "Develop a detailed implementation plan with specific steps and success evaluation criteria following industry standards"
            ]
        }

def lambda_handler(event, context):
    """Enhanced Lambda handler - high quality with fast performance"""
    try:
        logger.info("🚀 Enhanced Level 3 Question Generation - Processing request")

        # Extract parameters from event
        atom_content = event.get('atomContent', '')
        note_content = event.get('noteContent', '')

        # Enhanced content preparation
        if note_content and len(note_content.strip()) > 0:
            # Combine atom and note content intelligently
            content = f"CORE CONCEPT:\n{atom_content}\n\nBROADER CONTEXT:\n{note_content}"
            logger.info(f"Using enhanced content: atom ({len(atom_content)} chars) + note ({len(note_content)} chars)")
        else:
            content = atom_content
            logger.info(f"Using atom content only: {len(atom_content)} chars")

        if not content.strip():
            raise ValueError("No content provided")

        # Detect language for enhanced processing (domain detection handled by OpenAI)
        language = detect_language(content)

        logger.info(f"Detected language: {language} (domain detection delegated to OpenAI)")

        # Generate enhanced question with OpenAI's intelligent domain recognition
        question_data = generate_level3_question(content, language)

        # Build response in expected format with enhanced metadata
        response = {
            "atomId": event.get('atomId', ''),
            "level": 3,
            "scenario": question_data.get('scenario', ''),
            "metadata": {
                "source": "Level3QuestionGenerationFunction",
                "generation_timestamp": datetime.utcnow().isoformat() + "Z",
                "detected_language": language,
                "domain_detection": "handled_by_openai",
                "pythonLambdaResponse": {
                    "question": question_data.get('question', ''),
                    "scenario": question_data.get('scenario', ''),
                    "hints": question_data.get('hints', []),
                    "timeNeeded": "15-20 phút" if language == "vietnamese" else "15-20 minutes",
                    "educationalValue": "Giúp học viên hiểu rõ cách áp dụng kiến thức vào bài toán thực tế và rèn luyện kỹ năng phân tích, thiết kế giải pháp trong môi trường làm việc chuyên nghiệp" if language == "vietnamese" else "Helps learners understand how to apply knowledge to real-world problems and develop analytical and solution design skills in professional environments"
                }
            }
        }

        logger.info("✅ Successfully generated enhanced Level 3 question with quality hints")
        return response

    except Exception as e:
        logger.error(f"❌ Error in lambda_handler: {str(e)}")

        # Enhanced fallback response
        atom_content = event.get('atomContent', '')
        language = detect_language(atom_content)
        fallback = create_fallback_question(atom_content, language)

        return {
            "atomId": event.get('atomId', ''),
            "level": 3,
            "scenario": fallback.get('scenario', ''),
            "metadata": {
                "source": "Level3QuestionGenerationFunction",
                "generation_timestamp": datetime.utcnow().isoformat() + "Z",
                "detected_language": language,
                "domain_detection": "handled_by_openai",
                "fallback_used": True,
                "pythonLambdaResponse": {
                    "question": fallback.get('question', ''),
                    "scenario": fallback.get('scenario', ''),
                    "hints": fallback.get('hints', []),
                    "timeNeeded": "15-20 phút" if language == "vietnamese" else "15-20 minutes",
                    "educationalValue": "Giúp học viên hiểu rõ cách áp dụng kiến thức vào bài toán thực tế trong bối cảnh chuyên nghiệp" if language == "vietnamese" else "Helps learners understand how to apply knowledge to real-world problems in professional contexts"
                }
            }
        }
