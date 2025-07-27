# Updated: 2025-07-20 - Fixed Python 3.13 compatibility + Multi-threading support
import json
import os
import urllib.request
import urllib.parse
import logging
import random
import re
import unicodedata
import asyncio
import aiohttp
import time
import concurrent.futures
from datetime import datetime
from typing import List, Dict, Optional

# Configure logging
# test

logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Get OpenAI API key from environment
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')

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

def lambda_handler(event, context):
    """
    AWS Lambda handler for Level 3 question generation
    """
    try:
        logger.info("Level 3 Question Generation - Processing request")
        logger.info(f"Event keys: {list(event.keys())}")
        
        # Parse the request body
        if 'body' in event:
            logger.info(f"API Gateway event detected, body type: {type(event['body'])}")
            if isinstance(event['body'], str):
                logger.info(f"Parsing JSON body of length: {len(event['body'])}")
                body = json.loads(event['body'])
            else:
                body = event['body']
        else:
            body = event
        
        # Extract parameters
        content = body.get('context', '')
        content_source = body.get('contentSource', 'unknown')
        question_type = body.get('questionType', 'application')
        difficulty_level = body.get('difficultyLevel', 'intermediate')
        industry_focus = body.get('industryFocus', 'auto')
        include_real_world = body.get('includeRealWorld', True)
        multi_step = body.get('multiStep', False)
        
        logger.info(f"Received parameters: context length={len(content)}, contentSource={content_source}")
        logger.info(f"Question type: {question_type}, Difficulty: {difficulty_level}, Industry focus: {industry_focus}")
        logger.info(f"Include real world: {include_real_world}, Multi-step: {multi_step}")
        
        # Generate question using OpenAI only
        if not OPENAI_API_KEY:
            logger.error("OpenAI API key not configured")
            return create_response(500, {
                "error": "ConfigurationError",
                "message": "OpenAI API key not configured. Level 3 question generation requires OpenAI."
            })

        if not content:
            logger.error("No content provided for question generation")
            return create_response(400, {
                "error": "InvalidRequest",
                "message": "Content is required for Level 3 question generation."
            })

        logger.info(f"Using content for OpenAI question generation: {len(content)} characters")
        logger.info(f"Content source: {content_source}, Question type: {question_type}, Difficulty: {difficulty_level}")

        try:
            result = generate_question_with_openai(
                content, content_source, difficulty_level, question_type,
                industry_focus, include_real_world, multi_step
            )
            logger.info("Generated question successfully with OpenAI")
            return create_response(200, result)
        except Exception as e:
            logger.error(f"OpenAI generation failed: {e}")
            return create_response(500, {
                "error": "GenerationError",
                "message": f"Failed to generate Level 3 question with OpenAI: {str(e)}"
            })
            
    except Exception as e:
        logger.error(f"Error in lambda_handler: {str(e)}")
        return create_response(500, {"error": "Internal server error", "message": str(e)})

def create_response(status_code, body):
    """Create HTTP response"""
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Allow-Methods': 'OPTIONS,POST,GET'
        },
        'body': json.dumps(body)
    }

