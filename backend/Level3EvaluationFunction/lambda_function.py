"""
High-Quality Evaluation Function for User Responses
Evaluates user responses based on EXPECTED_APPROACH and EVALUATION_POINTS using OpenAI
Returns error if OpenAI fails, with no fallback mechanism
"""
import json
import logging
import os
import re
import unicodedata
import boto3
from openai import OpenAI
from concurrent.futures import ThreadPoolExecutor
from sentence_transformers import SentenceTransformer, util

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Initialize OpenAI client
client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

# Initialize DynamoDB client
dynamodb = boto3.resource('dynamodb')

# Initialize NLP model for semantic similarity
nlp_model = SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')

def retrieve_evaluation_data(question_id):
    """
    Retrieve stored evaluation data for a question from DynamoDB
    """
    try:
        if not question_id:
            logger.warning("No question ID provided")
            return None

        table_name = os.environ.get('QUESTIONS_TABLE_NAME', 'Questions')
        table = dynamodb.Table(table_name)

        logger.info(f"Retrieving evaluation data for question ID: {question_id}")
        response = table.get_item(Key={'QuestionId': question_id})

        if 'Item' in response:
            item = response['Item']
            evaluation_data = item.get('EvaluationData')
            if evaluation_data:
                logger.info(f"Retrieved {len(evaluation_data.get('evaluation_points', []))} evaluation points")
                return {
                    'expected_approach': evaluation_data.get('ExpectedApproach', ''),
                    'evaluation_points': evaluation_data.get('EvaluationPoints', []),
                    'key_challenges': evaluation_data.get('KeyChallenges', []),
                    'real_world_relevance': evaluation_data.get('RealWorldRelevance', ''),
                    'context': evaluation_data.get('Context', ''),
                    'difficulty_level': evaluation_data.get('DifficultyLevel', ''),
                    'question_type': evaluation_data.get('QuestionType', 'application')
                }
            logger.info(f"No evaluation data for question ID: {question_id}")
            return None
        logger.warning(f"Question not found: {question_id}")
        return None

    except Exception as e:
        logger.error(f"Error retrieving evaluation data: {str(e)}")
        return None

def detect_language(text: str) -> str:
    """
    Detect language of the input text (Vietnamese, English, or mixed)
    """
    if not text:
        return "english"
    
    vietnamese_chars = re.findall(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]', text)
    vietnamese_ratio = len(vietnamese_chars) / len(text) if text else 0
    
    vietnamese_words = re.findall(r'\b(?:là|của|và|với|trong|cho|từ|có|được|này|đó|một|các|những)\b', text.lower())
    vietnamese_word_ratio = len(vietnamese_words) / len(text.split()) if text.split() else 0
    
    if vietnamese_ratio > 0.02 or vietnamese_word_ratio > 0.15:
        return "vietnamese"
    elif vietnamese_ratio > 0.01 or vietnamese_word_ratio > 0.05:
        return "mixed"
    return "english"

def normalize_vietnamese_text(text: str) -> str:
    """
    Normalize text to handle Vietnamese characters and remove excessive whitespace
    """
    if not text:
        return text
    text = unicodedata.normalize('NFC', text)
    text = re.sub(r'\n\s*\n\s*\n+', '\n\n', text)
    text = re.sub(r'(?<!\n) +', ' ', text)
    text = re.sub(r' +(?=\n)', '', text)
    return text.strip()

def create_evaluation_criteria_section(evaluation_data, language):
    """
    Create a section with specific evaluation criteria
    """
    if not evaluation_data:
        return "Không có tiêu chí đánh giá cụ thể." if language == "vietnamese" else "No specific evaluation criteria available."

    if language == "vietnamese":
        criteria_text = "**PHƯƠNG PHÁP TIẾP CẬN MONG ĐỢI:**\n"
        if evaluation_data.get('expected_approach'):
            criteria_text += f"{evaluation_data['expected_approach']}\n\n"
        if evaluation_data.get('evaluation_points'):
            criteria_text += "**CÁC ĐIỂM ĐÁNH GIÁ CỤ THỂ:**\n"
            for i, point in enumerate(evaluation_data['evaluation_points'], 1):
                criteria_text += f"{i}. {point}\n"
            criteria_text += "\n"
        if evaluation_data.get('key_challenges'):
            criteria_text += "**CÁC THÁCH THỨC CHÍNH:**\n"
            for i, challenge in enumerate(evaluation_data['key_challenges'], 1):
                criteria_text += f"{i}. {challenge}\n"
            criteria_text += "\n"
        if evaluation_data.get('real_world_relevance'):
            criteria_text += f"**Ý NGHĨA THỰC TẾ:** {evaluation_data['real_world_relevance']}\n"
        return criteria_text
    else:
        criteria_text = "**EXPECTED APPROACH:**\n"
        if evaluation_data.get('expected_approach'):
            criteria_text += f"{evaluation_data['expected_approach']}\n\n"
        if evaluation_data.get('evaluation_points'):
            criteria_text += "**SPECIFIC EVALUATION POINTS:**\n"
            for i, point in enumerate(evaluation_data['evaluation_points'], 1):
                criteria_text += f"{i}. {point}\n"
            criteria_text += "\n"
        if evaluation_data.get('key_challenges'):
            criteria_text += "**KEY CHALLENGES:**\n"
            for i, challenge in enumerate(evaluation_data['key_challenges'], 1):
                criteria_text += f"{i}. {challenge}\n"
            criteria_text += "\n"
        if evaluation_data.get('real_world_relevance'):
            criteria_text += f"**REAL-WORLD RELEVANCE:** {evaluation_data['real_world_relevance']}\n"
        return criteria_text

