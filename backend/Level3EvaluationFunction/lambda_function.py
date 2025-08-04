# Updated: 2025-07-20 - Enhanced OpenAI prompts for high-quality educational feedback
import json
import logging
import os
import re
import unicodedata
import boto3
from openai import OpenAI

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Initialize OpenAI client
# test

client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

# Initialize DynamoDB client for retrieving evaluation data
dynamodb = boto3.resource('dynamodb')

def retrieve_evaluation_data(question_id):
    """
    Retrieve stored evaluation data for a question from the database
    Returns the evaluation criteria that were generated during question creation
    """
    try:
        if not question_id:
            logger.warning("No question ID provided for evaluation data retrieval")
            return None

        # Try to get evaluation data from the questions table
        table_name = os.environ.get('QUESTIONS_TABLE_NAME', 'Questions')
        table = dynamodb.Table(table_name)

        logger.info(f"Retrieving evaluation data for question ID: {question_id}")

        response = table.get_item(Key={'QuestionId': question_id})

        if 'Item' in response:
            item = response['Item']
            evaluation_data = item.get('EvaluationData')

            if evaluation_data:
                logger.info(f"Retrieved evaluation data: {len(evaluation_data.get('evaluation_points', []))} evaluation points")
                return {
                    'expected_approach': evaluation_data.get('ExpectedApproach', ''),
                    'evaluation_points': evaluation_data.get('EvaluationPoints', []),
                    'key_challenges': evaluation_data.get('KeyChallenges', []),
                    'real_world_relevance': evaluation_data.get('RealWorldRelevance', ''),
                    'context': evaluation_data.get('Context', ''),
                    'difficulty_level': evaluation_data.get('DifficultyLevel', ''),
                    'question_type': evaluation_data.get('QuestionType', 'application')
                }
            else:
                logger.info(f"No evaluation data found for question ID: {question_id}")
                return None
        else:
            logger.warning(f"Question not found in database: {question_id}")
            return None

    except Exception as e:
        logger.error(f"Error retrieving evaluation data for question {question_id}: {str(e)}")
        return None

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

def create_evaluation_criteria_section(evaluation_data, language):
    """
    Create a section with specific evaluation criteria from the question generation process
    """
    if not evaluation_data:
        return "Không có tiêu chí đánh giá cụ thể từ quá trình tạo câu hỏi." if language == "vietnamese" else "No specific evaluation criteria available from question generation."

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
            criteria_text += "**CÁC THÁCH THỨC CHÍNH CẦN GIẢI QUYẾT:**\n"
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
            criteria_text += "**KEY CHALLENGES TO ADDRESS:**\n"
            for i, challenge in enumerate(evaluation_data['key_challenges'], 1):
                criteria_text += f"{i}. {challenge}\n"
            criteria_text += "\n"

        if evaluation_data.get('real_world_relevance'):
            criteria_text += f"**REAL-WORLD RELEVANCE:** {evaluation_data['real_world_relevance']}\n"

        return criteria_text