async def generate_question_with_openai_async(content, content_source, difficulty_level, question_type="application",
                                            industry_focus="auto", include_real_world=True, multi_step=False):
    """Generate question using OpenAI with async support for multi-threading"""

    # Detect language and normalize content
    content = normalize_vietnamese_text(content)
    language = detect_language(content)

    # Create the prompt (same logic as original)
    prompt = create_level3_prompt(content, content_source, difficulty_level, question_type,
                                 industry_focus, include_real_world, multi_step, language)

    # Add randomization to OpenAI parameters for more variety
    temperature = round(random.uniform(0.9, 1.3), 2)  # Random temperature between 0.9-1.3
    top_p = round(random.uniform(0.85, 0.98), 2)      # Random top_p for variety

    headers = {
        'Authorization': f'Bearer {OPENAI_API_KEY}',
        'Content-Type': 'application/json'
    }

    data = {
        'model': 'gpt-3.5-turbo',
        'messages': [
            {
                'role': 'system',
                'content': f'You are an expert educational content creator specializing in {language} language learning materials. Generate creative, challenging Level 3 questions that test deep understanding and application skills.'
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'max_tokens': 800,
        'temperature': temperature,
        'top_p': top_p,
        'frequency_penalty': 0.3,
        'presence_penalty': 0.2
    }

    # Use async HTTP client for true multi-threading
    async with aiohttp.ClientSession() as session:
        try:
            async with session.post(
                'https://api.openai.com/v1/chat/completions',
                headers=headers,
                json=data,
                timeout=aiohttp.ClientTimeout(total=20)  # Reduced timeout for faster processing
            ) as response:
                if response.status == 200:
                    result = await response.json()
                    ai_response = result['choices'][0]['message']['content'].strip()

                    try:
                        question_data = json.loads(ai_response)
                        logger.info("Successfully generated question with OpenAI async")

                        # Transform AI's creative response into streamlined format for learning
                        return {
                            "questionType": question_type,
                            "primaryQuestion": question_data.get("main_question", ""),
                            "subQuestions": question_data.get("sub_questions", []),
                            "expectedAnswer": question_data.get("expected_answer", ""),
                            "evaluationCriteria": question_data.get("evaluation_criteria", []),
                            "hints": question_data.get("hints", []),
                            "difficulty": difficulty_level,
                            "metadata": {
                                "content_source": content_source,
                                "language": language,
                                "rag_context_quality": 0.88,
                                "can_generate_alternatives": True
                            }
                        }
                    except json.JSONDecodeError as e:
                        logger.error(f"Failed to parse OpenAI JSON response: {e}")
                        raise Exception("Failed to parse OpenAI response")
                else:
                    error_text = await response.text()
                    logger.error(f"OpenAI API error: {response.status} - {error_text}")
                    raise Exception(f"OpenAI API error: {response.status}")

        except Exception as e:
            logger.error(f"Async OpenAI API error: {str(e)}")
            raise

def generate_question_with_openai(content, content_source, difficulty_level, question_type="application",
                                 industry_focus="auto", include_real_world=True, multi_step=False):
    """Generate question using OpenAI with creative intelligence and Vietnamese language support (sync wrapper)"""

    # Run async function in sync context
    try:
        loop = asyncio.get_event_loop()
        if loop.is_running():
            # If loop is already running, use thread pool
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor() as executor:
                future = executor.submit(asyncio.run, generate_question_with_openai_async(
                    content, content_source, difficulty_level, question_type,
                    industry_focus, include_real_world, multi_step
                ))
                return future.result()
        else:
            # If no loop is running, use run_until_complete
            return loop.run_until_complete(generate_question_with_openai_async(
                content, content_source, difficulty_level, question_type,
                industry_focus, include_real_world, multi_step
            ))
    except RuntimeError:
        # If no event loop exists, create a new one
        return asyncio.run(generate_question_with_openai_async(
            content, content_source, difficulty_level, question_type,
            industry_focus, include_real_world, multi_step
        ))

def create_level3_prompt(content, content_source, difficulty_level, question_type,
                        industry_focus, include_real_world, multi_step, language):
    """Create the Level 3 prompt (extracted from original function)"""

    logger.info(f"Creating Level 3 prompt for language: {language}")

    # Language-specific approaches and contexts
    if language == "vietnamese":
        approaches = [
            "Hãy suy nghĩ như một chuyên gia tư vấn cần giải quyết vấn đề phức tạp",
            "Tiếp cận vấn đề như một nhà nghiên cứu đang khám phá hiện tượng mới",
            "Xem xét từ góc độ của người triển khai giải pháp thực tế",
            "Suy nghĩ như người cần giải thích cho các bên liên quan",
            "Tiếp cận như người thiết kế hệ thống hoặc quy trình"
        ]

        contexts = [
            "trong môi trường startup với nguồn lực hạn chế",
            "trong tổ chức lớn với nhiều ràng buộc phức tạp",
            "trong môi trường nghiên cứu học thuật",
            "trong dự án tư vấn với thời hạn gấp",
            "trong môi trường nhóm đa chức năng"
        ]
    else:
        approaches = [
            "Think like a consultant who needs to solve a complex problem",
            "Approach this as a researcher investigating a new phenomenon",
            "Consider this from the perspective of someone implementing a solution",
            "Think about this as someone who needs to explain it to stakeholders",
            "Approach this as someone designing a system or process"
        ]

        contexts = [
            "in a startup environment with limited resources",
            "in a large organization with complex constraints",
            "in an academic research setting",
            "in a consulting project with tight deadlines",
            "in a cross-functional team environment"
        ]

    selected_approach = random.choice(approaches)
    selected_context = random.choice(contexts)
    timestamp_seed = str(datetime.utcnow().timestamp())[-4:]  # Use last 4 digits as variation seed

    # Adjust approach and complexity based on difficulty level with language support
    if language == "vietnamese":
        if difficulty_level == "easy":
            complexity_instruction = "Tạo tình huống ứng dụng đơn giản với hướng dẫn rõ ràng và độ phức tạp có thể quản lý được. Tập trung vào ứng dụng cơ bản của các khái niệm với một số hỗ trợ."
            time_estimate = "10-15 phút"
            depth_requirement = "ứng dụng cơ bản với các bước rõ ràng"
        elif difficulty_level == "hard":
            complexity_instruction = "Tạo tình huống phức tạp, đa chiều yêu cầu phân tích nâng cao, tư duy chiến lược và xử lý nhiều biến số hoặc ràng buộc. Thách thức hiểu biết ở cấp độ chuyên gia."
            time_estimate = "20-30 phút"
            depth_requirement = "phân tích nâng cao với nhiều cân nhắc"
        else:  # medium (default)
            complexity_instruction = "Tạo tình huống có độ phức tạp vừa phải yêu cầu tư duy phân tích và giải quyết vấn đề thực tế. Cân bằng giữa thách thức và khả năng thực hiện."
            time_estimate = "15-20 phút"
            depth_requirement = "phân tích vừa phải với ứng dụng thực tế"
    else:
        if difficulty_level == "easy":
            complexity_instruction = "Create a straightforward application scenario with clear guidance and manageable complexity. Focus on basic application of concepts with some support."
            time_estimate = "10-15 minutes"
            depth_requirement = "basic application with clear steps"
        elif difficulty_level == "hard":
            complexity_instruction = "Create a complex, multi-faceted scenario requiring advanced analysis, strategic thinking, and handling of multiple variables or constraints. Challenge expert-level understanding."
            time_estimate = "20-30 minutes"
            depth_requirement = "advanced analysis with multiple considerations"
        else:  # medium (default)
            complexity_instruction = "Create a moderate complexity scenario requiring analytical thinking and practical problem-solving. Balance challenge with achievability."
            time_estimate = "15-20 minutes"
            depth_requirement = "moderate analysis with practical application"

    # Create language-appropriate prompt
    if language == "vietnamese":
        prompt = f"""Bạn là một chuyên gia giáo dục đang tạo câu hỏi #{timestamp_seed}. {selected_approach} {selected_context}.

Tôi sẽ cung cấp cho bạn nội dung học tập, và tôi muốn bạn tạo một câu hỏi ứng dụng sâu sắc.

Đây là nội dung:
{content}

Mức độ khó: {difficulty_level.upper()}
{complexity_instruction}

Hãy suy nghĩ từng bước:

1. Nội dung này thực sự nói về điều gì? Bản chất là gì?
2. Các chuyên gia thực sự sử dụng kiến thức này trong đời sống thực như thế nào?
3. Điều gì sẽ thách thức phù hợp với người ở cấp độ {difficulty_level}?
4. Làm thế nào bạn có thể tạo ra tình huống phù hợp với độ phức tạp {difficulty_level}?

Tạo câu hỏi:
- Khiến người ta suy nghĩ và áp dụng khái niệm (không chỉ nhớ lại)
- Kết nối với thách thức nghề nghiệp thực tế
- Yêu cầu giải quyết vấn đề phù hợp với cấp độ {difficulty_level}
- Phù hợp với yêu cầu độ phức tạp: {depth_requirement}
- Thời gian ước tính: {time_estimate}

Đừng theo bất kỳ công thức nào. Chỉ cần nghĩ: "Nếu tôi đang tuyển dụng ai đó và muốn kiểm tra xem họ có thực sự hiểu khái niệm này và có thể áp dụng một cách sáng tạo không, tôi sẽ hỏi gì?"

QUAN TRỌNG: Tạo TẤT CẢ nội dung bằng tiếng Việt, bao gồm câu hỏi, tình huống và giải thích.

Hãy suy nghĩ tự do, sau đó trả lời bằng định dạng JSON:
{{
  "thought_process": "Suy nghĩ của bạn về điều gì làm cho nội dung này thách thức",
  "question_approach": "Tại sao bạn chọn góc độ đặc biệt này",
  "scenario": "Tình huống bạn đã tạo ra",
  "main_question": "Câu hỏi chính của bạn",
  "follow_up_questions": ["Các câu hỏi làm sâu sắc thêm thách thức"],
  "what_good_answer_shows": "Điều gì thể hiện sự hiểu biết thực sự",
  "time_needed": "Phút ước tính",
  "why_this_is_hard": "Điều gì làm cho điều này thách thức"
}}

Hãy sáng tạo. Hãy làm tôi ngạc nhiên với câu hỏi của bạn."""
    else:
        prompt = f"""You're an expert educator creating question #{timestamp_seed}. {selected_approach} {selected_context}.

I'm going to give you some learning content, and I want you to create a thoughtful application question.

Here's the content:
{content}

Difficulty Level: {difficulty_level.upper()}
{complexity_instruction}

Now, think step by step:

1. What is this really about? What's the essence?
2. How do professionals actually use this knowledge in real life?
3. What would appropriately challenge someone at the {difficulty_level} level?
4. How can you create a scenario that matches the {difficulty_level} complexity?

Create a question that:
- Makes people think and apply concepts (not just recall)
- Connects to real professional challenges
- Requires problem-solving appropriate for {difficulty_level} level
- Matches the complexity requirement: {depth_requirement}
- Estimated time: {time_estimate}

Don't follow any formula. Just think: "If I were hiring someone and wanted to test if they truly understand this concept and can apply it creatively, what would I ask?"

Think freely, then respond in JSON format:
{{
  "thought_process": "Your thinking about what makes this content challenging",
  "question_approach": "Why you chose this particular angle",
  "scenario": "The situation you created",
  "main_question": "Your main question",
  "follow_up_questions": ["Questions that deepen the challenge"],
  "what_good_answer_shows": "What demonstrates real understanding",
  "time_needed": "Estimated minutes",
  "why_this_is_hard": "What makes this challenging"
}}

Think creatively. Surprise me with your question."""

    return prompt

async def generate_multiple_questions_async(requests: List[Dict]) -> List[Dict]:
    """Generate multiple Level 3 questions simultaneously using true multi-threading."""
    start_time = time.time()

    logger.info(f"🚀 LEVEL 3 MULTI-THREADING: Processing {len(requests)} questions simultaneously")

    # Create tasks for all questions simultaneously
    tasks = []
    for req in requests:
        task = generate_question_with_openai_async(
            req['content'],
            req.get('content_source', 'user_provided'),
            req.get('difficulty_level', 'medium'),
            req.get('question_type', 'application'),
            req.get('industry_focus', 'auto'),
            req.get('include_real_world', True),
            req.get('multi_step', False)
        )
        tasks.append(task)

    # Process ALL questions simultaneously - true parallelism
    results = await asyncio.gather(*tasks, return_exceptions=True)

    processing_time = time.time() - start_time
    successful_results = [r for r in results if isinstance(r, dict)]
    failed_results = [r for r in results if isinstance(r, Exception)]

    # Performance metrics
    performance_metrics = {
        'processing_time': processing_time,
        'total_requests': len(requests),
        'successful_requests': len(successful_results),
        'failed_requests': len(failed_results),
        'requests_per_second': len(requests) / processing_time if processing_time > 0 else 0,
        'parallelism_efficiency': len(requests) * 20.0 / processing_time if processing_time > 0 else 0,  # 20s baseline per request
        'multi_threading_achieved': processing_time <= 25.0  # Target: all requests in 25s
    }

    logger.info(f"⚡ LEVEL 3 MULTI-THREADING COMPLETE: {len(successful_results)}/{len(requests)} successful in {processing_time:.2f}s")
    logger.info(f"🚀 Parallelism Efficiency: {performance_metrics['parallelism_efficiency']:.1f}x speedup")

    return successful_results, performance_metrics

def lambda_handler(event, context):
    """AWS Lambda handler for Level 3 question generation with multi-threading support"""

    try:
        logger.info(f"🚀 Level 3 Question Generation - Processing request")

        # Parse request body
        if isinstance(event.get('body'), str):
            body = json.loads(event['body'])
        else:
            body = event.get('body', event)

        # Check if this is a batch request (multiple questions)
        if 'requests' in body and isinstance(body['requests'], list):
            return handle_batch_request(body['requests'], context)

        # Single request handling (existing logic)
        # Extract parameters
        content = body.get('content', '')
        content_source = body.get('contentSource', 'user_provided')
        difficulty_level = body.get('difficultyLevel', 'medium')
        question_type = body.get('questionType', 'application')
        industry_focus = body.get('industryFocus', 'auto')
        include_real_world = body.get('includeRealWorld', True)
        multi_step = body.get('multiStep', False)

        logger.info(f"Received parameters: context length={len(content)}, contentSource={content_source}")
        logger.info(f"Question type: {question_type}, Difficulty: {difficulty_level}, Industry focus: {industry_focus}")
        logger.info(f"Include real world: {include_real_world}, Multi-step: {multi_step}")

        # Generate question using OpenAI only
        if not OPENAI_API_KEY:
            logger.error("OpenAI API key not configured")
            return create_response(500, {
                "error": "ConfigurationError",
                "message": "OpenAI API key not configured. Level 3 question generation requires OpenAI."
            })

        if not content:
            logger.error("No content provided for question generation")
            return create_response(400, {
                "error": "InvalidRequest",
                "message": "Content is required for Level 3 question generation."
            })

        logger.info(f"Using content for OpenAI question generation: {len(content)} characters")
        logger.info(f"Content source: {content_source}, Question type: {question_type}, Difficulty: {difficulty_level}")

        try:
            result = generate_question_with_openai(
                content, content_source, difficulty_level, question_type,
                industry_focus, include_real_world, multi_step
            )
            logger.info("Generated question successfully with OpenAI")
            return create_response(200, result)
        except Exception as e:
            logger.error(f"OpenAI generation failed: {e}")
            return create_response(500, {
                "error": "GenerationError",
                "message": f"Failed to generate Level 3 question with OpenAI: {str(e)}"
            })

    except Exception as e:
        logger.error(f"Error in lambda_handler: {str(e)}")
        return create_response(500, {"error": "Internal server error", "message": str(e)})

def create_response(status_code, body):
    """Create HTTP response"""
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Allow-Methods': 'OPTIONS,POST,GET'
        },
        'body': json.dumps(body)
    }