def create_evaluation_prompt(scenario, primary_question, hints, difficulty_level, user_response, atom_content,
                           context, expected_answer, key_concepts, language, evaluation_data=None):
    """
    Create a detailed prompt for OpenAI to evaluate the user's response
    """
    if language == "vietnamese":
        prompt = f"""
Bạn là một chuyên gia đánh giá giáo dục cao cấp với 15+ năm kinh nghiệm, chuyên về phân tích sâu và phản hồi xây dựng chất lượng cao. Hãy đánh giá câu trả lời của học viên theo phong cách của một mentor giàu kinh nghiệm - chi tiết, cụ thể, và thực sự hữu ích.

## THÔNG TIN BÀI TẬP:
**Kịch bản/Ngữ cảnh:** {scenario}
**Câu hỏi chính:** {primary_question}
**Gợi ý (nếu có):** {', '.join(hints) if hints else 'Không có gợi ý'}
**Độ khó:** {difficulty_level}
**Nội dung tham khảo:** {atom_content}
**Bối cảnh bổ sung:** {context}
**Các khái niệm chính cần có:** {', '.join(key_concepts) if key_concepts else 'Không có'}
**Câu trả lời mẫu (tham khảo):** {expected_answer}

## TIÊU CHÍ ĐÁNH GIÁ CỤ THỂ:
{create_evaluation_criteria_section(evaluation_data, language)}

## CÂU TRẢ LỜI CỦA HỌC VIÊN:
{user_response}

## HƯỚNG DẪN ĐÁNH GIÁ:
- **Cụ thể và sâu sắc**: Giải thích tại sao và như thế nào, tránh chung chung.
- **Đa chiều**: Đánh giá hiểu biết khái niệm, tư duy ứng dụng, chiều sâu, và kỹ năng truyền đạt.
- **Gợi ý cải thiện cụ thể**: Đưa ra các bước hành động rõ ràng.
- **Khuyến khích phát triển**: Tập trung vào tiềm năng và hướng phát triển.
- **Cân bằng**: Ghi nhận điểm mạnh và chỉ ra điểm cần cải thiện một cách xây dựng.

### TIÊU CHÍ ĐÁNH GIÁ CHI TIẾT:
1. **Hiểu biết khái niệm**: Có hiểu đúng bản chất vấn đề? Có nhầm lẫn lý thuyết?
2. **Tư duy ứng dụng**: Có áp dụng kiến thức vào tình huống cụ thể? Có thực tiễn?
3. **Chiều sâu và chất lượng**: Phân tích có sâu sắc? Có sáng tạo?
4. **Kỹ năng truyền đạt**: Cấu trúc có logic? Ngôn ngữ có rõ ràng?

### QUY TẮC CHẤM ĐIỂM:
- **90-100**: Xuất sắc - Tư duy chuyên sâu, phân tích toàn diện.
- **80-89**: Tốt - Nắm vững kiến thức, phân tích hợp lý.
- **70-79**: Khá - Hiểu cơ bản, phân tích chưa sâu.
- **60-69**: Trung bình khá - Hiểu một phần, cần bổ sung.
- **50-59**: Đạt - Hiểu cơ bản, thiếu chi tiết.
- **Dưới 50**: Chưa đạt - Thiếu hiểu biết hoặc sai lệch.

### YÊU CẦU OUTPUT:
Trả về JSON thuần, đảm bảo các trường sau có nội dung cụ thể và liên quan đến tiêu chí đánh giá:
{{
    "score": [0-100],
    "isCorrect": [true nếu >=50, false nếu <50],
    "feedback": "[Nhận xét tổng quan tích cực, dài tối thiểu 20 ký tự]",
    "detailedFeedback": "[Phân tích chi tiết 3-4 câu, dài tối thiểu 100 ký tự: điểm mạnh + cách cải thiện + khuyến khích]",
    "conceptualUnderstanding": [0-100],
    "appliedThinking": [0-100],
    "depthAndQuality": [0-100],
    "communication": [0-100],
    "correctAspects": ["Điểm mạnh 1 (tối thiểu 20 ký tự)", "Điểm mạnh 2 (tối thiểu 20 ký tự)", "Điểm mạnh 3 (tối thiểu 20 ký tự)"],
    "incorrectAspects": ["Lỗi 1 (tối thiểu 20 ký tự)", "Lỗi 2 (tối thiểu 20 ký tự)"],
    "missingAspects": ["Khía cạnh còn thiếu 1 (tối thiểu 20 ký tự)", "Khía cạnh còn thiếu 2 (tối thiểu 20 ký tự)"],
    "improvements": ["Cải thiện 1 với cách làm (tối thiểu 20 ký tự)", "Cải thiện 2 với cách làm (tối thiểu 20 ký tự)", "Cải thiện 3 với cách làm (tối thiểu 20 ký tự)"],
    "nextAction": "continue" hoặc "retry"
}}
"""
    else:
        prompt = f"""
You are a senior educational expert with 15+ years of experience, specializing in deep analysis and high-quality constructive feedback. Evaluate the student's response as an experienced mentor - detailed, specific, and truly helpful.

## ASSIGNMENT INFORMATION:
**Scenario/Context:** {scenario}
**Main Question:** {primary_question}
**Hints (if provided):** {', '.join(hints) if hints else 'No hints provided'}
**Difficulty Level:** {difficulty_level}
**Reference Content:** {atom_content}
**Additional Context:** {context}
**Key Concepts Required:** {', '.join(key_concepts) if key_concepts else 'None specified'}
**Sample Answer (Reference):** {expected_answer}

## SPECIFIC EVALUATION CRITERIA:
{create_evaluation_criteria_section(evaluation_data, language)}

## STUDENT'S RESPONSE:
{user_response}

## EVALUATION GUIDELINES:
- **Specific and deep**: Explain why and how, avoid generic comments.
- **Multi-dimensional**: Assess conceptual understanding, applied thinking, depth, and communication skills.
- **Specific improvement suggestions**: Provide clear actionable steps.
- **Encourage development**: Focus on potential and growth directions.
- **Balanced**: Acknowledge strengths and suggest improvements constructively.

### DETAILED EVALUATION CRITERIA:
1. **Conceptual Understanding**: Correct understanding of concepts? Any theoretical errors?
2. **Applied Thinking**: Applies knowledge to specific situations? Practical and feasible?
3. **Depth and Quality**: Insightful analysis? Creative approach?
4. **Communication Skills**: Logical structure? Clear language?

### SCORING GUIDELINES:
- **90-100**: Excellent - Deep, comprehensive analysis.
- **80-89**: Good - Solid knowledge, reasonable analysis.
- **70-79**: Fair - Basic understanding, lacks depth.
- **60-69**: Average - Partial understanding, needs supplementation.
- **50-59**: Pass - Basic understanding, lacks detail.
- **Below 50**: Fail - Lacks understanding or serious errors.

### OUTPUT REQUIREMENTS:
Return pure JSON, ensuring all fields are specific and relevant to evaluation criteria:
{{
    "score": [0-100],
    "isCorrect": [true if >=50, false if <50],
    "feedback": "[Positive overall assessment, minimum 20 characters]",
    "detailedFeedback": "[Detailed 3-4 sentence analysis, minimum 100 characters: strengths + improvements + encouragement]",
    "conceptualUnderstanding": [0-100],
    "appliedThinking": [0-100],
    "depthAndQuality": [0-100],
    "communication": [0-100],
    "correctAspects": ["Strength 1 (minimum 20 characters)", "Strength 2 (minimum 20 characters)", "Strength 3 (minimum 20 characters)"],
    "incorrectAspects": ["Error 1 (minimum 20 characters)", "Error 2 (minimum 20 characters)"],
    "missingAspects": ["Missing aspect 1 (minimum 20 characters)", "Missing aspect 2 (minimum 20 characters)"],
    "improvements": ["Improvement 1 with method (minimum 20 characters)", "Improvement 2 with method (minimum 20 characters)", "Improvement 3 with method (minimum 20 characters)"],
    "nextAction": "continue" or "retry"
}}
"""
    return prompt