def create_evaluation_prompt(scenario, primary_question, user_response, atom_content,
                           context, expected_answer, key_concepts, language, difficulty_level,
                           evaluation_data=None):
    
    if language == "vietnamese":
        prompt = f"""
Bạn là một chuyên gia đánh giá giáo dục cao cấp với 15+ năm kinh nghiệm, chuyên về phân tích sâu và đưa ra phản hồi xây dựng chất lượng cao. Hãy đánh giá câu trả lời của học viên theo phong cách của một mentor kinh nghiệm - chi tiết, cụ thể, và thực sự hữu ích cho sự phát triển của học viên.

## THÔNG TIN BÀI TẬP:
**Kịch bản/Ngữ cảnh:** {scenario}
**Câu hỏi chính:** {primary_question}
**Độ khó:** {difficulty_level}
**Nội dung tham khảo:** {atom_content}
**Bối cảnh bổ sung:** {context}
**Các khái niệm chính cần có:** {', '.join(key_concepts) if key_concepts else 'Không có'}
**Câu trả lời mẫu (tham khảo):** {expected_answer}

## TIÊU CHÍ ĐÁNH GIÁ CỤ THỂ (từ quá trình tạo câu hỏi):
{create_evaluation_criteria_section(evaluation_data, language)}

## CÂU TRẢ LỜI CỦA HỌC VIÊN:
{user_response}

## HƯỚNG DẪN ĐÁNH GIÁ CHẤT LƯỢNG CAO:

### PHONG CÁCH PHẢN HỒI YÊU CẦU:
- **Cụ thể và có chiều sâu**: Không chỉ nói "tốt" hay "cần cải thiện" mà phải giải thích TẠI SAO và NHƯ THẾ NÀO
- **Phân tích đa chiều**: Xem xét cấu trúc, logic, độ sâu, tính ứng dụng, và kỹ năng trình bày
- **Gợi ý cải thiện cụ thể**: Đưa ra các bước hành động rõ ràng, không chung chung
- **Khuyến khích phát triển**: Tập trung vào tiềm năng và hướng phát triển
- **Cân bằng**: Ghi nhận điểm mạnh và chỉ ra điểm cần cải thiện một cách xây dựng

### TIÊU CHÍ ĐÁNH GIÁ CHI TIẾT:

1. **Hiểu biết khái niệm (conceptualUnderstanding)**:
   - Có hiểu đúng định nghĩa và bản chất của vấn đề?
   - Có thể hiện mối liên hệ giữa các khái niệm?
   - Có nhầm lẫn nào về mặt lý thuyết?

2. **Tư duy ứng dụng (appliedThinking)**:
   - Có áp dụng kiến thức vào tình huống cụ thể?
   - Có suy nghĩ về thực tiễn và khả thi?
   - Có đưa ra ví dụ hoặc minh họa phù hợp?

3. **Chiều sâu và chất lượng (depthAndQuality)**:
   - Mức độ phân tích có sâu sắc?
   - Có xem xét nhiều góc độ khác nhau?
   - Có sự sáng tạo trong cách tiếp cận?

4. **Kỹ năng truyền đạt (communication)**:
   - Cấu trúc có logic và dễ theo dõi?
   - Ngôn ngữ có rõ ràng và chính xác?
   - Có sử dụng các từ khóa chuyên môn phù hợp?

### QUY TẮC CHẤM ĐIỂM (Threshold: >=50 là đạt):
- **90-100**: Xuất sắc - Thể hiện tư duy chuyên sâu, phân tích toàn diện, có sáng tạo
- **80-89**: Tốt - Nắm vững kiến thức, phân tích hợp lý, trình bày rõ ràng
- **70-79**: Khá - Hiểu cơ bản đúng, có nỗ lực phân tích nhưng chưa đủ sâu
- **60-69**: Trung bình khá - Hiểu một phần, cần bổ sung nhưng có nền tảng
- **50-59**: Đạt - Hiểu cơ bản, đúng hướng nhưng thiếu chi tiết
- **Dưới 50**: Chưa đạt - Thiếu hiểu biết hoặc sai lệch nghiêm trọng

### VÍ DỤ PHẢN HỒI CHẤT LƯỢNG CAO:

**Ví dụ phản hồi cho điểm 85:**
```
"feedback": "Xuất sắc! Câu trả lời của bạn thể hiện sự hiểu biết sâu sắc và khả năng phân tích tốt.",
"detailedFeedback": "Bạn đã thể hiện tư duy chiến lược ấn tượng khi kết hợp thành công các kỹ thuật cổ đại với công nghệ hiện đại. Điểm mạnh nổi bật là cấu trúc 6 phần logic, từ triết lý thiết kế đến di sản bền vững, cho thấy tầm nhìn toàn diện. Việc đề xuất cụ thể như 3D printing với composite và kết hợp LiDAR với công cụ truyền thống thể hiện sự sáng tạo. Để nâng cao thêm, bạn có thể bổ sung timeline thực hiện và phân tích thách thức chi phí cụ thể hơn."
```

**Ví dụ phản hồi cho điểm 55:**
```
"feedback": "Đạt! Bạn đã nắm được ý tưởng cơ bản và có nỗ lực phân tích.",
"detailedFeedback": "Câu trả lời cho thấy bạn hiểu được khái niệm cơ bản về chủ đề. Bạn đã đề cập đến một số khía cạnh quan trọng nhưng còn thiếu chiều sâu phân tích. Để cải thiện, hãy mở rộng từng ý một cách cụ thể hơn, đưa ra ví dụ minh họa, và phân tích mối quan hệ giữa các yếu tố. Đây là nền tảng tốt để phát triển thành một phân tích toàn diện hơn."
```

### YÊU CẦU OUTPUT:
Hãy tạo ra một đánh giá thực sự hữu ích cho học viên, như một mentor giàu kinh nghiệm sẽ làm. Phản hồi phải:
- Cụ thể về những gì học viên đã làm tốt
- Rõ ràng về những gì cần cải thiện và cách cải thiện
- Khuyến khích và tạo động lực học tập
- Đưa ra roadmap phát triển kỹ năng

Trả về JSON format thuần:
{{
    "score": [0-100],
    "isCorrect": [true nếu >=50, false nếu <50],
    "feedback": "[Nhận xét tổng quan tích cực, nhấn mạnh điểm mạnh]",
    "detailedFeedback": "[Phân tích chi tiết 3-4 câu: điểm mạnh cụ thể + cách cải thiện cụ thể + khuyến khích phát triển]",
    "conceptualUnderstanding": [0-100],
    "appliedThinking": [0-100],
    "depthAndQuality": [0-100],
    "communication": [0-100],
    "correctAspects": ["Điểm mạnh cụ thể 1", "Điểm mạnh cụ thể 2", "Điểm mạnh cụ thể 3"],
    "incorrectAspects": ["Lỗi cụ thể 1", "Lỗi cụ thể 2"],
    "missingAspects": ["Khía cạnh còn thiếu 1", "Khía cạnh còn thiếu 2", "Khía cạnh còn thiếu 3"],
    "improvements": ["Cải thiện cụ thể 1 với cách làm", "Cải thiện cụ thể 2 với cách làm", "Cải thiện cụ thể 3 với cách làm"],
    "nextAction": "continue"
}}
"""
    else:
        prompt = f"""
You are a senior educational expert with 15+ years of experience, specializing in deep analysis and providing high-quality constructive feedback. Please evaluate the student's response in the style of an experienced mentor - detailed, specific, and truly helpful for the student's development.

## ASSIGNMENT INFORMATION:
**Scenario/Context:** {scenario}
**Main Question:** {primary_question}
**Difficulty Level:** {difficulty_level}
**Reference Content:** {atom_content}
**Additional Context:** {context}
**Key Concepts Required:** {', '.join(key_concepts) if key_concepts else 'None specified'}
**Sample Answer (Reference):** {expected_answer}

## SPECIFIC EVALUATION CRITERIA (from question generation process):
{create_evaluation_criteria_section(evaluation_data, language)}

## STUDENT'S RESPONSE:
{user_response}

## HIGH-QUALITY EVALUATION GUIDELINES:

### REQUIRED FEEDBACK STYLE:
- **Specific and deep**: Don't just say "good" or "needs improvement" - explain WHY and HOW
- **Multi-dimensional analysis**: Consider structure, logic, depth, application, and presentation skills
- **Specific improvement suggestions**: Provide clear actionable steps, not generic advice
- **Encourage development**: Focus on potential and growth directions
- **Balanced**: Acknowledge strengths while pointing out areas for improvement constructively

### DETAILED EVALUATION CRITERIA:

1. **Conceptual Understanding**:
   - Do they understand the definitions and nature of the problem correctly?
   - Can they show connections between concepts?
   - Are there any theoretical misconceptions?

2. **Applied Thinking**:
   - Do they apply knowledge to specific situations?
   - Do they consider practicality and feasibility?
   - Do they provide appropriate examples or illustrations?

3. **Depth and Quality**:
   - Is the analysis insightful?
   - Do they consider multiple perspectives?
   - Is there creativity in their approach?

4. **Communication Skills**:
   - Is the structure logical and easy to follow?
   - Is the language clear and accurate?
   - Do they use appropriate technical terminology?

### SCORING GUIDELINES (Threshold: >=50 is pass):
- **90-100**: Excellent - Deep specialized thinking, comprehensive analysis, creative
- **80-89**: Good - Solid knowledge grasp, reasonable analysis, clear presentation
- **70-79**: Fair - Basic understanding, some analysis but lacks depth
- **60-69**: Average - Partial understanding, needs supplementation but has foundation
- **50-59**: Pass - Basic understanding, correct direction but lacks detail
- **Below 50**: Fail - Lacks understanding or seriously incorrect

### HIGH-QUALITY FEEDBACK EXAMPLES:

**Example feedback for score 85:**
```
"feedback": "Excellent! Your response demonstrates deep understanding and strong analytical skills.",
"detailedFeedback": "You've shown impressive strategic thinking by successfully combining ancient techniques with modern technology. A standout strength is your logical 6-part structure, from design philosophy to sustainable legacy, showing comprehensive vision. Your specific proposals like 3D printing with composites and combining LiDAR with traditional tools demonstrate creativity. To enhance further, you could add implementation timelines and more specific cost challenge analysis."
```

**Example feedback for score 55:**
```
"feedback": "Pass! You've grasped the basic ideas and made an effort at analysis.",
"detailedFeedback": "Your response shows you understand the basic concepts of the topic. You've mentioned some important aspects but lack analytical depth. To improve, expand each point more specifically, provide illustrative examples, and analyze relationships between factors. This is a good foundation to develop into a more comprehensive analysis."
```

### OUTPUT REQUIREMENTS:
Create truly helpful evaluation for the student, as an experienced mentor would. Feedback must be:
- Specific about what the student did well
- Clear about what needs improvement and how to improve
- Encouraging and motivating for learning
- Provide a roadmap for skill development

Return pure JSON format:
{{
    "score": [0-100],
    "isCorrect": [true if >=50, false if <50],
    "feedback": "[Positive overall assessment emphasizing strengths]",
    "detailedFeedback": "[Detailed 3-4 sentence analysis: specific strengths + specific improvements + encouragement for development]",
    "conceptualUnderstanding": [0-100],
    "appliedThinking": [0-100],
    "depthAndQuality": [0-100],
    "communication": [0-100],
    "correctAspects": ["Specific strength 1", "Specific strength 2", "Specific strength 3"],
    "incorrectAspects": ["Specific error 1", "Specific error 2"],
    "missingAspects": ["Missing aspect 1", "Missing aspect 2", "Missing aspect 3"],
    "improvements": ["Specific improvement 1 with method", "Specific improvement 2 with method", "Specific improvement 3 with method"],
    "nextAction": "continue"
}}
"""
    
    return prompt