def handle_batch_request(requests: List[Dict], context) -> Dict:
    """
    Handle batch request for multiple Level 3 questions with true multi-threading.

    Args:
        requests: List of question generation requests
        context: Lambda context

    Returns:
        HTTP response with all generated questions
    """
    try:
        start_time = time.time()
        logger.info(f"🚀 LEVEL 3 BATCH PROCESSING: {len(requests)} questions with multi-threading")

        # Validate OpenAI API key
        if not OPENAI_API_KEY:
            return create_response(500, {
                "error": "ConfigurationError",
                "message": "OpenAI API key not configured. Level 3 question generation requires OpenAI."
            })

        # Process all requests simultaneously using async
        try:
            # Try to get existing event loop
            loop = asyncio.get_event_loop()
            if loop.is_running():
                # If loop is already running, use thread pool
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor() as executor:
                    future = executor.submit(asyncio.run, generate_multiple_questions_async(requests))
                    results, performance_metrics = future.result()
            else:
                # If no loop is running, use run_until_complete
                results, performance_metrics = loop.run_until_complete(generate_multiple_questions_async(requests))
        except RuntimeError:
            # If no event loop exists, create a new one
            results, performance_metrics = asyncio.run(generate_multiple_questions_async(requests))

        processing_time = time.time() - start_time

        response_body = {
            'success': True,
            'questions': results,
            'totalQuestions': len(results),
            'processingTimeSeconds': processing_time,
            'performance': {
                'multiThreadingEnabled': True,
                'parallelismEfficiency': performance_metrics.get('parallelism_efficiency', 0),
                'requestsPerSecond': performance_metrics.get('requests_per_second', 0),
                'multiThreadingAchieved': performance_metrics.get('multi_threading_achieved', False),
                'successRate': len(results) / len(requests) * 100 if requests else 0
            },
            'message': f'Generated {len(results)} Level 3 questions in {processing_time:.2f}s using multi-threading'
        }

        logger.info(f"✅ LEVEL 3 BATCH SUCCESS: {len(results)}/{len(requests)} questions in {processing_time:.2f}s")

        return create_response(200, response_body)

    except Exception as e:
        logger.error(f"Level 3 batch processing failed: {str(e)}")

        return create_response(500, {
            'success': False,
            'error': f'Level 3 batch processing failed: {str(e)}'
        })