def validate_feedback_content(feedback, evaluation_data):
    """
    Validate if feedback references evaluation points or expected approach
    """
    if not evaluation_data:
        return True
    eval_points = evaluation_data.get('evaluation_points', [])
    expected_approach = evaluation_data.get('expected_approach', '')
    feedback_text = feedback.lower()
    return any(point.lower() in feedback_text for point in eval_points) or expected_approach.lower() in feedback_text

def evaluate_with_openai(scenario, primary_question, hints, difficulty_level,
                        user_response, atom_content, context, expected_answer,
                        key_concepts, language="english", evaluation_data=None):
    """
    Evaluate user response using OpenAI with retry logic
    """
    if not os.environ.get("OPENAI_API_KEY"):
        logger.error("OpenAI API key not found")
        raise Exception("OpenAI API key not configured")
    
    try:
        prompt = create_evaluation_prompt(
            scenario, primary_question, hints, difficulty_level, user_response, atom_content,
            context, expected_answer, key_concepts, language, evaluation_data
        )
        
        logger.info("Calling OpenAI for evaluation...")
        max_retries = 2
        temperature = 0.3
        
        for attempt in range(max_retries):
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": "You are a world-class educational mentor. Provide deep, specific, constructive, and motivating evaluations in valid JSON."},
                    {"role": "user", "content": prompt}
                ],
                temperature=temperature,
                max_tokens=1200,  # Reduced for efficiency
                response_format={"type": "json_object"}
            )
            
            result_text = response.choices[0].message.content
            logger.debug(f"OpenAI response: {result_text[:500]}...")
            
            result = json.loads(result_text)
            
            # Validate required fields
            required_fields = {
                'score': 50,
                'isCorrect': True,
                'feedback': 'Response evaluated with care',
                'detailedFeedback': 'Comprehensive feedback provided',
                'conceptualUnderstanding': 50,
                'appliedThinking': 50,
                'depthAndQuality': 50,
                'communication': 50,
                'correctAspects': [],
                'incorrectAspects': [],
                'missingAspects': [],
                'improvements': [],
                'nextAction': 'continue'
            }
            
            for field, default_value in required_fields.items():
                if field not in result:
                    logger.warning(f"Missing field: {field}")
                    result[field] = default_value
            
            # Validate feedback content
            if not validate_feedback_content(result.get('detailedFeedback', ''), evaluation_data):
                logger.warning(f"Feedback does not reference evaluation criteria, retrying (attempt {attempt + 1})")
                temperature = max(0.1, temperature - 0.1)
                continue
            
            # Validate field lengths
            for field in ['correctAspects', 'incorrectAspects', 'missingAspects', 'improvements']:
                for item in result.get(field, []):
                    if len(item) < 20:
                        logger.warning(f"Field {field} contains item too short: {item}")
                        raise ValueError(f"Invalid feedback: {field} items must be at least 20 characters")
            
            # Check semantic similarity
            if evaluation_data and evaluation_data.get('expected_approach'):
                similarity = util.cos_sim(
                    nlp_model.encode(user_response),
                    nlp_model.encode(evaluation_data['expected_approach'])
                ).item()
                if similarity < 0.7:
                    result['score'] = int(result['score'] * 0.8)  # Penalize low similarity
                    result['missingAspects'].append("Response lacks alignment with expected approach (semantic similarity too low)")
            
            # Ensure feedback quality
            if len(result.get('feedback', '')) < 20:
                logger.warning("Feedback too short")
                raise ValueError("Feedback must be at least 20 characters")
            
            if len(result.get('detailedFeedback', '')) < 100:
                logger.warning("DetailedFeedback too short")
                raise ValueError("DetailedFeedback must be at least 100 characters")
            
            if len(result.get('correctAspects', [])) < 2:
                logger.warning("Too few correctAspects")
                raise ValueError("At least 2 correctAspects required")
            
            if len(result.get('improvements', [])) < 2:
                logger.warning("Too few improvements")
                raise ValueError("At least 2 improvements required")
            
            result['isCorrect'] = result.get('score', 50) >= 50
            result['nextAction'] = 'continue' if result['isCorrect'] else 'retry'
            
            logger.info(f"Evaluation completed. Score: {result.get('score')}, Pass: {result.get('isCorrect')}")
            return result
        
        logger.error("Failed to generate valid feedback after retries")
        raise ValueError("Failed to generate valid feedback after maximum retries")

    except json.JSONDecodeError as e:
        logger.error(f"JSON parsing error: {str(e)}")
        raise
    except Exception as e:
        logger.error(f"OpenAI evaluation error: {str(e)}")
        raise