def evaluate_with_openai(scenario, primary_question, hints, difficulty_level,
                        user_response, atom_content, context, expected_answer,
                        key_concepts, language="english", evaluation_data=None):
    try:
        prompt = create_evaluation_prompt(
            scenario, primary_question, user_response, atom_content,
            context, expected_answer, key_concepts, language, difficulty_level,
            evaluation_data
        )
        
        logger.info("Calling OpenAI for high-quality evaluation...")
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {
                    "role": "system", 
                    "content": "You are a world-class educational mentor with exceptional analytical and communication skills. Your feedback transforms student learning. Always provide deep, specific, constructive, and motivating evaluations. Respond only with valid JSON."
                },
                {
                    "role": "user", 
                    "content": prompt
                }
            ],
            temperature=0.3,  # Balanced for creativity while maintaining consistency
            max_tokens=2500,  # More tokens for detailed feedback
            response_format={"type": "json_object"}
        )
        
        result_text = response.choices[0].message.content
        logger.info(f"OpenAI response length: {len(result_text)}")
        
        result = json.loads(result_text)
        
        # Enhanced validation with quality checks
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
                logger.warning(f"Missing field in OpenAI response: {field}")
                result[field] = default_value
        
        # Ensure feedback quality standards
        if len(result.get('detailedFeedback', '')) < 100:
            logger.warning("DetailedFeedback seems too short, enhancing...")
            result['detailedFeedback'] = enhance_feedback_quality(result.get('detailedFeedback', ''), result.get('score', 50), language)
        
        # Ensure correctAspects has meaningful content
        if not result.get('correctAspects') or len(result.get('correctAspects', [])) < 2:
            result['correctAspects'] = generate_default_correct_aspects(result.get('score', 50), language)
        
        # Ensure improvements are actionable
        if not result.get('improvements') or len(result.get('improvements', [])) < 2:
            result['improvements'] = generate_default_improvements(result.get('score', 50), language)
        
        # Ensure isCorrect matches score
        result['isCorrect'] = result.get('score', 50) >= 50
        
        # Set appropriate next action
        result['nextAction'] = 'continue' if result.get('score', 50) >= 50 else 'retry'
        
        logger.info(f"High-quality evaluation completed. Score: {result.get('score')}, Pass: {result.get('isCorrect')}")
        return result
        
    except json.JSONDecodeError as e:
        logger.error(f"JSON parsing error from OpenAI response: {str(e)}")
        return evaluate_with_enhanced_fallback(user_response, key_concepts, language, primary_question)
    except Exception as e:
        logger.error(f"OpenAI evaluation error: {str(e)}")
        return evaluate_with_enhanced_fallback(user_response, key_concepts, language, primary_question)

