"""
Advanced Level 3 Question Generation Function
Generates high-quality, creative, and practical Level 3 application questions based on semantic understanding
Direct integration with OpenAI for structured, tailored educational content
No fallback mechanism; raises errors for invalid API responses
"""
import json
import os
import logging
import requests
from datetime import datetime
import re

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Get OpenAI API key from environment
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')

def detect_language(text: str) -> str:
    """Simple language detection for Vietnamese vs English"""
    if not text:
        return "english"

    vietnamese_chars = 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ'
    vietnamese_words = ['là', 'của', 'và', 'với', 'trong', 'cho', 'từ', 'có', 'được', 'này', 'đó', 'một', 'các', 'những']

    char_count = sum(1 for char in text if char in vietnamese_chars)
    char_ratio = char_count / len(text) if text else 0
    word_count = sum(1 for word in vietnamese_words if word in text.lower())

    return "vietnamese" if (char_ratio > 0.02 or word_count > 1) else "english"

def create_comprehensive_prompt(atom_content: str, note_content: str, difficulty_level: str, language: str) -> str:
    """Create an advanced, flexible, and high-quality prompt for generating Level 3 application questions based on semantic understanding"""
    # Combine content intelligently
    if note_content and note_content.strip():
        content_context = f"CORE LEARNING UNIT (Atom): {atom_content}\n\nBROADER CONTEXT (Note): {note_content}"
    else:
        content_context = f"LEARNING CONTENT: {atom_content}"

    # Define difficulty-specific instructions with semantic focus
    difficulty_guidance = {
        "easy": """
        - Summarize the core meaning and main ideas of the atom content in 1-2 concise sentences (50-150 characters) before designing the question.
        - Design a simple, engaging question requiring direct application of the core meaning of the atom content.
        - Create a highly specific and relatable scenario with a single stakeholder or straightforward real-world situation (e.g., a rural village of 5,000 people facing a local issue, a small business with 20 employees) that aligns with the summarized meaning.
        - The question should focus on one clear, practical outcome or benefit tied to the core meaning (e.g., a specific improvement or action).
        - Provide exactly 2-3 concise, beginner-friendly hints that guide learners to apply the core meaning without revealing the answer.
        - Include exactly 3-4 evaluation points focusing on clarity of application, relevance to the scenario, and understanding of the core meaning.
        - Use simple, accessible language suitable for beginners or general learners, ensuring the question is engaging and easy to understand.
        """,
        "medium": """
        - Summarize the core meaning and main ideas of the atom content in 1-2 sentences (50-100 characters) before designing the question.
        - Design a moderately complex question requiring analysis of a real-world situation and a well-justified solution based on the core meaning of the atom content.
        - Create a detailed scenario involving multiple stakeholders or factors (e.g., a mid-sized city of 100,000 residents, a non-profit with budget constraints) and incorporate specific constraints or trade-offs from the atom or note content that align with the summarized meaning.
        - The question should demand analytical reasoning, comparison of multiple options, and a practical, justified solution.
        - Provide exactly 3-4 specific hints that guide learners to analyze the situation, consider constraints, and apply the core meaning without giving away the answer.
        - Include exactly 4-5 evaluation points assessing the learner's ability to analyze the situation, justify their solution, and address constraints while reflecting the core meaning.
        - Use clear, professional language suitable for intermediate learners or practitioners, balancing accessibility with analytical depth.
        """,
        "hard": """
        - Summarize the core meaning and main ideas of the atom content in 1-2 concise sentences (50-150 characters) before designing the question.
        - Design a complex, multi-dimensional question requiring the development of a long-term strategy or comprehensive plan integrating the core meaning of the atom content and, if available, the note content.
        - Create a rich, detailed scenario involving diverse stakeholders, complex constraints, and long-term implications (e.g., a regional government initiative for 1 million residents, a national sustainability program) that aligns with the summarized meaning.
        - The question should demand critical thinking, creative problem-solving, and consideration of economic, social, and environmental factors, with a clear structure (e.g., multiple phases or steps).
        - Provide exactly 3-4 insightful hints that guide learners to break down the problem, consider multiple dimensions, and develop a structured, innovative plan based on the core meaning.
        - Include exactly 4-5 evaluation points assessing the depth of analysis, feasibility, creativity, and sustainability of the proposed strategy, ensuring alignment with the core meaning.
        - Use precise, technical language suitable for advanced learners or professionals, while maintaining clarity and engagement.
        """
    }

    # Select difficulty guidance
    difficulty_instruction = difficulty_guidance.get(difficulty_level.lower(), difficulty_guidance["medium"])

    if language == "vietnamese":
        return f"""Bạn là một chuyên gia thiết kế câu hỏi giáo dục hàng đầu, với khả năng tạo ra các câu hỏi ứng dụng (Level 3) chất lượng cao, sáng tạo, thực tiễn, và phù hợp với nội dung được cung cấp. Nhiệm vụ của bạn là tạo một câu hỏi khuyến khích tư duy phân tích sâu sắc, giải quyết vấn đề sáng tạo, và ứng dụng thực tế, dựa trên ý nghĩa cốt lõi của nội dung và mức độ khó được yêu cầu.

{content_context}

**MỨC ĐỘ KHÓ**: {difficulty_level}

**HƯỚNG DẪN TẠO CÂU HỎI**:
{difficulty_instruction}

**YÊU CẦU CHUNG**:
- Trước tiên, tóm tắt ý nghĩa cốt lõi và các ý tưởng chính của nội dung atom (và note nếu có) trong 1-2 câu ngắn gọn (50-150 ký tự) để đảm bảo hiểu rõ nội dung trước khi tạo câu hỏi.
- Câu hỏi phải dựa chặt chẽ trên ý nghĩa cốt lõi của nội dung atom, phản ánh đúng mục đích, lợi ích, hoặc thách thức được đề cập, thay vì chỉ sử dụng các từ khóa.
- Nếu có note content, sử dụng nó để làm phong phú bối cảnh hoặc thêm các ràng buộc thực tế, nhưng không được vượt quá phạm vi của note.
- Tạo bối cảnh (CONTEXT) chi tiết, thực tế, và cụ thể (ví dụ: một thành phố ven biển với 200.000 dân đối mặt với ô nhiễm rác thải, một doanh nghiệp nhỏ với ngân sách 50 triệu đồng mỗi năm), gắn liền với ý nghĩa cốt lõi của nội dung atom.
- Câu hỏi phải khuyến khích tư duy phân tích, giải quyết vấn đề sáng tạo, và ứng dụng thực tiễn, tránh các tình huống quá lý thuyết, không khả thi, hoặc chung chung.
- Gợi ý (hints) phải cụ thể, hữu ích, định hướng cách tiếp cận vấn đề mà không tiết lộ đáp án, phản ánh ý nghĩa cốt lõi của nội dung atom, với số lượng chính xác theo mức độ khó (2-3 cho easy, 3-4 cho medium, 3-4 cho hard).
- Tiêu chí đánh giá (EVALUATION_POINTS) phải rõ ràng, đo lường được, liên quan trực tiếp đến mục tiêu học tập, phù hợp với mức độ khó, phản ánh các khía cạnh như phân tích, tính khả thi, hoặc sáng tạo, với số lượng chính xác (3-4 cho easy, 4-5 cho medium, 4-5 cho hard).
- Đảm bảo câu hỏi thân thiện, dễ tiếp cận, sử dụng ngôn ngữ phù hợp với đối tượng học viên (tùy thuộc vào mức độ khó: học sinh, sinh viên, hoặc chuyên gia).
- Đảm bảo toàn bộ phản hồi (CONTEXT, question, hints, EXPECTED_APPROACH, EVALUATION_POINTS) sử dụng đúng ngôn ngữ {language} (tiếng Việt), không pha trộn tiếng Anh.
- Tránh lặp lại các mẫu câu hỏi, bối cảnh, hoặc cách tiếp cận, đảm bảo mỗi câu hỏi độc đáo, sáng tạo, và phù hợp với ý nghĩa nội dung cụ thể.
- Nếu không có note content, tạo bối cảnh dựa hoàn toàn trên ý nghĩa cốt lõi của atom content, nhưng vẫn đảm bảo tính thực tế và chi tiết.
- Đảm bảo câu hỏi và bối cảnh phản ánh đúng ý nghĩa cốt lõi của nội dung atom, không chỉ dựa vào từ khóa.

**TRẢ VỀ JSON CHÍNH XÁC**:
{{
    "MEANING_SUMMARY": "Tóm tắt ý nghĩa cốt lõi của atom content (và note content nếu có) trong 1-2 câu ngắn gọn (50-150 ký tự)",
    "CONTEXT": "Bối cảnh chi tiết, thực tế, cụ thể, gắn chặt với ý nghĩa cốt lõi của nội dung atom",
    "question": "Câu hỏi ứng dụng yêu cầu phân tích sâu sắc, giải pháp cụ thể, và sáng tạo, phù hợp với mức độ khó",
    "hints": [
        "Gợi ý 1: Hướng dẫn cách phân tích hoặc tiếp cận vấn đề, liên quan đến ý nghĩa cốt lõi",
        "Gợi ý 2: Hỗ trợ đánh giá các lựa chọn hoặc xây dựng giải pháp, không tiết lộ đáp án",
        "... (thêm gợi ý nếu cần, theo mức độ khó)"
    ],
    "EXPECTED_APPROACH": "Mô tả chi tiết cách tiếp cận mong đợi từ học viên, bao gồm các bước phân tích, ra quyết định, hoặc xây dựng giải pháp, gắn với ý nghĩa cốt lõi",
    "EVALUATION_POINTS": [
        "Tiêu chí đánh giá 1: Cụ thể, đo lường được, liên quan đến mục tiêu học tập và ý nghĩa cốt lõi",
        "Tiêu chí đánh giá 2: Đánh giá khả năng phân tích, giải pháp, hoặc tính thực tiễn",
        "Tiêu chí đánh giá 3: Đánh giá tính khả thi, sáng tạo, hoặc bền vững của giải pháp",
        "... (thêm tiêu chí nếu cần, theo mức độ khó)"
    ]
}}

**YÊU CẦU QUAN TRỌNG VỀ ĐỊNH DẠNG JSON**:
- Chỉ trả về JSON hợp lệ KHÔNG có dấu phẩy thừa, KHÔNG có văn bản thêm, KHÔNG có markdown, KHÔNG có ký tự thừa trước/sau JSON.
- Đảm bảo tất cả phần tử mảng và thuộc tính đối tượng kết thúc KHÔNG có dấu phẩy thừa.
- Sử dụng dấu ngoặc kép đúng cho tất cả chuỗi và khóa.
- Nếu không thể tạo JSON hợp lệ hoặc câu hỏi không đạt yêu cầu, không trả về gì cả (hệ thống sẽ xử lý lỗi).
"""
    else:
        return f"""You are a top-tier educational question design expert, capable of crafting high-quality Level 3 (Application) questions that are creative, practical, and precisely aligned with the semantic meaning of the provided content. Your task is to create a question that encourages deep analytical thinking, creative problem-solving, and real-world application, with a precise number of hints and evaluation points, based on the core meaning of the content and requested difficulty level.

{content_context}

**DIFFICULTY LEVEL**: {difficulty_level}

**QUESTION DESIGN GUIDANCE**:
{difficulty_instruction}

**GENERAL REQUIREMENTS**:
- First, summarize the core meaning and main ideas of the atom content (and note content if provided) in 1-2 concise sentences (50-150 characters) to ensure a deep understanding before designing the question.
- The question must be tightly based on the core meaning of the atom content, reflecting its purpose, benefits, or challenges, rather than relying solely on keywords.
- If note content is provided, use it to enrich the context or add realistic constraints, but do not exceed its scope.
- Create a detailed, realistic, and specific context (CONTEXT) tightly tied to the core meaning of the atom content (e.g., a coastal city with 200,000 residents facing waste pollution, a small business with an annual budget of $50,000).
- The question must encourage analytical thinking, creative problem-solving, and practical application, avoiding overly theoretical, infeasible, or generic scenarios.
- Hints must be specific, helpful, and guide the learner's approach without revealing the answer, reflecting the core meaning of the atom content, with a precise number based on difficulty (2-3 for easy, 3-4 for medium, 3-4 for hard).
- Evaluation points must be clear, measurable, directly tied to learning objectives, and aligned with the difficulty level, reflecting aspects like analysis, feasibility, or creativity, with a precise number (3-4 for easy, 4-5 for medium, 4-5 for hard).
- Ensure the question is user-friendly, accessible, and uses language appropriate for the target audience (based on difficulty level: students, undergraduates, or professionals).
- Ensure all response content (CONTEXT, question, hints, EXPECTED_APPROACH, EVALUATION_POINTS) is in {language} (English), with no mixing of other languages.
- Avoid repetitive question patterns, scenarios, or approaches, ensuring each question is unique, creative, and tailored to the specific content's meaning.
- If no note content is provided, create a context based solely on the core meaning of the atom content, maintaining realism and detail.
- Ensure the question and context reflect the core meaning of the atom content, not just its keywords.

**RETURN EXACT JSON**:
{{
    "MEANING_SUMMARY": "Summary of the core meaning of the atom content (and note content if provided) in 1-2 concise sentences (50-150 characters)",
    "CONTEXT": "Detailed, realistic, specific context tightly tied to the core meaning of the atom content",
    "question": "Application question requiring deep analysis, specific and creative solution, aligned with difficulty level",
    "hints": [
        "Hint 1: Guidance on analyzing or approaching the problem, tied to the core meaning",
        "Hint 2: Support for evaluating options or developing solutions, without revealing the answer",
        "... (add more hints as needed, based on difficulty)"
    ],
    "EXPECTED_APPROACH": "Detailed description of the expected learner approach, including steps for analysis, decision-making, or solution development, tied to the core meaning",
    "EVALUATION_POINTS": [
        "Evaluation point 1: Specific, measurable, tied to learning objectives and core meaning",
        "Evaluation point 2: Assesses analysis, solution quality, or practicality",
        "Evaluation point 3: Evaluates feasibility, creativity, or sustainability of the solution",
        "... (add more evaluation points as needed, based on difficulty)"
    ]
}}

**CRITICAL JSON FORMATTING REQUIREMENTS**:
- Return ONLY valid JSON with NO trailing commas, NO extra text, NO markdown, NO characters before/after the JSON.
- Ensure all array elements and object properties end WITHOUT trailing commas.
- Use proper double quotes for all strings and keys.
- If valid JSON cannot be generated or the question does not meet requirements, return nothing (the system will handle the error).
"""