def handle_mixed_language(user_response, language, atom_content):
    """
    Handle mixed language responses by translating to the primary language
    """
    if language == "mixed":
        target_language = detect_language(atom_content)
        prompt = f"Translate the following response to {target_language}:\n{user_response}"
        try:
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=1000
            )
            return response.choices[0].message.content, target_language
        except Exception as e:
            logger.error(f"Translation error for mixed language: {str(e)}")
            raise
    return user_response, language

def ensure_feedback_quality(evaluation_result, language):
    """
    Final quality check for evaluation results
    """
    score = evaluation_result.get('score', 50)

    # Ensure scores are consistent
    total_sub_scores = (
        evaluation_result.get('conceptualUnderstanding', 50) +
        evaluation_result.get('appliedThinking', 50) +
        evaluation_result.get('depthAndQuality', 50) +
        evaluation_result.get('communication', 50)
    ) / 4

    if abs(score - total_sub_scores) > 15:
        evaluation_result['score'] = int((score + total_sub_scores) / 2)
        evaluation_result['isCorrect'] = evaluation_result['score'] >= 50

    # Add missing aspects if score is below 80
    if score < 80 and len(evaluation_result.get('missingAspects', [])) == 0:
        if language == "vietnamese":
            evaluation_result['missingAspects'] = [
                "Cần thêm ví dụ cụ thể để minh họa ý tưởng",
                "Phân tích thêm các khía cạnh khác của vấn đề",
                "Kết nối với kiến thức liên quan khác để tăng chiều sâu"
            ]
        else:
            evaluation_result['missingAspects'] = [
                "Need specific examples to illustrate ideas",
                "Analyze other aspects of the issue in more depth",
                "Connect with related knowledge to enhance depth"
            ]

    return evaluation_result