def enhance_feedback_quality(original_feedback, score, language):
    """Enhance feedback if it's too generic"""
    if language == "vietnamese":
        if score >= 80:
            return f"{original_feedback} Bạn đã thể hiện tư duy phân tích tốt và khả năng tổng hợp thông tin hiệu quả. Hãy tiếp tục phát triển độ sâu trong phân tích và bổ sung thêm ví dụ thực tế để làm cho câu trả lời thêm thuyết phục."
        elif score >= 60:
            return f"{original_feedback} Bạn có nền tảng kiến thức tốt và hướng tiếp cận đúng. Để nâng cao chất lượng, hãy mở rộng phân tích cho từng điểm và kết nối các ý tưởng với nhau một cách chặt chẽ hơn."
        elif score >= 50:
            return f"{original_feedback} Bạn đã hiểu được ý chính của vấn đề. Bước tiếp theo là phát triển chiều sâu bằng cách nghiên cứu thêm các khía cạnh liên quan và thực hành trình bày ý tưởng một cách có cấu trúc."
        else:
            return f"{original_feedback} Hãy bắt đầu bằng việc tìm hiểu kỹ hơn các khái niệm cơ bản, sau đó thực hành phân tích từng bước một cách có hệ thống."
    else:
        if score >= 80:
            return f"{original_feedback} You've demonstrated strong analytical thinking and effective information synthesis. Continue developing depth in analysis and add more real-world examples to make your responses more compelling."
        elif score >= 60:
            return f"{original_feedback} You have a good knowledge foundation and correct approach. To improve quality, expand analysis for each point and connect ideas more coherently."
        elif score >= 50:
            return f"{original_feedback} You understand the main points of the issue. Next step is developing depth by researching related aspects and practicing structured idea presentation."
        else:
            return f"{original_feedback} Start by studying basic concepts more thoroughly, then practice systematic step-by-step analysis."

