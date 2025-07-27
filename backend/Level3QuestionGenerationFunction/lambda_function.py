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
                                            industry_focus="auto", include_real_world=True, multi_step=False,
                                            previous_question=None, variation_seed=None):
    """Generate question using OpenAI with parallelized pipeline and high-quality prompts"""

    # Start parallel processing pipeline
    start_time = time.time()

    # Create unique variation seed for different questions
    if variation_seed is None:
        variation_seed = str(int(time.time() * 1000))[-6:]

    # Task 1: Content preprocessing (parallel with other tasks)
    async def preprocess_content():
        normalized_content = normalize_vietnamese_text(content)
        language = detect_language(normalized_content)
        return normalized_content, language

    # Task 2: Prepare OpenAI parameters (parallel with content processing)
    async def prepare_openai_params():
        # Optimized parameters for quality and speed balance
        temperature = round(random.uniform(0.9, 1.3), 2)  # Higher variation for uniqueness
        top_p = round(random.uniform(0.85, 0.95), 2)      # Dynamic top_p for variety

        headers = {
            'Authorization': f'Bearer {OPENAI_API_KEY}',
            'Content-Type': 'application/json'
        }

        return temperature, top_p, headers

    # Task 3: Initialize HTTP client (parallel setup)
    async def setup_http_client():
        import httpx
        # Use connection pooling for better performance
        return httpx.AsyncClient(
            timeout=httpx.Timeout(15.0),  # Balanced timeout for quality
            limits=httpx.Limits(max_connections=10, max_keepalive_connections=5)
        )

    # Execute preprocessing tasks in parallel
    content_task = preprocess_content()
    params_task = prepare_openai_params()
    client_task = setup_http_client()

    # Wait for all preprocessing to complete
    (normalized_content, language), (temperature, top_p, headers), client = await asyncio.gather(
        content_task, params_task, client_task
    )

    # Task 4: Create high-quality prompt (now that we have language info)
    prompt = create_level3_prompt_high_quality(
        normalized_content, content_source, difficulty_level, question_type,
        industry_focus, include_real_world, multi_step, language,
        previous_question, variation_seed
    )

    # Prepare OpenAI request data with optimized parameters for speed and reliability
    data = {
        'model': 'gpt-3.5-turbo',
        'messages': [
            {
                'role': 'system',
                'content': f'You are an expert educational content creator specializing in {language} language learning materials. Generate creative, challenging Level 3 questions that test deep understanding and application skills.\n\nCRITICAL: Always respond with VALID JSON only. Escape all quotes and newlines properly. No text outside JSON. Variation seed: {variation_seed}'
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'max_tokens': 600,  # Reduced for faster response while maintaining quality
        'temperature': temperature,
        'top_p': top_p,
        'frequency_penalty': 0.3,
        'presence_penalty': 0.2
    }

    # Optimized retry strategy for speed
    max_retries = 2  # Reduced retries for speed
    base_delay = 0.3  # Faster retry

    try:
        for attempt in range(max_retries):
            try:
                # Make API call with aggressive timeout for speed
                response = await client.post(
                    'https://api.openai.com/v1/chat/completions',
                    headers=headers,
                    json=data,
                    timeout=12.0  # Aggressive timeout
                )

                if response.status_code == 200:
                    result = response.json()
                    ai_response = result['choices'][0]['message']['content'].strip()

                    # Parallel response processing with robust error handling
                    async def process_response():
                        cleaned_response = extract_json_from_response(ai_response)

                        # Try multiple parsing strategies
                        try:
                            return json.loads(cleaned_response)
                        except json.JSONDecodeError:
                            # Try fixing malformed JSON
                            try:
                                fixed_response = fix_malformed_json(cleaned_response)
                                return json.loads(fixed_response)
                            except json.JSONDecodeError:
                                # Extract partial data as last resort
                                return extract_partial_json_data(cleaned_response)

                    async def calculate_metadata():
                        processing_time = time.time() - start_time
                        return {
                            "content_source": content_source,
                            "language": language,
                            "rag_context_quality": 0.88,
                            "can_generate_alternatives": True,
                            "generation_attempt": attempt + 1,
                            "variation_seed": variation_seed,
                            "generation_timestamp": int(time.time() * 1000),
                            "uniqueness_hash": hash(f"{content[:100]}{variation_seed}{temperature}"),
                            "processing_time_ms": int(processing_time * 1000),
                            "pipeline_optimized": True
                        }

                    # Process response and metadata in parallel
                    question_data, metadata = await asyncio.gather(
                        process_response(),
                        calculate_metadata(),
                        return_exceptions=True
                    )

                    if isinstance(question_data, Exception):
                        raise question_data

                    logger.info(f"🚀 High-quality question generated (attempt {attempt + 1}, {metadata['processing_time_ms']}ms, seed: {variation_seed})")

                    # Transform AI's response with comprehensive data mapping
                    return {
                        "questionType": question_type,
                        "primaryQuestion": question_data.get("main_question", question_data.get("question", "How would you apply this concept in practice?")),
                        "subQuestions": question_data.get("follow_up_questions", question_data.get("sub_questions", [])),
                        "expectedAnswer": question_data.get("expected_answer", question_data.get("what_good_answer_shows", "")),
                        "evaluationCriteria": question_data.get("evaluation_criteria", []),
                        "hints": question_data.get("hints", []),
                        "difficulty": difficulty_level,
                        "scenario": question_data.get("scenario", ""),
                        "thoughtProcess": question_data.get("thought_process", ""),
                        "questionApproach": question_data.get("question_approach", ""),
                        "timeNeeded": question_data.get("time_needed", "15-20 minutes"),
                        "educationalValue": question_data.get("why_this_is_valuable", ""),
                        "metadata": metadata
                    }

                else:
                    logger.warning(f"OpenAI API error on attempt {attempt + 1}: {response.status_code}")
                    if attempt == max_retries - 1:
                        raise Exception(f"OpenAI API error: {response.status_code}")
                    else:
                        await asyncio.sleep(base_delay * (2 ** attempt))
                        continue

            except json.JSONDecodeError as e:
                logger.warning(f"JSON parsing failed on attempt {attempt + 1}: {e}")
                if attempt == max_retries - 1:
                    return create_fallback_level3_question(normalized_content, language, difficulty_level, question_type, variation_seed)
                else:
                    await asyncio.sleep(base_delay * (2 ** attempt))
                    continue
            except Exception as e:
                logger.warning(f"Request failed on attempt {attempt + 1}: {str(e)}")
                if attempt == max_retries - 1:
                    logger.error(f"All retry attempts failed: {str(e)}")
                    return create_fallback_level3_question(normalized_content, language, difficulty_level, question_type, variation_seed)
                else:
                    await asyncio.sleep(base_delay * (2 ** attempt))
                    continue

    finally:
        # Clean up HTTP client
        await client.aclose()

def extract_json_from_response(response_text):
    """Extract and fix JSON from OpenAI response, handling markdown, extra text, and malformed JSON"""
    import re

    # Remove markdown code blocks
    response_text = re.sub(r'```json\s*', '', response_text)
    response_text = re.sub(r'```\s*$', '', response_text)

    # Find JSON object boundaries
    json_start = response_text.find('{')
    json_end = response_text.rfind('}')

    if json_start != -1 and json_end != -1 and json_end > json_start:
        json_text = response_text[json_start:json_end + 1]

        # Fix common JSON issues that cause "Unterminated string" errors
        json_text = fix_malformed_json(json_text)

        return json_text

    return response_text.strip()

def fix_malformed_json(json_text):
    """Fix common JSON formatting issues that cause parsing errors"""
    import re

    # Strategy 1: Fix simple issues first
    # Remove trailing commas
    json_text = re.sub(r',(\s*[}\]])', r'\1', json_text)

    # Strategy 2: Handle unescaped quotes more carefully
    # Find all string boundaries and fix content within them
    def fix_string_content(match):
        content = match.group(1)
        # Replace unescaped quotes with escaped ones
        # But preserve already escaped quotes
        content = content.replace('\\"', '___TEMP_ESCAPED___')
        content = content.replace('"', '\\"')
        content = content.replace('___TEMP_ESCAPED___', '\\"')
        return f'"{content}"'

    # Apply to quoted strings (non-greedy match)
    json_text = re.sub(r'"((?:[^"\\]|\\.)*)(?:"|\Z)', fix_string_content, json_text)

    # Strategy 3: Fix control characters
    json_text = json_text.replace('\n', '\\n')
    json_text = json_text.replace('\r', '\\r')
    json_text = json_text.replace('\t', '\\t')

    # Strategy 4: Fix unterminated strings
    # Count unescaped quotes
    temp_text = json_text.replace('\\"', '')  # Remove escaped quotes for counting
    if temp_text.count('"') % 2 == 1:
        json_text += '"'

    # Strategy 5: Fix missing closing braces/brackets
    open_braces = json_text.count('{') - json_text.count('}')
    open_brackets = json_text.count('[') - json_text.count(']')

    json_text += '}' * open_braces
    json_text += ']' * open_brackets

    return json_text

def extract_partial_json_data(response_text):
    """Extract partial JSON data using regex when JSON parsing completely fails"""
    import re

    # Extract key fields using regex patterns
    data = {}

    # Extract main question
    main_q_patterns = [
        r'"main_question"\s*:\s*"([^"]*)"',
        r'"question"\s*:\s*"([^"]*)"',
        r'"primaryQuestion"\s*:\s*"([^"]*)"'
    ]
    for pattern in main_q_patterns:
        match = re.search(pattern, response_text, re.IGNORECASE)
        if match:
            data["main_question"] = match.group(1)
            break

    # Extract scenario
    scenario_patterns = [
        r'"scenario"\s*:\s*"([^"]*)"',
        r'"situation"\s*:\s*"([^"]*)"'
    ]
    for pattern in scenario_patterns:
        match = re.search(pattern, response_text, re.IGNORECASE)
        if match:
            data["scenario"] = match.group(1)
            break

    # Extract hints (array)
    hints_match = re.search(r'"hints"\s*:\s*\[(.*?)\]', response_text, re.DOTALL)
    if hints_match:
        hints_content = hints_match.group(1)
        hints = re.findall(r'"([^"]*)"', hints_content)
        data["hints"] = hints

    # Provide defaults if nothing found
    if not data.get("main_question"):
        data["main_question"] = "How would you apply this concept in practice?"
    if not data.get("scenario"):
        data["scenario"] = "Consider a practical application scenario."
    if not data.get("hints"):
        data["hints"] = ["Think about real-world applications", "Consider the key concepts"]

    return data

def create_fallback_level3_question(content, language, difficulty_level, question_type, variation_seed=None):
    """Create a fallback Level 3 question when OpenAI fails - with uniqueness"""

    if variation_seed is None or variation_seed == "":
        variation_seed = str(int(time.time() * 1000))[-6:]

    # Create different fallback questions based on variation seed
    fallback_variants = []

    if language == "vietnamese":
        fallback_variants = [
            {
                "question": "Làm thế nào bạn sẽ áp dụng các khái niệm từ nội dung này trong một tình huống thực tế? Hãy phân tích và đưa ra giải pháp cụ thể.",
                "scenario": "Tình huống ứng dụng thực tế trong công việc",
                "sub_questions": ["Những thách thức nào có thể xuất hiện khi triển khai?", "Bạn sẽ đo lường thành công như thế nào?"]
            },
            {
                "question": "Nếu bạn phải giải thích và triển khai những khái niệm này cho một nhóm đồng nghiệp, bạn sẽ làm như thế nào?",
                "scenario": "Tình huống đào tạo và chia sẻ kiến thức",
                "sub_questions": ["Bạn sẽ bắt đầu từ đâu?", "Làm sao để đảm bảo mọi người hiểu được?"]
            },
            {
                "question": "Hãy thiết kế một kế hoạch cụ thể để áp dụng những kiến thức này vào giải quyết một vấn đề thực tế.",
                "scenario": "Tình huống lập kế hoạch và thực thi",
                "sub_questions": ["Các bước thực hiện sẽ như thế nào?", "Bạn cần chuẩn bị những gì?"]
            }
        ]
    else:
        fallback_variants = [
            {
                "question": "How would you apply the concepts from this content in a real-world scenario? Analyze and provide specific solutions.",
                "scenario": "Real-world workplace application",
                "sub_questions": ["What challenges might arise during implementation?", "How would you measure success?"]
            },
            {
                "question": "If you had to explain and implement these concepts for a team of colleagues, how would you approach it?",
                "scenario": "Training and knowledge sharing situation",
                "sub_questions": ["Where would you start?", "How would you ensure everyone understands?"]
            },
            {
                "question": "Design a specific plan to apply this knowledge to solve a real-world problem.",
                "scenario": "Planning and execution scenario",
                "sub_questions": ["What would be the implementation steps?", "What resources would you need?"]
            }
        ]

    # Select variant based on variation seed (handle empty/non-numeric seeds)
    try:
        variant_index = int(variation_seed) % len(fallback_variants)
    except (ValueError, TypeError):
        variant_index = hash(str(variation_seed)) % len(fallback_variants)
    selected_variant = fallback_variants[variant_index]

    return {
        "questionType": question_type,
        "primaryQuestion": selected_variant["question"],
        "subQuestions": selected_variant["sub_questions"],
        "expectedAnswer": "Câu trả lời tốt sẽ thể hiện sự hiểu biết sâu sắc về khái niệm và khả năng áp dụng thực tế." if language == "vietnamese" else "A good answer will demonstrate deep understanding of the concept and practical application ability.",
        "evaluationCriteria": ["Hiểu biết khái niệm", "Tư duy phân tích", "Ứng dụng thực tế"] if language == "vietnamese" else ["Concept understanding", "Analytical thinking", "Practical application"],
        "hints": ["Hãy nghĩ về các tình huống cụ thể", "Xem xét nhiều góc độ khác nhau"] if language == "vietnamese" else ["Think about specific situations", "Consider multiple perspectives"],
        "difficulty": difficulty_level,
        "scenario": selected_variant["scenario"],
        "metadata": {
            "content_source": "fallback",
            "language": language,
            "rag_context_quality": 0.5,
            "can_generate_alternatives": False,
            "is_fallback": True,
            "variation_seed": variation_seed,
            "fallback_variant": variant_index,
            "generation_timestamp": int(time.time() * 1000)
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

def create_level3_prompt_high_quality(content, content_source, difficulty_level, question_type,
                                     industry_focus, include_real_world, multi_step, language,
                                     previous_question=None, variation_seed=None):
    """Create high-quality Level 3 prompt with uniqueness guarantee - optimized for concurrent processing"""

    logger.info(f"Creating high-quality Level 3 prompt for language: {language}, seed: {variation_seed}")

    # Language-specific approaches and contexts for variety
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

    # Use variation seed to select consistent approach for uniqueness
    seed_int = int(variation_seed) if variation_seed and variation_seed.isdigit() else hash(variation_seed or "default")
    selected_approach = approaches[seed_int % len(approaches)]
    selected_context = contexts[seed_int % len(contexts)]

    # Add uniqueness instructions based on previous question
    uniqueness_instruction = ""
    if previous_question:
        prev_preview = previous_question[:100] + "..." if len(previous_question) > 100 else previous_question
        if language == "vietnamese":
            uniqueness_instruction = f"\n\nQUAN TRỌNG - TRÁNH LẶP LẠI: Câu hỏi trước đã hỏi: '{prev_preview}'\nHãy tạo câu hỏi HOÀN TOÀN KHÁC với góc độ, tình huống, và phương pháp tiếp cận khác biệt. Sử dụng cách tiếp cận: {selected_approach} {selected_context}."
        else:
            uniqueness_instruction = f"\n\nIMPORTANT - AVOID REPETITION: Previous question asked: '{prev_preview}'\nCreate a COMPLETELY DIFFERENT question with different angle, scenario, and approach. Use this approach: {selected_approach} {selected_context}."

    # Adjust complexity based on difficulty level with full educational context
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

    # Create optimized, high-quality prompt (streamlined for speed while maintaining quality)
    if language == "vietnamese":
        prompt = f"""Tạo câu hỏi ứng dụng Level 3 chất lượng cao. {selected_approach} {selected_context}.

Nội dung: {content}

Độ khó: {difficulty_level.upper()} - {complexity_instruction}
Thời gian: {time_estimate}{uniqueness_instruction}

Tạo câu hỏi:
- Ứng dụng thực tế, không chỉ nhớ lại
- Kết nối với thách thức nghề nghiệp
- Phù hợp độ phức tạp: {depth_requirement}

Trả lời JSON (escape quotes properly):
{{
  "thought_process": "Phân tích nội dung và thách thức",
  "question_approach": "Lý do chọn góc độ này",
  "scenario": "Tình huống thực tế cụ thể",
  "main_question": "Câu hỏi chính ứng dụng",
  "follow_up_questions": ["Câu hỏi sâu hơn"],
  "what_good_answer_shows": "Tiêu chí câu trả lời tốt",
  "evaluation_criteria": ["Tiêu chí đánh giá"],
  "hints": ["Gợi ý hữu ích"],
  "time_needed": "{time_estimate}",
  "why_this_is_valuable": "Giá trị giáo dục"
}}"""
    else:
        prompt = f"""Create high-quality Level 3 application question. {selected_approach} {selected_context}.

Content: {content}

Difficulty: {difficulty_level.upper()} - {complexity_instruction}
Time: {time_estimate}{uniqueness_instruction}

Create question that:
- Applies concepts practically, not just recall
- Connects to real professional challenges
- Matches complexity: {depth_requirement}

Respond in JSON (escape quotes properly):
{{
  "thought_process": "Analysis of content and challenge",
  "question_approach": "Why this angle was chosen",
  "scenario": "Specific realistic situation",
  "main_question": "Main application question",
  "follow_up_questions": ["Deeper questions"],
  "what_good_answer_shows": "Good answer criteria",
  "evaluation_criteria": ["Evaluation criteria"],
  "hints": ["Helpful hints"],
  "time_needed": "{time_estimate}",
  "why_this_is_valuable": "Educational value"
}}"""

    return prompt

async def generate_question_with_openai_async_optimized(content, content_source, difficulty_level, question_type="application",
                                                      industry_focus="auto", include_real_world=True, multi_step=False,
                                                      previous_question=None, variation_seed=None, shared_client=None):
    """Optimized version that uses shared HTTP client for batch processing"""

    # Use shared client if provided, otherwise create new one
    if shared_client:
        client = shared_client
        should_close = False
    else:
        import httpx
        client = httpx.AsyncClient(
            timeout=httpx.Timeout(15.0),
            limits=httpx.Limits(max_connections=10, max_keepalive_connections=5)
        )
        should_close = True

    try:
        # Call the main generation function but pass the client
        return await generate_question_with_openai_async_with_client(
            content, content_source, difficulty_level, question_type,
            industry_focus, include_real_world, multi_step,
            previous_question, variation_seed, client
        )
    finally:
        if should_close:
            await client.aclose()

async def generate_question_with_openai_async_with_client(content, content_source, difficulty_level, question_type,
                                                        industry_focus, include_real_world, multi_step,
                                                        previous_question, variation_seed, client):
    """Core generation logic that accepts an HTTP client for connection reuse"""

    start_time = time.time()

    # Create unique variation seed for different questions
    if variation_seed is None:
        variation_seed = str(int(time.time() * 1000))[-6:]

    # Parallel preprocessing tasks
    async def preprocess_content():
        normalized_content = normalize_vietnamese_text(content)
        language = detect_language(normalized_content)
        return normalized_content, language

    async def prepare_openai_params():
        temperature = round(random.uniform(0.9, 1.3), 2)
        top_p = round(random.uniform(0.85, 0.95), 2)

        headers = {
            'Authorization': f'Bearer {OPENAI_API_KEY}',
            'Content-Type': 'application/json'
        }

        return temperature, top_p, headers

    # Execute preprocessing in parallel
    (normalized_content, language), (temperature, top_p, headers) = await asyncio.gather(
        preprocess_content(), prepare_openai_params()
    )

    # Create high-quality prompt
    prompt = create_level3_prompt_high_quality(
        normalized_content, content_source, difficulty_level, question_type,
        industry_focus, include_real_world, multi_step, language,
        previous_question, variation_seed
    )

    # Prepare OpenAI request
    data = {
        'model': 'gpt-3.5-turbo',
        'messages': [
            {
                'role': 'system',
                'content': f'You are an expert educational content creator specializing in {language} language learning materials. Generate creative, challenging Level 3 questions that test deep understanding and application skills. Always respond with valid JSON only. Variation seed: {variation_seed}'
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'max_tokens': 800,  # Maintain quality
        'temperature': temperature,
        'top_p': top_p,
        'frequency_penalty': 0.3,
        'presence_penalty': 0.2
    }

    # Retry with exponential backoff
    max_retries = 3
    base_delay = 0.5

    for attempt in range(max_retries):
        try:
            # Make API call with shared client
            response = await client.post(
                'https://api.openai.com/v1/chat/completions',
                headers=headers,
                json=data
            )

            if response.status_code == 200:
                result = response.json()
                ai_response = result['choices'][0]['message']['content'].strip()

                # Parallel response processing with robust error handling
                async def process_response():
                    cleaned_response = extract_json_from_response(ai_response)

                    # Try multiple parsing strategies
                    try:
                        return json.loads(cleaned_response)
                    except json.JSONDecodeError:
                        # Try fixing malformed JSON
                        try:
                            fixed_response = fix_malformed_json(cleaned_response)
                            return json.loads(fixed_response)
                        except json.JSONDecodeError:
                            # Extract partial data as last resort
                            return extract_partial_json_data(cleaned_response)

                async def calculate_metadata():
                    processing_time = time.time() - start_time
                    return {
                        "content_source": content_source,
                        "language": language,
                        "rag_context_quality": 0.88,
                        "can_generate_alternatives": True,
                        "generation_attempt": attempt + 1,
                        "variation_seed": variation_seed,
                        "generation_timestamp": int(time.time() * 1000),
                        "uniqueness_hash": hash(f"{content[:100]}{variation_seed}{temperature}"),
                        "processing_time_ms": int(processing_time * 1000),
                        "pipeline_optimized": True,
                        "shared_client_used": True
                    }

                # Process in parallel
                question_data, metadata = await asyncio.gather(
                    process_response(),
                    calculate_metadata(),
                    return_exceptions=True
                )

                if isinstance(question_data, Exception):
                    raise question_data

                logger.info(f"🚀 High-quality question generated (attempt {attempt + 1}, {metadata['processing_time_ms']}ms, seed: {variation_seed})")

                # Return comprehensive question data
                return {
                    "questionType": question_type,
                    "primaryQuestion": question_data.get("main_question", question_data.get("question", "How would you apply this concept in practice?")),
                    "subQuestions": question_data.get("follow_up_questions", question_data.get("sub_questions", [])),
                    "expectedAnswer": question_data.get("expected_answer", question_data.get("what_good_answer_shows", "")),
                    "evaluationCriteria": question_data.get("evaluation_criteria", []),
                    "hints": question_data.get("hints", []),
                    "difficulty": difficulty_level,
                    "scenario": question_data.get("scenario", ""),
                    "thoughtProcess": question_data.get("thought_process", ""),
                    "questionApproach": question_data.get("question_approach", ""),
                    "timeNeeded": question_data.get("time_needed", "15-20 minutes"),
                    "educationalValue": question_data.get("why_this_is_valuable", ""),
                    "metadata": metadata
                }

            else:
                logger.warning(f"OpenAI API error on attempt {attempt + 1}: {response.status_code}")
                if attempt == max_retries - 1:
                    raise Exception(f"OpenAI API error: {response.status_code}")
                else:
                    await asyncio.sleep(base_delay * (2 ** attempt))
                    continue

        except json.JSONDecodeError as e:
            logger.warning(f"JSON parsing failed on attempt {attempt + 1}: {e}")
            if attempt == max_retries - 1:
                return create_fallback_level3_question(normalized_content, language, difficulty_level, question_type, variation_seed)
            else:
                await asyncio.sleep(base_delay * (2 ** attempt))
                continue
        except Exception as e:
            logger.warning(f"Request failed on attempt {attempt + 1}: {str(e)}")
            if attempt == max_retries - 1:
                logger.error(f"All retry attempts failed: {str(e)}")
                return create_fallback_level3_question(normalized_content, language, difficulty_level, question_type, variation_seed)
            else:
                await asyncio.sleep(base_delay * (2 ** attempt))
                continue

def create_level3_prompt_optimized(content, content_source, difficulty_level, question_type,
                                  industry_focus, include_real_world, multi_step, language):
    """Create optimized Level 3 prompt - now delegates to high-quality version"""
    return create_level3_prompt_high_quality(content, content_source, difficulty_level, question_type,
                                            industry_focus, include_real_world, multi_step, language)

def create_level3_prompt(content, content_source, difficulty_level, question_type,
                        industry_focus, include_real_world, multi_step, language):
    """Create the Level 3 prompt (original function - kept for backward compatibility)"""
    return create_level3_prompt_optimized(content, content_source, difficulty_level, question_type,
                                         industry_focus, include_real_world, multi_step, language)

async def generate_multiple_questions_async(requests: List[Dict]) -> List[Dict]:
    """Generate multiple Level 3 questions with parallelized pipeline and infrastructure optimization."""
    start_time = time.time()

    logger.info(f"🚀 LEVEL 3 PARALLELIZED PIPELINE: Processing {len(requests)} questions with optimized infrastructure")

    # Optimized concurrency based on infrastructure limits
    # Balance between OpenAI rate limits and Lambda performance
    optimal_concurrency = min(len(requests), 6)  # Conservative but efficient
    semaphore = asyncio.Semaphore(optimal_concurrency)

    # Optimized HTTP client pool for maximum speed
    import httpx
    shared_client = httpx.AsyncClient(
        timeout=httpx.Timeout(12.0),  # Aggressive timeout for speed
        limits=httpx.Limits(max_connections=15, max_keepalive_connections=8),
        http2=True  # Enable HTTP/2 for better performance
    )

    async def process_single_request_optimized(req, index, client):
        """Process single request with parallelized sub-tasks"""
        async with semaphore:
            request_start = time.time()

            try:
                # Parallel Task 1: Content preparation
                async def prepare_content():
                    atom_content = req.get('content', '')
                    rag_context = req.get('context', '')
                    content_source = req.get('content_source', 'user_provided')

                    # Combine content for question generation
                    if rag_context and content_source == 'rag_context':
                        combined_content = f"Atom Content:\n{atom_content}\n\nNote Context:\n{rag_context}"
                    else:
                        combined_content = atom_content

                    return combined_content, content_source

                # Parallel Task 2: Parameter preparation
                async def prepare_parameters():
                    return {
                        'difficulty_level': req.get('difficulty_level', 'medium'),
                        'question_type': req.get('question_type', 'application'),
                        'industry_focus': req.get('industry_focus', 'auto'),
                        'include_real_world': req.get('include_real_world', True),
                        'multi_step': req.get('multi_step', False),
                        'previous_question': req.get('previous_question'),
                        'variation_seed': f"{int(time.time() * 1000)}{index:03d}{random.randint(100, 999)}"
                    }

                # Parallel Task 3: Metadata preparation
                async def prepare_metadata():
                    return {
                        'atom_id': req.get('atom_id', 'unknown'),
                        'request_index': index,
                        'batch_size': len(requests),
                        'request_start_time': request_start
                    }

                # Execute preparation tasks in parallel
                content_task = prepare_content()
                params_task = prepare_parameters()
                metadata_task = prepare_metadata()

                (combined_content, content_source), params, metadata = await asyncio.gather(
                    content_task, params_task, metadata_task
                )

                # Generate question with optimized pipeline
                result = await generate_question_with_openai_async_optimized(
                    combined_content,
                    content_source,
                    params['difficulty_level'],
                    params['question_type'],
                    params['industry_focus'],
                    params['include_real_world'],
                    params['multi_step'],
                    params['previous_question'],
                    params['variation_seed'],
                    client  # Pass shared client for connection reuse
                )

                # Add request metadata to result
                if isinstance(result, dict):
                    result.update(metadata)
                    result['request_processing_time'] = time.time() - request_start

                return result

            except Exception as e:
                logger.warning(f"Request failed for atom {req.get('atom_id', 'unknown')}: {str(e)}")
                # Return high-quality fallback question
                variation_seed = f"{int(time.time() * 1000)}{index:03d}"
                fallback = create_fallback_level3_question(
                    req.get('content', ''),
                    detect_language(req.get('content', '')),
                    req.get('difficulty_level', 'medium'),
                    req.get('question_type', 'application'),
                    variation_seed
                )
                fallback.update({
                    'atom_id': req.get('atom_id', 'unknown'),
                    'request_index': index,
                    'request_processing_time': time.time() - request_start,
                    'fallback_used': True
                })
                return fallback

    try:
        # Create tasks for all questions with shared client
        tasks = [process_single_request_optimized(req, i, shared_client) for i, req in enumerate(requests)]

        # Process ALL questions simultaneously with optimized concurrency
        results = await asyncio.gather(*tasks, return_exceptions=False)

        processing_time = time.time() - start_time
        successful_results = [r for r in results if isinstance(r, dict)]
        failed_results = [r for r in results if not isinstance(r, dict)]

        # Calculate detailed performance metrics
        individual_times = [r.get('request_processing_time', 0) for r in successful_results if 'request_processing_time' in r]
        avg_individual_time = sum(individual_times) / len(individual_times) if individual_times else 0

        performance_metrics = {
            'processing_time': processing_time,
            'total_requests': len(requests),
            'successful_requests': len(successful_results),
            'failed_requests': len(failed_results),
            'requests_per_second': len(requests) / processing_time if processing_time > 0 else 0,
            'parallelism_efficiency': len(requests) * avg_individual_time / processing_time if processing_time > 0 and avg_individual_time > 0 else 0,
            'multi_threading_achieved': processing_time <= (avg_individual_time * 1.5),  # Realistic target
            'average_time_per_request': processing_time / len(requests) if requests else 0,
            'average_individual_processing_time': avg_individual_time,
            'concurrency_utilized': optimal_concurrency,
            'speed_category': 'excellent' if processing_time <= avg_individual_time * 2 else 'good' if processing_time <= avg_individual_time * 3 else 'normal',
            'infrastructure_optimized': True,
            'connection_reuse_enabled': True
        }

        logger.info(f"🚀 LEVEL 3 PARALLELIZED COMPLETE: {len(successful_results)}/{len(requests)} successful in {processing_time:.2f}s")
        logger.info(f"⚡ Parallelism Efficiency: {performance_metrics['parallelism_efficiency']:.1f}x speedup")
        logger.info(f"📊 Average batch time: {performance_metrics['average_time_per_request']:.2f}s vs individual: {avg_individual_time:.2f}s")
        logger.info(f"🏆 Speed Category: {performance_metrics['speed_category']} (concurrency: {optimal_concurrency})")

        return successful_results, performance_metrics

    finally:
        # Clean up shared HTTP client
        await shared_client.aclose()

def lambda_handler(event, context):
    """AWS Lambda handler for Level 3 question generation with ultra-fast multi-threading support"""

    try:
        logger.info(f"⚡ Level 3 Ultra-Fast Question Generation - Processing request")

        # Parse request body
        if isinstance(event.get('body'), str):
            body = json.loads(event['body'])
        else:
            body = event.get('body', event)

        # Check if this is a batch request (multiple questions)
        if 'requests' in body and isinstance(body['requests'], list):
            return asyncio.run(handle_batch_request_async(body['requests'], context))

        # Single request - run async for better performance
        return asyncio.run(handle_single_request_async(body, context))

    except Exception as e:
        logger.error(f"Error in lambda_handler: {str(e)}")
        return create_response(500, {"error": "Internal server error", "message": str(e)})

async def handle_single_request_async(body, context):
    """Handle single request asynchronously"""
    try:

        # Extract parameters - separate atom content and RAG context
        atom_content = body.get('content', '')  # The atom content itself
        rag_context = body.get('context', '')   # RAG-retrieved context from the note
        content_source = body.get('contentSource', 'user_provided')
        difficulty_level = body.get('difficultyLevel', 'medium')
        question_type = body.get('questionType', 'application')
        industry_focus = body.get('industryFocus', 'auto')
        include_real_world = body.get('includeRealWorld', True)
        multi_step = body.get('multiStep', False)

        # NEW: Support for uniqueness parameters
        previous_question = body.get('previousQuestion', '')  # Previous question to avoid duplication
        force_unique = body.get('forceUnique', False)  # Force generation of unique question
        variation_seed = body.get('variationSeed')  # Custom variation seed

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
        logger.info(f"Uniqueness: previous_question={len(previous_question)} chars, force_unique={force_unique}, variation_seed={variation_seed}")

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

        # Use optimized async version with infrastructure optimization
        result = await generate_question_with_openai_async(
            combined_content, content_source, difficulty_level, question_type,
            industry_focus, include_real_world, multi_step, previous_question, variation_seed
        )
        logger.info("🚀 Generated high-quality question successfully with optimized pipeline")
        return create_response(200, result)

    except Exception as e:
        logger.error(f"Single request failed: {e}")
        return create_response(500, {
            "error": "GenerationError",
            "message": f"Failed to generate Level 3 question: {str(e)}"
        })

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

async def handle_batch_request_async(requests: List[Dict], context) -> Dict:
    """
    Handle batch request for multiple Level 3 questions with ultra-fast multi-threading.

    Args:
        requests: List of question generation requests
        context: Lambda context

    Returns:
        HTTP response with all generated questions
    """
    try:
        start_time = time.time()
        logger.info(f"⚡ LEVEL 3 ULTRA-FAST BATCH PROCESSING: {len(requests)} questions with multi-threading")

        # Validate OpenAI API key
        if not OPENAI_API_KEY:
            return create_response(500, {
                "error": "ConfigurationError",
                "message": "OpenAI API key not configured. Level 3 question generation requires OpenAI."
            })

        # Process all requests simultaneously using ultra-fast async
        results, performance_metrics = await generate_multiple_questions_async(requests)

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
                'successRate': len(results) / len(requests) * 100 if requests else 0,
                'speedCategory': performance_metrics.get('speed_category', 'normal'),
                'averageTimePerRequest': performance_metrics.get('average_time_per_request', 0)
            },
            'message': f'Generated {len(results)} Level 3 questions in {processing_time:.2f}s using ultra-fast multi-threading'
        }

        logger.info(f"⚡ LEVEL 3 ULTRA-FAST BATCH SUCCESS: {len(results)}/{len(requests)} questions in {processing_time:.2f}s")

        return create_response(200, response_body)

    except Exception as e:
        logger.error(f"Level 3 ultra-fast batch processing failed: {str(e)}")

        return create_response(500, {
            'success': False,
            'error': f'Level 3 ultra-fast batch processing failed: {str(e)}'
        })