def lambda_handler(event, context):
    """
    AWS Lambda handler for evaluating user responses
    Supports batch processing with multithreading
    """
    try:
        # Parse request data
        if isinstance(event.get('body'), str):
            request_data = json.loads(event['body'])
        else:
            request_data = event.get('body', event)
        
        responses = request_data.get('responses', [request_data])
        if isinstance(responses, dict):
            responses = [responses]
        
        def evaluate_single_response(data):
            question = data.get('question', '')
            atom_content = data.get('atomContent', '')
            note_content = data.get('noteContent', '')
            user_answer = data.get('userAnswer', data.get('userResponse', ''))
            expected_approach = data.get('expectedApproach', '')
            evaluation_points = data.get('evaluationPoints', [])
            question_id = data.get('questionId', '')
            hints = data.get('hints', [])
            
            # Normalize text
            user_answer = normalize_vietnamese_text(user_answer)
            atom_content = normalize_vietnamese_text(atom_content)
            
            # Detect language
            language = detect_language(user_answer) if user_answer else detect_language(atom_content)
            if language == "mixed":
                user_answer, language = handle_mixed_language(user_answer, language, atom_content)
            
            logger.info(f"Evaluating: question={len(question)} chars, answer={len(user_answer)} chars")
            
            # Retrieve evaluation data from DynamoDB if question_id is provided
            evaluation_data = retrieve_evaluation_data(question_id) if question_id else {
                'expected_approach': expected_approach,
                'evaluation_points': evaluation_points,
                'context': note_content,
                'difficulty_level': 'intermediate',
                'question_type': 'application',
                'hints': hints
            }
            
            # Evaluate using OpenAI
            result = evaluate_with_openai(
                scenario=note_content,
                primary_question=question,
                hints=hints,
                difficulty_level=evaluation_data.get('difficulty_level', 'intermediate'),
                user_response=user_answer,
                atom_content=atom_content,
                context=note_content,
                expected_answer=expected_approach,
                key_concepts=[],
                language=language,
                evaluation_data=evaluation_data
            )
            
            return ensure_feedback_quality(result, language)
        
        # Process responses in parallel
        with ThreadPoolExecutor(max_workers=4) as executor:
            results = list(executor.map(evaluate_single_response, responses))
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization'
            },
            'body': json.dumps(results, ensure_ascii=False)
        }

    except Exception as e:
        logger.error(f"Error in evaluation: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'error': 'InternalServerError',
                'message': f'Failed to evaluate response due to OpenAI error: {str(e)}'
            })
        }