def generate_default_correct_aspects(score, language):
    """Generate meaningful correct aspects based on score"""
    if language == "vietnamese":
        if score >= 80:
            return ["Thể hiện tư duy phân tích sâu sắc", "Cấu trúc trả lời logic và rõ ràng", "Có khả năng tổng hợp thông tin hiệu quả"]
        elif score >= 60:
            return ["Nắm vững các khái niệm cơ bản", "Có nỗ lực phân tích vấn đề", "Trình bày có sự logic nhất định"]
        elif score >= 50:
            return ["Hiểu được ý chính của câu hỏi", "Có nỗ lực trả lời đầy đủ", "Thể hiện thái độ học tập tích cực"]
        else:
            return ["Có nỗ lực tham gia và trả lời", "Thể hiện sự quan tâm đến chủ đề"]
    else:
        if score >= 80:
            return ["Demonstrates deep analytical thinking", "Logical and clear response structure", "Effective information synthesis ability"]
        elif score >= 60:
            return ["Solid grasp of basic concepts", "Makes effort to analyze the problem", "Shows logical presentation"]
        elif score >= 50:
            return ["Understands the main question", "Makes effort to answer completely", "Shows positive learning attitude"]
        else:
            return ["Makes effort to participate and respond", "Shows interest in the topic"]

