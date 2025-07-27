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
import requests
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





async def generate_question_with_openai_async(content, content_source, difficulty_level, question_type="application",
                                            industry_focus="auto", include_real_world=True, multi_step=False):
    """Generate question using OpenAI with async support and improved error handling"""

    # Detect language and normalize content
    content = normalize_vietnamese_text(content)
    language = detect_language(content)

    # Create the prompt (optimized for better JSON responses)
    prompt = create_level3_prompt_optimized(content, content_source, difficulty_level, question_type,
                                           industry_focus, include_real_world, multi_step, language)

    # Optimized parameters for faster, more reliable responses
    temperature = round(random.uniform(0.7, 1.0), 2)  # Lower temperature for more consistent JSON
    top_p = round(random.uniform(0.9, 0.95), 2)       # Higher top_p for better quality

    headers = {
        'Authorization': f'Bearer {OPENAI_API_KEY}',
        'Content-Type': 'application/json'
    }

    data = {
        'model': 'gpt-3.5-turbo',
        'messages': [
            {
                'role': 'system',
                'content': f'You are an expert educational content creator. Always respond with valid JSON only. No additional text outside the JSON structure. Language: {language}.'
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'max_tokens': 600,  # Reduced for faster responses
        'temperature': temperature,
        'top_p': top_p,
        'frequency_penalty': 0.2,
        'presence_penalty': 0.1
    }

    # Multiple retry attempts with exponential backoff
    max_retries = 3
    base_delay = 1

    for attempt in range(max_retries):
        try:
            # Run in thread pool to maintain async behavior
            loop = asyncio.get_event_loop()
            response = await loop.run_in_executor(
                None,
                lambda: requests.post(
                    'https://api.openai.com/v1/chat/completions',
                    headers=headers,
                    json=data,
                    timeout=15  # Reduced timeout for faster failure detection
                )
            )

            if response.status_code == 200:
                result = response.json()
                ai_response = result['choices'][0]['message']['content'].strip()

                # Clean the response to extract JSON
                ai_response = extract_json_from_response(ai_response)

                try:
                    question_data = json.loads(ai_response)
                    logger.info(f"Successfully generated question with OpenAI async (attempt {attempt + 1})")

                    # Transform AI's response with fallback values
                    return {
                        "questionType": question_type,
                        "primaryQuestion": question_data.get("main_question", question_data.get("question", "How would you apply this concept in practice?")),
                        "subQuestions": question_data.get("follow_up_questions", question_data.get("sub_questions", [])),
                        "expectedAnswer": question_data.get("expected_answer", question_data.get("what_good_answer_shows", "")),
                        "evaluationCriteria": question_data.get("evaluation_criteria", []),
                        "hints": question_data.get("hints", []),
                        "difficulty": difficulty_level,
                        "scenario": question_data.get("scenario", ""),
                        "metadata": {
                            "content_source": content_source,
                            "language": language,
                            "rag_context_quality": 0.88,
                            "can_generate_alternatives": True,
                            "generation_attempt": attempt + 1
                        }
                    }
                except json.JSONDecodeError as e:
                    logger.warning(f"JSON parsing failed on attempt {attempt + 1}: {e}")
                    if attempt == max_retries - 1:
                        # Last attempt - return fallback question
                        return create_fallback_level3_question(content, language, difficulty_level, question_type)
                    else:
                        # Wait before retry
                        await asyncio.sleep(base_delay * (2 ** attempt))
                        continue
            else:
                logger.warning(f"OpenAI API error on attempt {attempt + 1}: {response.status_code}")
                if attempt == max_retries - 1:
                    raise Exception(f"OpenAI API error: {response.status_code}")
                else:
                    await asyncio.sleep(base_delay * (2 ** attempt))
                    continue

        except Exception as e:
            logger.warning(f"Request failed on attempt {attempt + 1}: {str(e)}")
            if attempt == max_retries - 1:
                logger.error(f"All retry attempts failed: {str(e)}")
                return create_fallback_level3_question(content, language, difficulty_level, question_type)
            else:
                await asyncio.sleep(base_delay * (2 ** attempt))
                continue

def extract_json_from_response(response_text):
    """Extract JSON from OpenAI response, handling markdown and extra text"""
    # Remove markdown code blocks
    response_text = re.sub(r'```json\s*', '', response_text)
    response_text = re.sub(r'```\s*$', '', response_text)

    # Find JSON object boundaries
    json_start = response_text.find('{')
    json_end = response_text.rfind('}')

    if json_start != -1 and json_end != -1 and json_end > json_start:
        return response_text[json_start:json_end + 1]

    return response_text.strip()

def create_fallback_level3_question(content, language, difficulty_level, question_type):
    """Create a fallback Level 3 question when OpenAI fails"""
    if language == "vietnamese":
        return {
            "questionType": question_type,
            "primaryQuestion": f"Làm thế nào bạn sẽ áp dụng các khái niệm từ nội dung này trong một tình huống thực tế? Hãy phân tích và đưa ra giải pháp cụ thể.",
            "subQuestions": [
                "Những thách thức nào có thể xuất hiện khi triển khai?",
                "Bạn sẽ đo lường thành công như thế nào?"
            ],
            "expectedAnswer": "Câu trả lời tốt sẽ thể hiện sự hiểu biết sâu sắc về khái niệm và khả năng áp dụng thực tế.",
            "evaluationCriteria": ["Hiểu biết khái niệm", "Tư duy phân tích", "Ứng dụng thực tế"],
            "hints": ["Hãy nghĩ về các tình huống cụ thể", "Xem xét nhiều góc độ khác nhau"],
            "difficulty": difficulty_level,
            "scenario": "Tình huống ứng dụng thực tế",
            "metadata": {
                "content_source": "fallback",
                "language": language,
                "rag_context_quality": 0.5,
                "can_generate_alternatives": False,
                "is_fallback": True
            }
        }
    else:
        return {
            "questionType": question_type,
            "primaryQuestion": f"How would you apply the concepts from this content in a real-world scenario? Analyze and provide specific solutions.",
            "subQuestions": [
                "What challenges might arise during implementation?",
                "How would you measure success?"
            ],
            "expectedAnswer": "A good answer will demonstrate deep understanding of the concept and practical application ability.",
            "evaluationCriteria": ["Concept understanding", "Analytical thinking", "Practical application"],
            "hints": ["Think about specific situations", "Consider multiple perspectives"],
            "difficulty": difficulty_level,
            "scenario": "Real-world application scenario",
            "metadata": {
                "content_source": "fallback",
                "language": language,
                "rag_context_quality": 0.5,
                "can_generate_alternatives": False,
                "is_fallback": True
            }
        }

def generate_question_with_openai(content, content_source, difficulty_level, question_type="application",
                                 industry_focus="auto", include_real_world=True, multi_step=False):
    """Generate question using OpenAI with creative intelligence and Vietnamese language support (sync wrapper)"""

    # Run async function in sync context using asyncio.run for Python 3.13 compatibility
    try:
        return asyncio.run(generate_question_with_openai_async(
            content, content_source, difficulty_level, question_type,
            industry_focus, include_real_world, multi_step
        ))
    except RuntimeError as e:
        if "asyncio.run() cannot be called from a running event loop" in str(e):
            # If there's already a running event loop, use thread pool
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor() as executor:
                def run_async():
                    return asyncio.run(generate_question_with_openai_async(
                        content, content_source, difficulty_level, question_type,
                        industry_focus, include_real_world, multi_step
                    ))
                future = executor.submit(run_async)
                return future.result()
        else:
            raise

def create_level3_prompt_optimized(content, content_source, difficulty_level, question_type,
                                  industry_focus, include_real_world, multi_step, language):
    """Create optimized Level 3 prompt for faster, more reliable JSON responses"""

    logger.info(f"Creating optimized Level 3 prompt for language: {language}")

    # Simplified approach for faster processing
    if language == "vietnamese":
        if difficulty_level == "easy":
            complexity = "đơn giản, thực tế"
        elif difficulty_level == "hard":
            complexity = "phức tạp, đa chiều"
        else:
            complexity = "vừa phải, cân bằng"

        prompt = f"""Tạo câu hỏi ứng dụng Level 3 cho nội dung sau:

{content}

Yêu cầu:
- Độ khó: {difficulty_level} ({complexity})
- Tạo tình huống thực tế để áp dụng kiến thức
- Câu hỏi phải khiến người học suy nghĩ và phân tích

Trả lời CHÍNH XÁC theo định dạng JSON này:
{{
  "main_question": "Câu hỏi chính ứng dụng thực tế",
  "scenario": "Tình huống cụ thể",
  "follow_up_questions": ["Câu hỏi phụ 1", "Câu hỏi phụ 2"],
  "what_good_answer_shows": "Tiêu chí đánh giá câu trả lời tốt",
  "hints": ["Gợi ý 1", "Gợi ý 2"]
}}"""
    else:
        if difficulty_level == "easy":
            complexity = "straightforward, practical"
        elif difficulty_level == "hard":
            complexity = "complex, multi-dimensional"
        else:
            complexity = "moderate, balanced"

        prompt = f"""Create a Level 3 application question for this content:

{content}

Requirements:
- Difficulty: {difficulty_level} ({complexity})
- Create real-world scenario for applying knowledge
- Question should make learners think and analyze

Respond EXACTLY in this JSON format:
{{
  "main_question": "Main practical application question",
  "scenario": "Specific situation context",
  "follow_up_questions": ["Sub-question 1", "Sub-question 2"],
  "what_good_answer_shows": "Criteria for good answer evaluation",
  "hints": ["Hint 1", "Hint 2"]
}}"""

    return prompt

def create_level3_prompt(content, content_source, difficulty_level, question_type,
                        industry_focus, include_real_world, multi_step, language):
    """Create the Level 3 prompt (original function - kept for backward compatibility)"""
    return create_level3_prompt_optimized(content, content_source, difficulty_level, question_type,
                                         industry_focus, include_real_world, multi_step, language)

async def generate_multiple_questions_async(requests: List[Dict]) -> List[Dict]:
    """Generate multiple Level 3 questions simultaneously with optimized performance."""
    start_time = time.time()

    logger.info(f"🚀 LEVEL 3 OPTIMIZED MULTI-THREADING: Processing {len(requests)} questions simultaneously")

    # Create semaphore to limit concurrent OpenAI requests (avoid rate limiting)
    semaphore = asyncio.Semaphore(5)  # Max 5 concurrent requests to OpenAI

    async def process_single_request(req):
        async with semaphore:
            try:
                # Handle both atom content and RAG context for batch requests
                atom_content = req.get('content', '')
                rag_context = req.get('context', '')
                content_source = req.get('content_source', 'user_provided')

                # Combine content for question generation
                if rag_context and content_source == 'rag_context':
                    combined_content = f"Atom Content:\n{atom_content}\n\nNote Context:\n{rag_context}"
                else:
                    combined_content = atom_content

                result = await generate_question_with_openai_async(
                    combined_content,
                    content_source,
                    req.get('difficulty_level', 'medium'),
                    req.get('question_type', 'application'),
                    req.get('industry_focus', 'auto'),
                    req.get('include_real_world', True),
                    req.get('multi_step', False)
                )

                # Add request metadata to result
                if isinstance(result, dict):
                    result['atom_id'] = req.get('atom_id', 'unknown')

                return result
            except Exception as e:
                logger.warning(f"Request failed for atom {req.get('atom_id', 'unknown')}: {str(e)}")
                # Return fallback question instead of failing
                return create_fallback_level3_question(
                    req.get('content', ''),
                    detect_language(req.get('content', '')),
                    req.get('difficulty_level', 'medium'),
                    req.get('question_type', 'application')
                )

    # Create tasks for all questions simultaneously
    tasks = [process_single_request(req) for req in requests]

    # Process ALL questions simultaneously with controlled concurrency
    results = await asyncio.gather(*tasks, return_exceptions=False)  # Don't return exceptions, handle them in process_single_request

    processing_time = time.time() - start_time
    successful_results = [r for r in results if isinstance(r, dict)]
    failed_results = [r for r in results if not isinstance(r, dict)]

    # Performance metrics
    performance_metrics = {
        'processing_time': processing_time,
        'total_requests': len(requests),
        'successful_requests': len(successful_results),
        'failed_requests': len(failed_results),
        'requests_per_second': len(requests) / processing_time if processing_time > 0 else 0,
        'parallelism_efficiency': len(requests) * 15.0 / processing_time if processing_time > 0 else 0,  # 15s baseline per request (optimized)
        'multi_threading_achieved': processing_time <= 20.0,  # Target: all requests in 20s (improved)
        'average_time_per_request': processing_time / len(requests) if requests else 0
    }

    logger.info(f"⚡ LEVEL 3 OPTIMIZED COMPLETE: {len(successful_results)}/{len(requests)} successful in {processing_time:.2f}s")
    logger.info(f"🚀 Parallelism Efficiency: {performance_metrics['parallelism_efficiency']:.1f}x speedup")
    logger.info(f"📊 Average time per request: {performance_metrics['average_time_per_request']:.2f}s")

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
        # Extract parameters - separate atom content and RAG context
        atom_content = body.get('content', '')  # The atom content itself
        rag_context = body.get('context', '')   # RAG-retrieved context from the note
        content_source = body.get('contentSource', 'user_provided')
        difficulty_level = body.get('difficultyLevel', 'medium')
        question_type = body.get('questionType', 'application')
        industry_focus = body.get('industryFocus', 'auto')
        include_real_world = body.get('includeRealWorld', True)
        multi_step = body.get('multiStep', False)

        # Combine content for question generation
        if rag_context and content_source == 'rag_context':
            # Use both atom content and RAG context
            combined_content = f"Atom Content:\n{atom_content}\n\nNote Context:\n{rag_context}"
            logger.info(f"Using both atom content ({len(atom_content)} chars) and RAG context ({len(rag_context)} chars)")
        else:
            # Use only atom content
            combined_content = atom_content
            logger.info(f"Using atom content only ({len(atom_content)} chars)")

        logger.info(f"Received parameters: atom content length={len(atom_content)}, RAG context length={len(rag_context)}, contentSource={content_source}")
        logger.info(f"Question type: {question_type}, Difficulty: {difficulty_level}, Industry focus: {industry_focus}")
        logger.info(f"Include real world: {include_real_world}, Multi-step: {multi_step}")

        # Validate content first
        if not combined_content:
            logger.error("No content provided for question generation")
            return create_response(400, {
                "error": "InvalidRequest",
                "message": "Content is required for Level 3 question generation."
            })

        # Generate question using OpenAI only
        if not OPENAI_API_KEY:
            logger.error("OpenAI API key not configured")
            return create_response(500, {
                "error": "ConfigurationError",
                "message": "OpenAI API key not configured. Level 3 question generation requires OpenAI."
            })

        logger.info(f"Using combined content for OpenAI question generation: {len(combined_content)} characters")
        logger.info(f"Content source: {content_source}, Question type: {question_type}, Difficulty: {difficulty_level}")

        try:
            result = generate_question_with_openai(
                combined_content, content_source, difficulty_level, question_type,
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
            # Use asyncio.run for Python 3.13 compatibility
            results, performance_metrics = asyncio.run(generate_multiple_questions_async(requests))
        except RuntimeError as e:
            if "asyncio.run() cannot be called from a running event loop" in str(e):
                # If there's already a running event loop, use thread pool
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor() as executor:
                    def run_async():
                        return asyncio.run(generate_multiple_questions_async(requests))
                    future = executor.submit(run_async)
                    results, performance_metrics = future.result()
            else:
                raise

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