def parse_json_response(content_text: str) -> dict:
    """Parse JSON response from OpenAI with robust error handling"""
    try:
        # Log raw response for debugging
        logger.info(f"Raw OpenAI response: {content_text[:500]}...")

        # Method 1: Direct JSON parsing
        try:
            if content_text.startswith('{') and content_text.endswith('}'):
                return json.loads(content_text)
        except json.JSONDecodeError:
            pass

        # Method 2: Remove markdown code blocks
        if '```json' in content_text:
            start = content_text.find('```json') + 7
            end = content_text.find('```', start)
            if end != -1:
                json_content = content_text[start:end].strip()
                try:
                    return json.loads(json_content)
                except json.JSONDecodeError:
                    pass

        # Method 3: Find JSON object within text
        start = content_text.find('{')
        end = content_text.rfind('}')
        if start != -1 and end != -1 and end > start:
            json_content = content_text[start:end+1]
            try:
                return json.loads(json_content)
            except json.JSONDecodeError:
                pass

        # Method 4: Advanced JSON cleanup
        cleaned_content = content_text.strip()

        # Extract JSON object if embedded in text
        start = cleaned_content.find('{')
        end = cleaned_content.rfind('}')
        if start != -1 and end != -1 and end > start:
            cleaned_content = cleaned_content[start:end+1]

        # Comprehensive JSON cleanup
        # Remove trailing commas before closing brackets/braces
        cleaned_content = re.sub(r',(\s*[}\]])', r'\1', cleaned_content)

        # Fix missing quotes around keys
        cleaned_content = re.sub(r'([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:', r'\1"\2":', cleaned_content)

        # Remove extra whitespace and newlines
        cleaned_content = re.sub(r'\s+', ' ', cleaned_content)

        # Fix common JSON formatting issues
        cleaned_content = cleaned_content.replace('\\n', '\\\\n')  # Escape newlines in strings
        cleaned_content = cleaned_content.replace('\\"', '"')  # Fix escaped quotes

        try:
            return json.loads(cleaned_content)
        except json.JSONDecodeError as e:
            logger.error(f"JSON cleanup failed: {str(e)}")
            logger.error(f"Cleaned content: {cleaned_content[:500]}...")

        logger.error("Could not extract valid JSON from OpenAI response")
        raise ValueError("Invalid JSON response from OpenAI")

    except json.JSONDecodeError as e:
        logger.error(f"JSON parsing error: {str(e)}")
        raise ValueError(f"JSON parsing error: {str(e)}")
    except Exception as e:
        logger.error(f"Unexpected error in JSON parsing: {str(e)}")
        raise ValueError(f"Unexpected error in JSON parsing: {str(e)}")