def generate_default_improvements(score, language):
    """Generate actionable improvements based on score"""
    if language == "vietnamese":
        if score >= 80:
            return ["Bổ sung thêm ví dụ cụ thể để minh họa", "Phân tích thêm các góc độ khác nhau của vấn đề", "Kết nối với các kiến thức liên quan khác"]
        elif score >= 60:
            return ["Mở rộng phân tích cho từng điểm chính", "Sử dụng ví dụ thực tế để làm rõ ý tưởng", "Cải thiện cách kết nối giữa các ý"]
        elif score >= 50:
            return ["Nghiên cứu thêm về các khái niệm cơ bản", "Thực hành cách tổ chức ý tưởng có cấu trúc", "Đọc thêm tài liệu liên quan để mở rộng hiểu biết"]
        else:
            return ["Ôn lại kiến thức nền tảng", "Thực hành trả lời câu hỏi từ dễ đến khó", "Tìm hiểu thêm về chủ đề từ các nguồn đáng tin cậy"]
    else:
        if score >= 80:
            return ["Add specific examples for illustration", "Analyze different perspectives of the issue", "Connect with other related knowledge"]
        elif score >= 60:
            return ["Expand analysis for each main point", "Use real examples to clarify ideas", "Improve connections between ideas"]
        elif score >= 50:
            return ["Study basic concepts more thoroughly", "Practice organizing ideas structurally", "Read more related materials to expand understanding"]
        else:
            return ["Review foundational knowledge", "Practice answering questions from easy to difficult", "Learn more about the topic from reliable sources"]

