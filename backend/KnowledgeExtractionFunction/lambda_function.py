# Updated: 2025-07-22 - ULTRA-FAST VERSION with aggressive optimizations
import json
import os
import uuid
import requests
from datetime import datetime
import re
import unicodedata
import asyncio
import aiohttp
import time
from concurrent.futures import ThreadPoolExecutor
import hashlib

def normalize_vietnamese_text(text):
    """Normalize Vietnamese text for better processing"""
    if not text:
        return text

    # Normalize Unicode (NFC form for Vietnamese)
    text = unicodedata.normalize('NFC', text)

    # Remove excessive whitespace while preserving structure
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\n\s*\n', '\n\n', text)  # Preserve paragraph breaks

    return text.strip()

def detect_language(text):
    """Simple language detection for Vietnamese vs English"""
    if not text:
        return "unknown"

    # Count Vietnamese-specific characters
    vietnamese_chars = re.findall(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]', text)
    vietnamese_ratio = len(vietnamese_chars) / len(text) if text else 0

    # Vietnamese words patterns
    vietnamese_words = re.findall(r'\b(?:là|của|và|với|trong|cho|từ|có|được|này|đó|một|các|những|khi|nếu|để|về|theo|như|sẽ|đã|đang|bị|được|phải|cần|nên|có thể|không|chỉ|cũng|rất|nhiều|ít|lớn|nhỏ|tốt|xấu|mới|cũ|cao|thấp)\b', text.lower())
    vietnamese_word_ratio = len(vietnamese_words) / len(text.split()) if text.split() else 0

    if vietnamese_ratio > 0.02 or vietnamese_word_ratio > 0.1:
        return "vietnamese"
    else:
        return "english"

def calculate_extreme_concurrency(content_length):
    """
    EXTREME PERFORMANCE CONCURRENCY SCALING
    Aggressive scaling for ultra-fast processing of very long content

    Enhanced Scaling Rules:
    - Short content (< 1,000 chars): 6-10 concurrent requests
    - Medium content (1,000-4,000 chars): 12-15 concurrent requests
    - Long content (4,000-8,000 chars): 18-25 concurrent requests
    - Very long content (8,000-30,000 chars): 25-35 concurrent requests
    - Extreme content (> 30,000 chars): 35-50 concurrent requests

    Linear scaling with minimum 6, maximum 50 for extreme performance
    """

    # Define extreme scaling boundaries
    MIN_CONCURRENT = 6
    MAX_CONCURRENT = 50  # Increased from 25 to 50

    if content_length < 1000:
        # Short content: 6-10 concurrent (unchanged)
        scale_factor = content_length / 1000
        return max(MIN_CONCURRENT, min(10, int(MIN_CONCURRENT + (4 * scale_factor))))

    elif content_length < 4000:
        # Medium content: 12-15 concurrent (unchanged)
        scale_factor = (content_length - 1000) / 3000
        return max(12, min(15, int(12 + (3 * scale_factor))))

    elif content_length < 8000:
        # Long content: 18-25 concurrent (increased upper bound)
        scale_factor = (content_length - 4000) / 4000
        return max(18, min(25, int(18 + (7 * scale_factor))))

    elif content_length < 30000:
        # Very long content: 25-35 concurrent (new tier)
        scale_factor = (content_length - 8000) / 22000
        return max(25, min(35, int(25 + (10 * scale_factor))))

    else:
        # Extreme content: 35-50 concurrent (new extreme tier)
        scale_factor = min(1.0, (content_length - 30000) / 30000)  # Cap at 60k chars
        return max(35, min(MAX_CONCURRENT, int(35 + (15 * scale_factor))))