def validate_comprehensive_response(question_data: dict, atom_content: str, difficulty_level: str, language: str) -> bool:
    """Validate high-quality question response based on semantic alignment"""
    if not question_data:
        logger.error("No question data provided for validation")
        return False

    required_fields = ['MEANING_SUMMARY', 'CONTEXT', 'question', 'hints', 'EXPECTED_APPROACH', 'EVALUATION_POINTS']
    if not all(key in question_data for key in required_fields):
        logger.error(f"Missing required fields. Found: {list(question_data.keys())}")
        return False

    logger.info(f"Validating question data: MEANING_SUMMARY length: {len(question_data.get('MEANING_SUMMARY', ''))}, difficulty: {difficulty_level}")

    # Validate field quality
    meaning_summary = question_data.get('MEANING_SUMMARY', '').strip()
    if len(meaning_summary) < 30 or len(meaning_summary) > 200:
        logger.error(f"MEANING_SUMMARY must be 30-200 characters, got {len(meaning_summary)} characters")
        return False

    if len(question_data.get('question', '').strip()) < 50:
        logger.error("Question too short or lacks depth")
        return False

    if len(question_data.get('CONTEXT', '').strip()) < 60:
        logger.error("Context too short or not detailed enough")
        return False

    # Validate number of hints
    hints = question_data.get('hints', [])
    if not isinstance(hints, list):
        logger.error("Hints is not a list")
        return False
    hints_count = len(hints)
    if difficulty_level.lower() == "easy" and not (2 <= hints_count <= 3):
        logger.error(f"Invalid number of hints for easy level: {hints_count}")
        return False
    if difficulty_level.lower() == "medium" and not (3 <= hints_count <= 4):
        logger.error(f"Invalid number of hints for medium level: {hints_count}")
        return False
    if difficulty_level.lower() == "hard" and not (3 <= hints_count <= 4):
        logger.error(f"Invalid number of hints for hard level: {hints_count}")
        return False

    # Validate number of evaluation points
    evaluation_points = question_data.get('EVALUATION_POINTS', [])
    if not isinstance(evaluation_points, list):
        logger.error("Evaluation points is not a list")
        return False
    eval_count = len(evaluation_points)
    if difficulty_level.lower() == "easy" and not (3 <= eval_count <= 4):
        logger.error(f"Invalid number of evaluation points for easy level: {eval_count}")
        return False
    if difficulty_level.lower() == "medium" and not (4 <= eval_count <= 5):
        logger.error(f"Invalid number of evaluation points for medium level: {eval_count}")
        return False
    if difficulty_level.lower() == "hard" and not (4 <= eval_count <= 5):
        logger.error(f"Invalid number of evaluation points for hard level: {eval_count}")
        return False

    if len(question_data.get('EXPECTED_APPROACH', '').strip()) < 80:
        logger.error("Expected approach too vague or short")
        return False

    # Check semantic alignment (relaxed check)
    meaning_summary_lower = meaning_summary.lower()
    question_text = (question_data.get('CONTEXT', '') + ' ' + question_data.get('question', '')).lower()

    # Check for key concepts (words longer than 3 characters)
    summary_words = set(word for word in meaning_summary_lower.split() if len(word) > 3)
    question_words = set(word for word in question_text.split() if len(word) > 3)
    common_concepts = summary_words.intersection(question_words)

    # Also check for partial word matches and related concepts
    has_semantic_connection = len(common_concepts) >= 1

    # Additional check for related concepts (basic stemming)
    if not has_semantic_connection:
        for summary_word in summary_words:
            for question_word in question_words:
                if (summary_word in question_word or question_word in summary_word) and len(summary_word) > 4:
                    has_semantic_connection = True
                    break
            if has_semantic_connection:
                break

    if not has_semantic_connection:
        logger.error(f"Question lacks semantic alignment with meaning summary. Summary words: {summary_words}, Question words: {question_words}")
        return False

    # Check for generic or repetitive content
    generic_phrases = ['generic', 'apply the concept', 'broadly applicable', 'in general']
    for field in ['CONTEXT', 'question', 'EXPECTED_APPROACH', 'MEANING_SUMMARY']:
        if any(phrase in question_data.get(field, '').lower() for phrase in generic_phrases):
            logger.error(f"{field} contains generic or repetitive language")
            return False

    # Check language consistency
    if language == "vietnamese" and "imagine" in question_text.lower():
        logger.error("Inconsistent language detected: English phrases in Vietnamese response")
        return False
    if language == "english" and any(char in question_text for char in 'àáạảãâầấậẩẫăằắặẳẵ'):
        logger.error("Inconsistent language detected: Vietnamese characters in English response")
        return False

    return True