def evaluate_with_enhanced_fallback(user_response, key_concepts, language, primary_question=""):
    """Enhanced fallback evaluation with quality feedback"""
    word_count = len(user_response.split())
    base_score = min(word_count * 2, 60)
    
    concept_score = 0
    if key_concepts:
        for concept in key_concepts:
            if concept.lower() in user_response.lower():
                concept_score += 10
    
    final_score = min(base_score + concept_score, 100)
    
    # Generate quality feedback even in fallback
    if language == "vietnamese":
        if final_score >= 80:
            feedback = "Xuất sắc! Câu trả lời của bạn thể hiện sự hiểu biết sâu sắc và khả năng phân tích tốt."
            detailed_feedback = "Bạn đã thể hiện tư duy phân tích ấn tượng với cách tiếp cận có hệ thống. Điểm mạnh nổi bật là khả năng kết hợp các ý tưởng và trình bày logic. Để nâng cao thêm, hãy bổ sung ví dụ cụ thể và phân tích sâu hơn về các thách thức thực tế."
        elif final_score >= 60:
            feedback = "Tốt! Câu trả lời cho thấy bạn đã nắm vững các khái niệm cơ bản và có nỗ lực phân tích."
            detailed_feedback = "Bạn có nền tảng kiến thức vững chắc và hướng tiếp cận đúng đắn. Câu trả lời thể hiện sự hiểu biết tốt về chủ đề. Để phát triển thêm, hãy mở rộng phân tích cho từng điểm và kết nối các ý tưởng chặt chẽ hơn."
        elif final_score >= 50:
            feedback = "Đạt! Bạn đã hiểu được ý chính và có nỗ lực trả lời đầy đủ."
            detailed_feedback = "Câu trả lời cho thấy bạn nắm được khái niệm cơ bản và có thái độ học tập tích cực. Đây là nền tảng tốt để phát triển. Bước tiếp theo là nghiên cứu sâu hơn và thực hành cách trình bày ý tưởng có cấu trúc."
        else:
            feedback = "Chưa đạt. Hãy nghiên cứu thêm và phát triển khả năng phân tích."
            detailed_feedback = "Bạn có nỗ lực tham gia nhưng cần củng cố kiến thức nền tảng. Hãy bắt đầu với việc tìm hiểu các khái niệm cơ bản, sau đó thực hành phân tích từng bước một cách có hệ thống."
    else:
        if final_score >= 80:
            feedback = "Excellent! Your response demonstrates deep understanding and strong analytical skills."
            detailed_feedback = "You've shown impressive analytical thinking with a systematic approach. A standout strength is your ability to combine ideas and present them logically. To enhance further, add specific examples and deeper analysis of practical challenges."
        elif final_score >= 60:
            feedback = "Good! Your response shows solid grasp of basic concepts and analytical effort."
            detailed_feedback = "You have a strong knowledge foundation and correct approach. Your response demonstrates good understanding of the topic. To develop further, expand analysis for each point and connect ideas more coherently."
        elif final_score >= 50:
            feedback = "Pass! You understand the main points and made effort to answer completely."
            detailed_feedback = "Your response shows you grasp basic concepts and have a positive learning attitude. This is a good foundation for development. Next step is deeper research and practicing structured idea presentation."
        else:
            feedback = "Not yet passing. Please study more and develop analytical skills."
            detailed_feedback = "You made effort to participate but need to strengthen foundational knowledge. Start by understanding basic concepts, then practice systematic step-by-step analysis."
    
    return {
        "score": final_score,
        "isCorrect": final_score >= 50,
        "feedback": feedback,
        "detailedFeedback": detailed_feedback,
        "conceptualUnderstanding": min(final_score + 5, 100),
        "appliedThinking": final_score,
        "depthAndQuality": max(final_score - 10, 0),
        "communication": min(final_score + 10, 100),
        "correctAspects": generate_default_correct_aspects(final_score, language),
        "incorrectAspects": [],
        "missingAspects": ["More detailed analysis needed", "Additional examples required"] if final_score < 70 else ["Could add more examples"],
        "improvements": generate_default_improvements(final_score, language),
        "nextAction": "continue" if final_score >= 50 else "retry"
    }

def lambda_handler(event, context):
    try:
        # Parse request data
        if isinstance(event.get('body'), str):
            request_data = json.loads(event['body'])
        else:
            request_data = event.get('body', {})

        question_data = request_data.get('questionData', {})
        user_response = request_data.get('userResponse', '')
        atom_content = request_data.get('atomContent', '')
        context = request_data.get('context', '')

        # Normalize text
        user_response = normalize_vietnamese_text(user_response)
        atom_content = normalize_vietnamese_text(atom_content)

        # Detect language
        language = detect_language(user_response)
        logger.info(f"Detected language for high-quality evaluation: {language}")

        # Extract question data
        scenario = question_data.get('scenario', '')
        primary_question = question_data.get('primaryQuestion', question_data.get('task', ''))
        hints = question_data.get('hints', [])
        difficulty_level = question_data.get('difficultyLevel', 'intermediate')
        expected_answer = question_data.get('expectedAnswer', '')
        key_concepts = question_data.get('keyConcepts', [])
        question_id = question_data.get('questionId', request_data.get('questionId', ''))

        logger.info(f"Evaluating response for quality feedback: {len(user_response)} chars, difficulty: {difficulty_level}, language: {language}")

        # Retrieve evaluation data from question generation process
        evaluation_data = retrieve_evaluation_data(question_id)
        if evaluation_data:
            logger.info(f"Retrieved evaluation data for question {question_id}: {len(evaluation_data.get('evaluation_points', []))} evaluation points")
        else:
            logger.info(f"No evaluation data found for question {question_id}, using standard evaluation")

        # Check if OpenAI API key is available
        if os.environ.get("OPENAI_API_KEY"):
            # Use OpenAI for high-quality evaluation with retrieved evaluation data
            evaluation_result = evaluate_with_openai(
                scenario=scenario,
                primary_question=primary_question,
                hints=hints,
                difficulty_level=difficulty_level,
                user_response=user_response,
                atom_content=atom_content,
                context=context,
                expected_answer=expected_answer,
                key_concepts=key_concepts,
                language=language,
                evaluation_data=evaluation_data
            )
        else:
            logger.warning("OpenAI API key not found, using enhanced fallback evaluation")
            evaluation_result = evaluate_with_enhanced_fallback(user_response, key_concepts, language, primary_question)

        # Post-process to ensure quality standards
        evaluation_result = ensure_feedback_quality(evaluation_result, language)

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization'
            },
            'body': json.dumps(evaluation_result, ensure_ascii=False)
        }

    except Exception as e:
        logger.error(f"Error in high-quality evaluation: {str(e)}")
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