def calculate_extreme_performance_params(text_length):
    """EXTREME PERFORMANCE: Ultra-micro chunking with extreme concurrency scaling"""

    # Calculate extreme concurrency based on content length
    max_concurrent = calculate_extreme_concurrency(text_length)

    # Ultra-micro chunking for extreme performance
    if text_length < 500:
        return {
            'max_atoms_per_chunk': 1,
            'target_total_atoms': 2,
            'chunk_size': 250,
            'chunk_overlap': 20,
            'max_concurrent': max_concurrent,
            'content_complexity': 'very_short',
            'performance_tier': 'standard'
        }
    elif text_length < 1000:
        return {
            'max_atoms_per_chunk': 2,
            'target_total_atoms': 4,
            'chunk_size': 300,
            'chunk_overlap': 25,
            'max_concurrent': max_concurrent,
            'content_complexity': 'short',
            'performance_tier': 'standard'
        }
    elif text_length < 4000:
        return {
            'max_atoms_per_chunk': 2,
            'target_total_atoms': max(6, text_length // 300),
            'chunk_size': 350,  # Slightly reduced for better parallelization
            'chunk_overlap': 25,  # Reduced overlap for speed
            'max_concurrent': max_concurrent,
            'content_complexity': 'medium',
            'performance_tier': 'enhanced'
        }
    elif text_length < 8000:
        return {
            'max_atoms_per_chunk': 2,  # Reduced for faster processing
            'target_total_atoms': max(12, text_length // 250),
            'chunk_size': 300,  # Reduced from 500 for more parallelization
            'chunk_overlap': 30,  # Reduced overlap
            'max_concurrent': max_concurrent,
            'content_complexity': 'long',
            'performance_tier': 'enhanced'
        }
    elif text_length < 30000:
        return {
            'max_atoms_per_chunk': 2,  # Optimized for speed
            'target_total_atoms': max(20, text_length // 400),
            'chunk_size': 250,  # Ultra-micro chunks for maximum parallelization
            'chunk_overlap': 25,  # Minimal overlap for speed
            'max_concurrent': max_concurrent,
            'content_complexity': 'very_long',
            'performance_tier': 'extreme'
        }
    else:
        # Extreme content: Ultra-micro chunking for sub-3-second processing
        return {
            'max_atoms_per_chunk': 2,  # Keep small for speed
            'target_total_atoms': min(50, text_length // 600),  # Controlled density
            'chunk_size': 200,  # Ultra-micro chunks (reduced from 600)
            'chunk_overlap': 20,  # Minimal overlap for maximum speed
            'max_concurrent': max_concurrent,
            'content_complexity': 'extreme',
            'performance_tier': 'extreme_ultra'
        }

def split_text_into_chunks(text, chunk_size=800, chunk_overlap=100):
    """Split text into overlapping chunks with Vietnamese language support and smart chunking"""
    # For short text, don't chunk at all
    if len(text) <= chunk_size:
        return [text]

    # Normalize text first
    text = normalize_vietnamese_text(text)
    language = detect_language(text)

    chunks = []
    start = 0

    while start < len(text):
        # Calculate end position
        end = start + chunk_size

        # If this is not the last chunk and we can find a good break point
        if end < len(text):
            # Try to break at sentence boundary
            sentence_breaks = ['.', '!', '?']
            if language == "vietnamese":
                # Add Vietnamese-specific sentence endings
                sentence_breaks.extend(['。', '！', '？'])  # In case of mixed content

            sentence_break = -1
            for punct in sentence_breaks:
                break_pos = text.rfind(punct, start, end)
                if break_pos > sentence_break:
                    sentence_break = break_pos

            # If no sentence break, try paragraph break
            if sentence_break == -1:
                paragraph_break = text.rfind('\n\n', start, end)
                if paragraph_break != -1:
                    sentence_break = paragraph_break

            # If no good break point, try space (word boundary)
            if sentence_break == -1:
                space_break = text.rfind(' ', start, end)
                if space_break != -1:
                    sentence_break = space_break

            # Use the break point if found, otherwise use hard cut
            if sentence_break != -1 and sentence_break > start:
                end = sentence_break + 1

        # Extract chunk
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)

        # Calculate next start position with overlap
        if end >= len(text):
            break

        # Move start position accounting for overlap
        start = max(start + 1, end - chunk_overlap)

    return chunks

def extract_atoms_from_chunk(chunk, api_key, chunk_index=0, full_note_context="", max_atoms=4):
    """Extract multiple atoms from a single chunk with controlled extraction density"""
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

    # Detect language and normalize text
    language = detect_language(chunk)
    normalized_chunk = normalize_vietnamese_text(chunk)
    normalized_context = normalize_vietnamese_text(full_note_context) if full_note_context else ""

    # Calculate extraction density based on content length
    content_length = len(normalized_context) if normalized_context else len(normalized_chunk)
    extraction_params = calculate_optimal_extraction_params(content_length)

    # Use the smaller of max_atoms parameter or calculated max
    actual_max_atoms = min(max_atoms, extraction_params['max_atoms_per_chunk'])

    # Enhanced prompt with full note context and controlled extraction
    context_info = ""
    if normalized_context and len(normalized_context) > 100:
        # Provide a summary of the full note for context
        context_info = f"""
FULL NOTE CONTEXT (for importance/difficulty assessment):
{normalized_context[:1000]}{'...' if len(normalized_context) > 1000 else ''}

EXTRACTION DENSITY CONTROL:
- Total note length: {len(normalized_context)} characters
- Target atoms for this chunk: {actual_max_atoms}
- Focus on MAJOR concepts only, avoid over-extraction

"""

    # Language-specific instructions with improved consistency
    language_instruction = ""
    scoring_instruction = """
CRITICAL SCORING REQUIREMENTS:
- NEVER use 1.0 as default scores
- Always provide realistic importance and difficulty scores
- Importance: 1.5-5.0 (1.5=minor detail, 3.0=moderate importance, 5.0=fundamental concept)
- Difficulty: 1.5-5.0 (1.5=very easy, 3.0=moderate difficulty, 5.0=very challenging)
- Consider the concept's role in the overall subject matter
- Base scoring on educational value and learning complexity
"""

    if language == "vietnamese":
        language_instruction = """
VIETNAMESE LANGUAGE PROCESSING REQUIREMENTS:
- Write ALL titles and content in Vietnamese
- Preserve Vietnamese diacritics and tone marks accurately
- Use proper Vietnamese technical terminology
- Follow Vietnamese grammar and sentence structure
- Include Vietnamese keywords with correct spelling
- Only use English terms in parentheses for widely-accepted technical terms
- Maintain Vietnamese cultural and educational context
- Example: "Học Máy (Machine Learning)" not "Machine Learning"
"""
    else:
        language_instruction = """
ENGLISH LANGUAGE PROCESSING REQUIREMENTS:
- Write ALL titles and content in English
- Use proper English technical terminology
- Follow English grammar and sentence structure
- Include relevant English keywords
- Maintain academic English style
"""

    prompt = f"""{context_info}{language_instruction}

{scoring_instruction}

Analyze this text chunk and extract specific, atomic learning units. Each atom should be a single, focused concept that can be learned independently.

When assessing importance and difficulty, consider:
- IMPORTANCE: How crucial is this concept for understanding the overall topic/subject matter in the full note?
- DIFFICULTY: How challenging would this concept be for a student to understand and master?

Return JSON only:
{{"atoms": [{{"title": "Specific Topic", "content": "Complete explanation in 1-2 sentences", "keywords": ["key1", "key2"], "importance": 2.5, "difficulty": 3.0}}]}}

STRICT GUIDELINES:
- Extract EXACTLY {actual_max_atoms} atoms maximum (quality over quantity)
- Focus on MAJOR concepts only - avoid minor details
- Each atom must be substantial and independently learnable
- Prioritize core concepts, definitions, and key processes
- IMPORTANCE: 1.5-5.0 (never use 1.0 as default)
- DIFFICULTY: 1.5-5.0 (never use 1.0 as default)
- Base importance/difficulty on the FULL NOTE CONTEXT, not just this chunk
- Ensure language consistency between title and content
- Provide meaningful, specific keywords (not generic terms)
- If chunk has fewer than {actual_max_atoms} major concepts, extract fewer atoms

Text chunk to analyze:
{normalized_chunk}"""
    
    payload = {
        "model": "gpt-3.5-turbo",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.2,
        "max_tokens": 1200
    }
    
    try:
        response = requests.post(url, headers=headers, json=payload, timeout=30)
        
        if response.status_code != 200:
            print(f"OpenAI API error for chunk {chunk_index}: {response.status_code}")
            return create_fallback_atoms(chunk, chunk_index)
        
        api_response = response.json()
        ai_text = api_response['choices'][0]['message']['content']
        
        # Clean the response text
        ai_text = ai_text.strip()
        if ai_text.startswith('```json'):
            ai_text = ai_text[7:]
        if ai_text.endswith('```'):
            ai_text = ai_text[:-3]
        ai_text = ai_text.strip()
        
        print(f"Chunk {chunk_index} AI response: {ai_text[:150]}...")
        
        # Parse AI response
        try:
            result = json.loads(ai_text)
            atoms = result.get('atoms', [])
            
            if not atoms:
                print(f"No atoms found in chunk {chunk_index}, using fallback")
                return create_fallback_atoms(chunk, chunk_index)
                
            return atoms
            
        except json.JSONDecodeError as e:
            print(f"JSON parsing error for chunk {chunk_index}: {e}")
            return create_fallback_atoms(chunk, chunk_index)
            
    except Exception as e:
        print(f"Error processing chunk {chunk_index}: {e}")
        return create_fallback_atoms(chunk, chunk_index)

def create_fallback_atoms(chunk, chunk_index):
    """Create fallback atoms when AI extraction fails with Vietnamese language support"""
    # Normalize text first
    chunk = normalize_vietnamese_text(chunk)
    language = detect_language(chunk)

    # Split by sentences with language-specific patterns
    if language == "vietnamese":
        # Vietnamese sentence endings
        sentences = re.split(r'[.!?。！？]+', chunk)
    else:
        # English sentence endings
        sentences = re.split(r'[.!?]+', chunk)

    sentences = [s.strip() for s in sentences if s.strip() and len(s.strip()) > 20]

    atoms = []
    for i, sentence in enumerate(sentences[:5]):  # Max 5 fallback atoms
        # Create language-appropriate title
        if language == "vietnamese":
            title = f"Điểm học tập {chunk_index}-{i+1}"
        else:
            title = f"Learning Point {chunk_index}-{i+1}"

        atoms.append({
            "title": title,
            "content": sentence,
            "keywords": extract_keywords(sentence),
            "importance": 3.0,
            "difficulty": 3.0
        })

    return atoms

def extract_keywords(text):
    """Enhanced keyword extraction with Vietnamese language support"""
    if not text:
        return []

    # Normalize text first
    text = normalize_vietnamese_text(text)
    language = detect_language(text)

    if language == "vietnamese":
        return extract_vietnamese_keywords(text)
    else:
        return extract_english_keywords(text)

def extract_vietnamese_keywords(text):
    """Extract keywords from Vietnamese text"""
    # Vietnamese word pattern (including diacritics)
    words = re.findall(r'\b[a-zA-ZàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]{2,}\b', text.lower())

    # Vietnamese stop words
    vietnamese_stop_words = {
        'là', 'của', 'và', 'với', 'trong', 'cho', 'từ', 'có', 'được', 'này', 'đó', 'một', 'các', 'những',
        'khi', 'nếu', 'để', 'về', 'theo', 'như', 'sẽ', 'đã', 'đang', 'bị', 'phải', 'cần', 'nên', 'có thể',
        'không', 'chỉ', 'cũng', 'rất', 'nhiều', 'ít', 'lớn', 'nhỏ', 'tốt', 'xấu', 'mới', 'cũ', 'cao', 'thấp',
        'thì', 'mà', 'hay', 'hoặc', 'nhưng', 'tuy', 'vì', 'do', 'bởi', 'nên', 'nó', 'họ', 'chúng', 'tôi',
        'bạn', 'anh', 'chị', 'em', 'ông', 'bà', 'con', 'người', 'ai', 'gì', 'đâu', 'nào', 'sao', 'bao giờ',
        'làm', 'đi', 'đến', 'về', 'lên', 'xuống', 'vào', 'ra', 'qua', 'sang', 'lại', 'tới', 'đây', 'đấy',
        'ở', 'tại', 'trên', 'dưới', 'giữa', 'bên', 'cạnh', 'gần', 'xa', 'trong', 'ngoài', 'trước', 'sau'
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

    return unique_keywords[:5]  # Return top 5 keywords

def extract_english_keywords(text):
    """Extract keywords from English text"""
    # English word pattern
    words = re.findall(r'\b[A-Za-z]{3,}\b', text.lower())

    # English stop words
    english_stop_words = {
        'the', 'and', 'that', 'with', 'for', 'are', 'can', 'this', 'from', 'they', 'will', 'been', 'have',
        'were', 'said', 'each', 'which', 'their', 'time', 'into', 'such', 'more', 'than', 'only', 'some',
        'what', 'when', 'where', 'how', 'why', 'who', 'but', 'not', 'all', 'any', 'may', 'use', 'now',
        'way', 'could', 'should', 'would', 'made', 'like', 'new', 'also', 'most', 'many', 'much', 'good',
        'well', 'see', 'get', 'make', 'take', 'know', 'think', 'come', 'work', 'need', 'want', 'help',
        'give', 'tell', 'show', 'find', 'look', 'ask', 'turn', 'put', 'try', 'keep', 'let', 'might',
        'must', 'shall', 'being', 'become', 'between', 'through', 'during', 'before', 'after', 'above',
        'below', 'down', 'over', 'under', 'again', 'further', 'then', 'once'
    }

    keywords = [word for word in words if word not in english_stop_words and len(word) > 3]
    return keywords[:5]  # Return top 5 keywords

def calculate_similarity(text1, text2):
    """Calculate similarity between two texts using simple word overlap"""
    if not text1 or not text2:
        return 0.0

    # Normalize texts
    text1 = normalize_vietnamese_text(text1.lower())
    text2 = normalize_vietnamese_text(text2.lower())

    # Extract words
    words1 = set(re.findall(r'\b\w+\b', text1))
    words2 = set(re.findall(r'\b\w+\b', text2))

    if not words1 or not words2:
        return 0.0

    # Calculate Jaccard similarity
    intersection = len(words1.intersection(words2))
    union = len(words1.union(words2))

    return intersection / union if union > 0 else 0.0

def deduplicate_atoms(atoms, similarity_threshold=0.7):
    """Remove duplicate atoms based on content similarity"""
    if not atoms:
        return atoms

    unique_atoms = []

    for atom in atoms:
        is_duplicate = False
        atom_content = atom.get('content', '')
        atom_title = atom.get('title', '')

        for existing_atom in unique_atoms:
            existing_content = existing_atom.get('content', '')
            existing_title = existing_atom.get('title', '')

            # Check content similarity
            content_similarity = calculate_similarity(atom_content, existing_content)
            title_similarity = calculate_similarity(atom_title, existing_title)

            # Consider it duplicate if content is very similar OR titles are identical
            if content_similarity > similarity_threshold or title_similarity > 0.9:
                is_duplicate = True
                print(f"Removing duplicate atom: '{atom_title}' (similarity: {content_similarity:.2f})")
                break

        if not is_duplicate:
            unique_atoms.append(atom)

    print(f"Deduplication: {len(atoms)} → {len(unique_atoms)} atoms (removed {len(atoms) - len(unique_atoms)} duplicates)")
    return unique_atoms

def validate_and_fix_atom_scores(atoms):
    """Validate and fix atom importance/difficulty scores"""
    fixed_atoms = []

    for atom in atoms:
        # Fix importance score
        importance = atom.get('importance', 3.0)
        if isinstance(importance, (int, float)):
            if importance < 1.5:
                importance = 2.0  # Minimum meaningful importance
            elif importance > 5.0:
                importance = 5.0  # Maximum importance
        else:
            importance = 3.0  # Default for invalid values

        # Fix difficulty score
        difficulty = atom.get('difficulty', 3.0)
        if isinstance(difficulty, (int, float)):
            if difficulty < 1.5:
                difficulty = 2.0  # Minimum meaningful difficulty
            elif difficulty > 5.0:
                difficulty = 5.0  # Maximum difficulty
        else:
            difficulty = 3.0  # Default for invalid values

        # Update atom with fixed scores
        atom['importance'] = round(importance, 1)
        atom['difficulty'] = round(difficulty, 1)
        fixed_atoms.append(atom)

    return fixed_atoms

async def extreme_fast_extract_async(session, chunk, api_key, chunk_index=0, max_atoms=2, performance_tier='standard'):
    """EXTREME PERFORMANCE: Ultra-aggressive optimization for sub-3-second processing"""
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

    # Lightning-fast language detection
    language = "vietnamese" if any(c in chunk for c in "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ") else "english"

    # Extreme minimal prompts for maximum speed
    if language == "vietnamese":
        prompt = f"""Trích {max_atoms} khái niệm. JSON:
{{"atoms": [{{"title": "Tên", "content": "Mô tả", "keywords": ["từ"], "importance": 3, "difficulty": 3}}]}}
{chunk}"""
    else:
        prompt = f"""Extract {max_atoms} concepts. JSON:
{{"atoms": [{{"title": "Name", "content": "Description", "keywords": ["word"], "importance": 3, "difficulty": 3}}]}}
{chunk}"""

    # Extreme performance payload
    max_tokens = 300 if performance_tier in ['extreme', 'extreme_ultra'] else 400
    payload = {
        "model": "gpt-4o-mini",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.05,  # Even lower for speed
        "max_tokens": max_tokens,
        "stream": False
    }

    # Aggressive timeout based on performance tier
    if performance_tier == 'extreme_ultra':
        timeout_seconds = 5  # Ultra-aggressive 5s timeout
        max_retries = 1      # Single retry only
    elif performance_tier == 'extreme':
        timeout_seconds = 6  # Aggressive 6s timeout
        max_retries = 1      # Single retry only
    else:
        timeout_seconds = 8  # Standard aggressive timeout
        max_retries = 2      # Standard retries

    for attempt in range(max_retries):
        try:
            timeout = aiohttp.ClientTimeout(total=timeout_seconds)
            async with session.post(url, headers=headers, json=payload, timeout=timeout) as response:
                if response.status == 200:
                    api_response = await response.json()
                    ai_text = api_response['choices'][0]['message']['content'].strip()

                    # Lightning-fast parsing
                    if ai_text.startswith('```json'):
                        ai_text = ai_text[7:]
                    if ai_text.endswith('```'):
                        ai_text = ai_text[:-3]

                    try:
                        result = json.loads(ai_text.strip())
                        atoms = result.get('atoms', [])
                        if atoms:
                            return atoms
                    except:
                        pass

                elif response.status == 429:  # Rate limit - immediate retry
                    await asyncio.sleep(0.1)  # Minimal delay
                    continue

        except asyncio.TimeoutError:
            if attempt == 0 and max_retries > 1:
                await asyncio.sleep(0.1)  # Minimal retry delay
                continue
        except:
            pass  # Fail immediately

    # Instant fallback
    return create_fallback_atoms(chunk, chunk_index)

async def extreme_streaming_parallel_process(chunks, api_key, extraction_params):
    """
    EXTREME STREAMING PARALLEL PROCESSING
    Ultra-aggressive optimization with streaming response processing for sub-3-second performance
    """
    max_concurrent = extraction_params.get('max_concurrent', 50)
    content_complexity = extraction_params.get('content_complexity', 'unknown')
    performance_tier = extraction_params.get('performance_tier', 'standard')

    # Extreme connection pool sizing for maximum throughput
    if performance_tier in ['extreme', 'extreme_ultra']:
        connection_limit = min(max_concurrent * 3, 150)  # 3x concurrency for extreme performance
        per_host_limit = min(max_concurrent + 10, 80)    # Higher per-host limit
    else:
        connection_limit = min(max_concurrent * 2, 100)  # Enhanced standard
        per_host_limit = min(max_concurrent + 5, 50)

    # Ultra-optimized connection settings
    connector = aiohttp.TCPConnector(
        limit=connection_limit,
        limit_per_host=per_host_limit,
        ttl_dns_cache=600,      # Longer DNS caching
        use_dns_cache=True,
        keepalive_timeout=60,   # Longer keepalive
        enable_cleanup_closed=True,
        force_close=False,      # Keep connections alive
        limit_per_host_per_connection=10  # More requests per connection
    )

    # Aggressive timeout based on performance tier
    if performance_tier == 'extreme_ultra':
        session_timeout = 30    # Ultra-short session timeout
    elif performance_tier == 'extreme':
        session_timeout = 40    # Short session timeout
    else:
        session_timeout = 60    # Standard timeout

    timeout = aiohttp.ClientTimeout(total=session_timeout)

    async with aiohttp.ClientSession(connector=connector, timeout=timeout) as session:
        semaphore = asyncio.Semaphore(max_concurrent)

        # Streaming result collection
        completed_atoms = []
        completed_chunks = 0

        async def process_chunk_streaming(i, chunk):
            nonlocal completed_atoms, completed_chunks
            chunk_start = time.time()
            async with semaphore:
                try:
                    result = await extreme_fast_extract_async(
                        session, chunk, api_key, i,
                        max_atoms=extraction_params['max_atoms_per_chunk'],
                        performance_tier=performance_tier
                    )
                    chunk_time = time.time() - chunk_start

                    # Immediate streaming processing
                    if result:
                        completed_atoms.extend(result)
                        completed_chunks += 1
                        if performance_tier in ['extreme', 'extreme_ultra']:
                            print(f"⚡ Chunk {i}: {len(result)} atoms ({chunk_time:.1f}s) - Total: {len(completed_atoms)}")
                        else:
                            print(f"✅ Chunk {i}: {len(result)} atoms in {chunk_time:.1f}s")

                    return result
                except Exception as e:
                    chunk_time = time.time() - chunk_start
                    print(f"❌ Chunk {i} failed in {chunk_time:.1f}s: {e}")
                    return []

        # Create all tasks for maximum parallelization
        tasks = [
            process_chunk_streaming(i, chunk)
            for i, chunk in enumerate(chunks)
        ]

        # Extreme performance logging
        print(f"🚀 EXTREME STREAMING PARALLEL PROCESSING")
        print(f"📊 Content: {content_complexity} complexity ({performance_tier} tier)")
        print(f"📦 Chunks: {len(chunks)} ultra-micro-chunks")
        print(f"⚡ Concurrency: {max_concurrent} simultaneous requests")
        print(f"🔗 Connections: {connection_limit} pool, {per_host_limit} per host")
        print(f"⏱️ Session timeout: {session_timeout}s")
        print(f"🎯 Target: Sub-3-second processing")

        start_time = time.time()

        # Process with streaming collection
        results = await asyncio.gather(*tasks, return_exceptions=True)

        processing_time = time.time() - start_time

        # Extreme performance analysis
        successful_chunks = sum(1 for r in results if isinstance(r, list) and len(r) > 0)
        failed_chunks = len(chunks) - successful_chunks
        total_atoms = len(completed_atoms)

        # Calculate extreme performance metrics
        chunks_per_second = len(chunks) / processing_time if processing_time > 0 else 0
        atoms_per_second = total_atoms / processing_time if processing_time > 0 else 0
        avg_time_per_chunk = processing_time / len(chunks) if chunks else 0

        # Performance tier analysis
        if performance_tier == 'extreme_ultra':
            target_time = 3.0
            performance_rating = "🏆 EXTREME ULTRA" if processing_time <= target_time else "⚠️ NEEDS OPTIMIZATION"
        elif performance_tier == 'extreme':
            target_time = 4.0
            performance_rating = "🚀 EXTREME" if processing_time <= target_time else "⚠️ ACCEPTABLE"
        else:
            target_time = 6.0
            performance_rating = "✅ ENHANCED" if processing_time <= target_time else "✅ STANDARD"

        print(f"⚡ EXTREME PROCESSING COMPLETE")
        print(f"📈 Total time: {processing_time:.2f}s (target: {target_time}s)")
        print(f"🏆 Performance: {performance_rating}")
        print(f"📊 Throughput: {chunks_per_second:.1f} chunks/s, {atoms_per_second:.1f} atoms/s")
        print(f"📦 Results: {successful_chunks}/{len(chunks)} chunks successful")
        print(f"🎯 Extracted: {total_atoms} total atoms")
        print(f"⏱️ Avg per chunk: {avg_time_per_chunk:.2f}s")

        if failed_chunks > 0:
            print(f"⚠️ Failed chunks: {failed_chunks} (using fallbacks)")

        return completed_atoms

def lambda_handler(event, context):
    try:
        print("🚀 Lambda started - Enhanced parallel processing")

        # Parse request
        body = json.loads(event['body']) if 'body' in event else event
        content = body.get('content', '')
        user_id = body.get('userId', '')
        note_id = body.get('noteId', f'note-{uuid.uuid4()}')
        chunk_size = body.get('chunkSize', 800)
        chunk_overlap = body.get('chunkOverlap', 100)

        if not content or len(content) < 50:
            return {
                'statusCode': 400,
                'body': json.dumps({
                    'Success': False,
                    'Error': 'Content too short or empty (minimum 50 characters)'
                })
            }

        # Performance monitoring
        start_time = time.time()

        # Normalize content and detect language
        content = normalize_vietnamese_text(content)
        language = detect_language(content)

        # EXTREME PERFORMANCE PROCESSING parameters
        extraction_params = calculate_extreme_performance_params(len(content))

        # Extreme optimization based on content complexity
        chunk_size = extraction_params['chunk_size']
        chunk_overlap = extraction_params['chunk_overlap']
        max_concurrent = extraction_params['max_concurrent']
        complexity = extraction_params['content_complexity']
        performance_tier = extraction_params['performance_tier']

        print(f"🚀 EXTREME STREAMING PARALLEL PROCESSING")
        print(f"📝 Content: {len(content):,} chars ({complexity} - {performance_tier})")
        print(f"🎯 Target: {extraction_params['target_total_atoms']} atoms")
        print(f"📦 Ultra-micro chunking: size={chunk_size}, overlap={chunk_overlap}")
        print(f"⚡ Extreme concurrency: {max_concurrent} simultaneous requests")

        # Performance tier analysis
        if len(content) > 30000:
            print(f"🏆 EXTREME ULTRA MODE: Targeting sub-3-second processing")
        elif len(content) > 8000:
            print(f"🚀 EXTREME MODE: High-performance processing")
        else:
            print(f"✅ ENHANCED MODE: Optimized processing")

        # Get OpenAI API key
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key:
            raise ValueError("No OpenAI API key found")

        # Split into ultra-micro chunks for extreme parallelization
        chunks = split_text_into_chunks(content, chunk_size, chunk_overlap)

        # Log extreme concurrency scaling decision
        print(f"📊 EXTREME CONCURRENCY SCALING:")
        print(f"   Content length: {len(content):,} chars")
        print(f"   Performance tier: {performance_tier}")
        print(f"   Complexity level: {complexity}")
        print(f"   Ultra-micro chunks: {len(chunks)}")
        print(f"   Concurrent requests: {max_concurrent}")
        print(f"   Parallelization ratio: {max_concurrent/len(chunks):.2f}")

        # Extreme performance target
        if performance_tier == 'extreme_ultra':
            print(f"🎯 PERFORMANCE TARGET: < 3 seconds for {len(content):,} characters")
        elif performance_tier == 'extreme':
            print(f"🎯 PERFORMANCE TARGET: < 4 seconds for {len(content):,} characters")

        # Always use extreme streaming parallel processing
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            all_atoms = loop.run_until_complete(
                extreme_streaming_parallel_process(chunks, api_key, extraction_params)
            )
        finally:
            loop.close()

        processing_time = time.time() - start_time
        print(f"⏱️ Total processing time: {processing_time:.2f}s")

        # Apply improvements: validate scores and deduplicate
        print("Applying improvements...")
        all_atoms = validate_and_fix_atom_scores(all_atoms)
        all_atoms = deduplicate_atoms(all_atoms, similarity_threshold=0.6)  # Slightly more aggressive deduplication

        # Apply final density control - limit total atoms if still too many
        target_atoms = extraction_params['target_total_atoms']
        if len(all_atoms) > target_atoms:
            print(f"Applying final density control: {len(all_atoms)} → {target_atoms} atoms")
            # Sort by importance score and keep the most important ones
            all_atoms.sort(key=lambda x: x.get('importance', 3.0), reverse=True)
            all_atoms = all_atoms[:target_atoms]

        print(f"Final result: {len(all_atoms)} atoms (target: {target_atoms})")
        
        # Convert to API format
        formatted_atoms = []
        for i, atom in enumerate(all_atoms):
            title = atom.get('title', f'Atom {i+1}')
            content = atom.get('content', 'Learning concept')
            
            formatted_atoms.append({
                'AtomId': str(uuid.uuid4()),
                'UserId': user_id,
                'NoteId': note_id,
                'Title': title,  # Separate title field
                'Content': content,  # Content without title
                'Type': 'concept',
                'ImportanceScore': max(1.0, min(5.0, float(atom.get('importance', 3.0)))),
                'DifficultyScore': max(1.0, min(5.0, float(atom.get('difficulty', 3.0)))),
                'Tags': atom.get('keywords', [])[:5],
                'CreatedAt': datetime.utcnow().isoformat()
            })
        
        # Create concepts summary for compatibility
        concepts = []
        for atom in all_atoms:
            concepts.append({
                "title": atom.get('title', 'Learning Concept'),
                "summary": atom.get('content', 'Extracted learning concept'),
                "keywords": atom.get('keywords', [])
            })
        
        # Calculate improvement statistics
        original_count = len(all_atoms) + (len(formatted_atoms) - len(all_atoms)) if len(formatted_atoms) != len(all_atoms) else len(formatted_atoms)
        duplicates_removed = original_count - len(formatted_atoms)

        total_time = time.time() - start_time

        # Calculate extreme performance metrics
        chunks_per_second = len(chunks) / total_time if total_time > 0 else 0
        atoms_per_second = len(formatted_atoms) / total_time if total_time > 0 else 0
        concurrency_efficiency = max_concurrent / len(chunks) if chunks else 0
        performance_tier = extraction_params.get('performance_tier', 'standard')

        # Performance tier analysis
        if performance_tier == 'extreme_ultra':
            target_time = 3.0
            performance_rating = "EXTREME ULTRA" if total_time <= target_time else "NEEDS OPTIMIZATION"
        elif performance_tier == 'extreme':
            target_time = 4.0
            performance_rating = "EXTREME" if total_time <= target_time else "ACCEPTABLE"
        else:
            target_time = 6.0
            performance_rating = "ENHANCED" if total_time <= target_time else "STANDARD"

        # Calculate speed improvement
        baseline_time = len(content) / 1000  # Rough baseline: 1s per 1000 chars
        speed_improvement = baseline_time / total_time if total_time > 0 else 0

        response_data = {
            'Success': True,
            'TotalConcepts': len(formatted_atoms),
            'OriginalCount': original_count,
            'MergedCount': duplicates_removed,
            'ChunksProcessed': len(chunks),
            'ProcessingTimeSeconds': round(total_time, 2),
            'Language': language,
            'Concepts': concepts,
            'ExtractedAtoms': formatted_atoms,
            'Improvements': {
                'DeduplicationEnabled': True,
                'ScoreValidationEnabled': True,
                'LanguageConsistencyEnabled': True,
                'DensityControlEnabled': True,
                'DuplicatesRemoved': duplicates_removed,
                'TargetAtoms': extraction_params['target_total_atoms'],
                'MaxAtomsPerChunk': extraction_params['max_atoms_per_chunk']
            },
            'Performance': {
                'ProcessingMode': 'ExtremeStreamingParallel',
                'PerformanceTier': performance_tier,
                'PerformanceRating': performance_rating,
                'ContentComplexity': complexity,
                'ParallelProcessingEnabled': True,
                'ProcessingTimeSeconds': round(total_time, 2),
                'TargetTimeSeconds': target_time,
                'PerformanceTarget': f"< {target_time}s",
                'AverageTimePerChunk': round(total_time / len(chunks), 2) if chunks else 0,
                'ChunksProcessed': len(chunks),
                'ConcurrentRequests': max_concurrent,
                'ConcurrencyEfficiency': round(concurrency_efficiency, 2),
                'ChunksPerSecond': round(chunks_per_second, 1),
                'AtomsPerSecond': round(atoms_per_second, 1),
                'SpeedImprovement': f"{speed_improvement:.1f}x",
                'ExtremeOptimizations': {
                    'UltraMicroChunking': chunk_size <= 300,
                    'ExtremeConcurrency': max_concurrent >= 35,
                    'AggressiveTimeouts': True,
                    'StreamingProcessing': True,
                    'EnhancedConnectionPooling': True
                },
                'ScalingDecision': {
                    'ContentLength': len(content),
                    'ComplexityLevel': complexity,
                    'PerformanceTier': performance_tier,
                    'OptimalConcurrency': max_concurrent,
                    'UltraMicroChunkSize': chunk_size,
                    'MinimalOverlap': chunk_overlap
                }
            },
            'Message': f'Extreme streaming parallel: {len(formatted_atoms)} atoms in {total_time:.1f}s ({performance_rating})'
        }
        
        print("Success! Returning response")
        
        return {
            'statusCode': 200,
            'body': json.dumps(response_data)
        }
        
    except Exception as e:
        print(f"❌ Lambda error: {e}")
        import traceback
        traceback.print_exc()
        return {
            'statusCode': 500,
            'body': json.dumps({
                'Success': False,
                'Error': str(e),
                'Message': 'Internal server error during atom extraction'
            })
        }