def generate_comprehensive_question(atom_content: str, note_content: str, difficulty_level: str, language: str = None) -> dict:
    """Generate high-quality Level 3 question based on semantic understanding"""
    if not atom_content.strip():
        logger.error("No atom content provided")
        raise ValueError("No atom content provided")

    if not OPENAI_API_KEY:
        logger.error("OpenAI API key not found")
        raise ValueError("OpenAI API key not found")

    if not language:
        language = detect_language(atom_content)

    # Create comprehensive prompt
    prompt = create_comprehensive_prompt(atom_content, note_content, difficulty_level, language)

    # OpenAI API call with retry logic
    headers = {
        'Authorization': f'Bearer {OPENAI_API_KEY}',
        'Content-Type': 'application/json'
    }

    payload = {
        'model': 'gpt-3.5-turbo',
        'messages': [
            {
                'role': 'system',
                'content': f'You are a top-tier educational question designer. Create high-quality Level 3 application questions based on the semantic meaning of the provided content. Always return ONLY valid JSON format with all required fields: MEANING_SUMMARY (30-200 characters), CONTEXT, question, hints, EXPECTED_APPROACH, and EVALUATION_POINTS. CRITICAL: NO trailing commas in JSON, use proper double quotes, keep MEANING_SUMMARY concise. Ensure questions are creative, practical, and tightly aligned with the core meaning. Use {language} exclusively.'
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'temperature': 0.3,
        'max_tokens': 1500 if language == "vietnamese" else 2000,  # Optimize for Vietnamese
        'top_p': 0.8
    }

    max_retries = 2
    for attempt in range(max_retries):
        try:
            logger.info(f"Generating high-quality Level 3 question (Attempt {attempt + 1}) for {language} content")
            response = requests.post(
                'https://api.openai.com/v1/chat/completions',
                headers=headers,
                json=payload,
                timeout=30
            )

            if response.status_code != 200:
                logger.error(f"OpenAI API error: {response.status_code} - {response.text}")
                raise ValueError(f"OpenAI API error: {response.status_code} - {response.text}")

            result = response.json()

            # Validate OpenAI response structure
            if 'choices' not in result or not result['choices']:
                logger.error("Invalid OpenAI response: no choices found")
                raise ValueError("Invalid OpenAI response: no choices found")

            if 'message' not in result['choices'][0] or 'content' not in result['choices'][0]['message']:
                logger.error("Invalid OpenAI response: no content found")
                raise ValueError("Invalid OpenAI response: no content found")

            content_text = result['choices'][0]['message']['content'].strip()

            if not content_text:
                logger.error("Empty response from OpenAI")
                raise ValueError("Empty response from OpenAI")

            # Parse JSON response
            question_data = parse_json_response(content_text)
            if not question_data:
                logger.error("Failed to parse valid JSON from OpenAI response")
                raise ValueError("Failed to parse valid JSON from OpenAI response")

            # Validate response
            if not validate_comprehensive_response(question_data, atom_content, difficulty_level, language):
                logger.error("Generated question failed validation")
                raise ValueError("Generated question failed validation")

            # Retry for language inconsistency
            if language == "vietnamese" and "imagine" in (question_data.get('CONTEXT', '') + question_data.get('question', '')).lower():
                logger.info("Retrying due to language inconsistency")
                payload['messages'][0]['content'] += " Ensure all response content is in Vietnamese, with no English phrases."
                payload['temperature'] = max(0.1, payload['temperature'] - 0.1)
                continue

            logger.info("Successfully generated high-quality Level 3 question")
            return question_data

        except Exception as e:
            logger.warning(f"Attempt {attempt + 1} failed: {str(e)}")
            if attempt == max_retries - 1:
                logger.error(f"Error generating question after {max_retries} attempts: {str(e)}")
                raise ValueError(f"Error generating question after {max_retries} attempts: {str(e)}")
            # Adjust payload for retry
            payload['temperature'] = max(0.1, payload['temperature'] - 0.1)
            payload['messages'][0]['content'] += " CRITICAL: Ensure response is valid JSON with NO trailing commas, NO extra text, NO markdown. Use proper double quotes for all strings and keys."

def lambda_handler(event, context):
    """Advanced Lambda handler for high-quality Level 3 question generation based on semantic understanding"""
    try:
        logger.info("🚀 High-Quality Level 3 Question Generation - Processing request")
        logger.info(f"Received event: {json.dumps(event)}")

        # Parse request body (handle both direct invocation and API Gateway)
        body = None
        if isinstance(event.get('body'), str):
            # API Gateway HTTP API v2 format
            try:
                body = json.loads(event['body'])
                logger.info("Parsed body from API Gateway HTTP API v2 format")
            except json.JSONDecodeError as e:
                logger.error(f"Failed to parse JSON body: {e}")
                raise ValueError(f"Invalid JSON in request body: {e}")
        elif event.get('body') is not None:
            # Direct invocation with body object
            body = event['body']
            logger.info("Using body from direct invocation")
        else:
            # Direct invocation with parameters at root level
            body = event
            logger.info("Using event as body (direct invocation)")

        logger.info(f"Parsed body: {json.dumps(body) if body else 'None'}")

        # Extract input parameters
        atom_content = body.get('atomContent', '') or body.get('content', '')
        note_content = body.get('noteContent', '')
        difficulty_level = body.get('difficultyLevel', 'medium').strip() or 'medium'
        question_type = body.get('questionType', 'application')

        logger.info(f"Extracted parameters - atomContent: '{atom_content[:100]}...', noteContent: '{note_content[:50]}...', difficultyLevel: '{difficulty_level}', questionType: '{question_type}'")

        if not atom_content.strip():
            logger.error("No atom content provided")
            raise ValueError("No atom content provided")

        logger.info(f"Processing: atom ({len(atom_content)} chars), note ({len(note_content)} chars), difficulty: {difficulty_level}, type: {question_type}")

        # Detect language
        language = detect_language(atom_content)
        logger.info(f"Detected language: {language}")

        # Generate comprehensive question
        question_data = generate_comprehensive_question(atom_content, note_content, difficulty_level, language)

        # Build response structure
        response_data = {
            "meaningSummary": question_data.get('MEANING_SUMMARY', ''),
            "scenario": question_data.get('CONTEXT', ''),
            "question": question_data.get('question', ''),
            "hints": question_data.get('hints', []),
            "expectedApproach": question_data.get('EXPECTED_APPROACH', ''),
            "evaluationPoints": question_data.get('EVALUATION_POINTS', [])
        }

        logger.info("✅ Successfully generated high-quality Level 3 question")

        # Return API Gateway compatible response
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps(response_data)
        }

    except Exception as e:
        logger.error(f"❌ Error in lambda_handler: {str(e)}")

        # Return API Gateway compatible error response
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps({'error': f"Error generating question: {str(e)}"})
        }