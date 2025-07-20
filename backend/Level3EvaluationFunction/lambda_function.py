# Updated: 2025-07-20 - Fixed Python 3.13 compatibility
import json
import logging
import os
import re
import unicodedata

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

def detect_language(text: str) -> str:
    if not text:
        return "unknown"
    
    vietnamese_chars = re.findall(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]', text)
    vietnamese_ratio = len(vietnamese_chars) / len(text) if text else 0
    
    vietnamese_words = re.findall(r'\b(?:là|của|và|với|trong|cho|từ|có|được|này|đó|một|các|những|khi|nếu|để|về|theo|như|sẽ|đã|đang|bị|phải|cần|nên|có thể|không|chỉ|cũng|rất|nhiều|ít|học|máy|tính|dữ|liệu|thuật|toán|mạng|neural|trí|tuệ|nhân|tạo)\b', text.lower())
    vietnamese_word_ratio = len(vietnamese_words) / len(text.split()) if text.split() else 0
    
    if vietnamese_ratio > 0.02 or vietnamese_word_ratio > 0.15:
        return "vietnamese"
    elif vietnamese_ratio > 0.01 or vietnamese_word_ratio > 0.05:
        return "mixed"
    else:
        return "english"

def normalize_vietnamese_text(text: str) -> str:
    if not text:
        return text
    
    text = unicodedata.normalize('NFC', text)
    text = re.sub(r'\n\s*\n\s*\n+', '\n\n', text)
    text = re.sub(r'(?<!\n) +', ' ', text)
    text = re.sub(r' +(?=\n)', '', text)
    
    return text.strip()

def evaluate_with_intelligent_analysis(scenario, primary_question, hints, difficulty_level,
                                     user_response, atom_content, context, expected_answer, key_concepts, language="english"):
    
    word_count = len(user_response.split())
    base_score = min(word_count * 2, 60)
    
    concept_score = 0
    if key_concepts:
        for concept in key_concepts:
            if concept.lower() in user_response.lower():
                concept_score += 10
    
    final_score = min(base_score + concept_score, 100)
    
    if language == "vietnamese":
        if final_score >= 80:
            feedback = "Xuất sắc! Câu trả lời của bạn thể hiện sự hiểu biết sâu sắc."
            detailed_feedback = "Bạn đã thể hiện khả năng phân tích tốt và đưa ra giải pháp hợp lý."
            correct_aspects = ["Thể hiện hiểu biết tốt về vấn đề", "Đưa ra giải pháp hợp lý"]
            improvements = ["Có thể bổ sung thêm ví dụ cụ thể để minh họa"]
        elif final_score >= 60:
            feedback = "Tốt! Câu trả lời cho thấy bạn đã nắm vững các khái niệm cơ bản."
            detailed_feedback = "Bạn có hiểu biết tốt về chủ đề nhưng có thể phát triển thêm về độ sâu phân tích."
            correct_aspects = ["Nắm vững khái niệm cơ bản", "Trình bày có logic"]
            improvements = ["Phân tích sâu hơn về các khía cạnh của vấn đề", "Đưa ra nhiều giải pháp thay thế"]
        else:
            feedback = "Cần cải thiện. Hãy tập trung vào việc phân tích sâu hơn."
            detailed_feedback = "Câu trả lời cần được mở rộng với nhiều chi tiết và ví dụ cụ thể hơn."
            correct_aspects = ["Có nỗ lực trả lời câu hỏi"]
            improvements = ["Nghiên cứu thêm về chủ đề", "Cung cấp ví dụ cụ thể", "Phân tích chi tiết hơn"]
    else:
        if final_score >= 80:
            feedback = "Excellent! Your response demonstrates deep understanding."
            detailed_feedback = "You showed good analytical skills and provided reasonable solutions."
            correct_aspects = ["Shows good understanding of the problem", "Provides reasonable solutions"]
            improvements = ["Could add more specific examples for illustration"]
        elif final_score >= 60:
            feedback = "Good! Your response shows you grasp the basic concepts."
            detailed_feedback = "You have good understanding but could develop more analytical depth."
            correct_aspects = ["Grasps basic concepts", "Logical presentation"]
            improvements = ["Analyze different aspects more deeply", "Provide alternative solutions"]
        else:
            feedback = "Needs improvement. Focus on deeper analysis."
            detailed_feedback = "Your response needs expansion with more details and specific examples."
            correct_aspects = ["Made an effort to answer the question"]
            improvements = ["Study the topic more thoroughly", "Provide specific examples", "Analyze in more detail"]
    
    return {
        "score": final_score,
        "isCorrect": final_score >= 50,
        "feedback": feedback,
        "detailedFeedback": detailed_feedback,
        "conceptualUnderstanding": min(final_score + 5, 100),
        "appliedThinking": final_score,
        "depthAndQuality": max(final_score - 10, 0),
        "communication": min(final_score + 10, 100),
        "correctAspects": correct_aspects,
        "incorrectAspects": [],
        "missingAspects": ["More detailed analysis needed"] if final_score < 70 else [],
        "improvements": improvements,
        "nextAction": "continue" if final_score >= 50 else "retry"
    }

def lambda_handler(event, context):
    try:
        if isinstance(event.get('body'), str):
            request_data = json.loads(event['body'])
        else:
            request_data = event.get('body', {})
        
        question_data = request_data.get('questionData', {})
        user_response = request_data.get('userResponse', '')
        atom_content = request_data.get('atomContent', '')
        context = request_data.get('context', '')
        
        user_response = normalize_vietnamese_text(user_response)
        atom_content = normalize_vietnamese_text(atom_content)
        
        language = detect_language(user_response)
        logger.info(f"Detected language for Level 3 evaluation: {language}")
        
        scenario = question_data.get('scenario', '')
        primary_question = question_data.get('primaryQuestion', question_data.get('task', ''))
        hints = question_data.get('hints', [])
        difficulty_level = question_data.get('difficultyLevel', 'intermediate')
        expected_answer = question_data.get('expectedAnswer', '')
        key_concepts = question_data.get('keyConcepts', [])

        logger.info(f"Evaluating response: {len(user_response)} chars, difficulty: {difficulty_level}, language: {language}")
        
        evaluation_result = evaluate_with_intelligent_analysis(
            scenario=scenario,
            primary_question=primary_question,
            hints=hints,
            difficulty_level=difficulty_level,
            user_response=user_response,
            atom_content=atom_content,
            context=context,
            expected_answer=expected_answer,
            key_concepts=key_concepts,
            language=language
        )
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization'
            },
            'body': json.dumps(evaluation_result)
        }
        
    except Exception as e:
        logger.error(f"Error in Level 3 evaluation: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'error': 'InternalServerError',
                'message': f'Failed to evaluate response: {str(e)}'
            })
        }