def ensure_feedback_quality(evaluation_result, language):
    """Final quality check and enhancement of evaluation results"""

    # Ensure feedback is encouraging and specific
    score = evaluation_result.get('score', 50)

    # Enhance feedback if too generic
    if len(evaluation_result.get('feedback', '')) < 20:
        if language == "vietnamese":
            if score >= 70:
                evaluation_result['feedback'] = "Tuyệt vời! Câu trả lời của bạn thể hiện hiểu biết tốt và khả năng phân tích."
            elif score >= 50:
                evaluation_result['feedback'] = "Đạt! Bạn đã nắm được các ý chính và có nỗ lực phân tích."
            else:
                evaluation_result['feedback'] = "Cần cải thiện. Hãy tập trung nghiên cứu thêm về chủ đề."
        else:
            if score >= 70:
                evaluation_result['feedback'] = "Great! Your response shows good understanding and analytical ability."
            elif score >= 50:
                evaluation_result['feedback'] = "Pass! You've grasped the main ideas and made analytical effort."
            else:
                evaluation_result['feedback'] = "Needs improvement. Please focus on studying the topic more thoroughly."

    # Ensure detailed feedback has adequate length and specificity
    if len(evaluation_result.get('detailedFeedback', '')) < 80:
        evaluation_result['detailedFeedback'] = enhance_feedback_quality(
            evaluation_result.get('detailedFeedback', ''), score, language
        )

    # Ensure at least 2 correct aspects
    if len(evaluation_result.get('correctAspects', [])) < 2:
        evaluation_result['correctAspects'] = generate_default_correct_aspects(score, language)

    # Ensure at least 2 improvements
    if len(evaluation_result.get('improvements', [])) < 2:
        evaluation_result['improvements'] = generate_default_improvements(score, language)

    # Add missing aspects if score is below 80
    if score < 80 and len(evaluation_result.get('missingAspects', [])) == 0:
        if language == "vietnamese":
            evaluation_result['missingAspects'] = [
                "Cần thêm ví dụ cụ thể để minh họa",
                "Có thể phân tích sâu hơn về các khía cạnh khác",
                "Nên kết nối với kiến thức liên quan khác"
            ]
        else:
            evaluation_result['missingAspects'] = [
                "Need specific examples for illustration",
                "Could analyze other aspects more deeply",
                "Should connect with other related knowledge"
            ]

    # Ensure scores are consistent
    total_sub_scores = (
        evaluation_result.get('conceptualUnderstanding', 50) +
        evaluation_result.get('appliedThinking', 50) +
        evaluation_result.get('depthAndQuality', 50) +
        evaluation_result.get('communication', 50)
    ) / 4

    # Adjust main score if there's significant discrepancy
    if abs(evaluation_result.get('score', 50) - total_sub_scores) > 15:
        evaluation_result['score'] = int((evaluation_result.get('score', 50) + total_sub_scores) / 2)
        evaluation_result['isCorrect'] = evaluation_result['score'] >= 50

    return evaluation_result