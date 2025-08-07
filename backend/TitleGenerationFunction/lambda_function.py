"""
AWS Lambda function for AI-powered title generation using Hugging Face models
Optimized for serverless deployment with model caching and efficient inference
"""

import json
import logging
import os
import re
import time
from typing import Dict, Any, Optional

# Configure logging
# 11 - Fixed langdetect installation by removing platform constraints
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Global variables for model caching
_models_cache = {}
_language_detector = None

def lambda_handler(event, context):
    """
    AWS Lambda handler for title generation requests
    """
    try:
        # Parse the request
        if 'body' in event:
            # API Gateway request
            body = json.loads(event['body']) if isinstance(event['body'], str) else event['body']
        else:
            # Direct Lambda invocation
            body = event
        
        content = body.get('content', '')
        content_type = body.get('contentType', 'general')
        language = body.get('language', 'auto')
        
        if not content or not content.strip():
            return create_response(400, {'error': 'Content is required'})
        
        # Generate title
        start_time = time.time()
        title = generate_title(content, content_type, language)
        processing_time = time.time() - start_time

        # Determine method used
        method = 'huggingface' if has_transformers() else 'enhanced_fallback'

        logger.info(f"Title generated in {processing_time:.2f}s using {method}: '{title[:50]}...'")

        return create_response(200, {
            'title': title,
            'contentType': content_type,
            'language': language,
            'processingTimeMs': int(processing_time * 1000),
            'method': method
        })
        
    except Exception as e:
        logger.error(f"Error generating title: {str(e)}", exc_info=True)
        return create_response(500, {
            'error': f'Hugging Face model error: {str(e)}',
            'message': 'Title generation requires Hugging Face models to be properly installed'
        })

def generate_title(content: str, content_type: str = 'general', language: str = 'auto') -> str:
    """
    Generate title using Hugging Face models with intelligent model selection
    """
    try:
        # Clean and prepare content
        cleaned_content = clean_content(content)
        
        # Detect language if auto
        if language == 'auto':
            language = detect_language(cleaned_content)
        
        # Select appropriate model
        model_name = select_model(content_type, language)
        
        # Load model (with caching)
        model = load_model(model_name)
        
        # Try Hugging Face model generation
        if model:
            title = generate_with_model(model, cleaned_content, content_type)
            if title and len(title.strip()) >= 3:
                return clean_generated_title(title)

        # If Hugging Face fails, use fallback
        logger.warning("Hugging Face model generation failed, using fallback")
        return generate_fallback_title(content)

    except Exception as e:
        logger.error(f"Error in generate_title: {str(e)}")
        logger.info("Using fallback title generation")
        return generate_fallback_title(content)

def clean_content(content: str) -> str:
    """Clean and prepare content for title generation"""
    if not content:
        return ""
    
    # Remove excessive whitespace
    content = re.sub(r'\s+', ' ', content.strip())
    
    # Limit content length for model efficiency
    max_length = int(os.environ.get('MAX_CONTENT_LENGTH', '1000'))
    if len(content) > max_length:
        # Try to cut at sentence boundary
        sentences = content[:max_length].split('.')
        if len(sentences) > 1:
            content = '.'.join(sentences[:-1]) + '.'
        else:
            content = content[:max_length]
    
    return content

def detect_language(content: str) -> str:
    """Detect content language using multiple fallback methods"""
    try:
        # Try langdetect if available
        try:
            from langdetect import detect

            # Clean content for better detection
            clean_content = re.sub(r'[^\w\s]', ' ', content)
            clean_content = re.sub(r'\s+', ' ', clean_content.strip())

            if len(clean_content) < 10:
                return 'en'  # Default to English for very short content

            detected = detect(clean_content)

            # Map detected languages to supported models
            if detected == 'vi':
                return 'vi'
            else:
                return 'en'  # Default to English for all other languages

        except ImportError:
            logger.info("langdetect not available, using heuristic detection")
            # Fall through to heuristic detection

    except Exception as e:
        logger.warning(f"Language detection failed: {str(e)}, using fallback heuristics")

    # Heuristic-based language detection (always available)
    vietnamese_chars = re.findall(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]', content.lower())

    if len(vietnamese_chars) > len(content) * 0.1:  # 10% threshold
        return 'vi'
    else:
        return 'en'

def select_model(content_type: str, language: str) -> str:
    """Select appropriate model based on content type and language"""

    # Model configuration optimized for Lambda deployment
    # Using the smallest possible models to fit within Lambda size limits
    models = {
        'en': {
            'general': os.environ.get('EN_GENERAL_MODEL', 't5-small'),
            'technical': os.environ.get('EN_TECHNICAL_MODEL', 't5-small'),
            'educational': os.environ.get('EN_EDUCATIONAL_MODEL', 't5-small'),
        },
        'vi': {
            'general': os.environ.get('VI_GENERAL_MODEL', 't5-small'),  # Use t5-small for Vietnamese too
            'technical': os.environ.get('VI_TECHNICAL_MODEL', 't5-small'),
            'educational': os.environ.get('VI_EDUCATIONAL_MODEL', 't5-small'),
        }
    }

    selected_model = models.get(language, models['en']).get(content_type, models['en']['general'])
    logger.info(f"Selected model: {selected_model} for language: {language}, content_type: {content_type}")
    return selected_model

def load_model(model_name: str):
    """Load and cache Hugging Face model"""
    global _models_cache

    if model_name in _models_cache:
        logger.info(f"Using cached model: {model_name}")
        return _models_cache[model_name]

    try:
        # Import Hugging Face transformers - REQUIRED
        try:
            from transformers import pipeline, AutoTokenizer, AutoModelForSeq2SeqLM
            import torch
        except ImportError as import_error:
            logger.error(f"Hugging Face transformers not available: {import_error}")
            raise Exception(f"Required dependency missing: {import_error}. Please install transformers and torch.")

        logger.info(f"Loading model: {model_name}")
        start_time = time.time()

        # Set device to CPU for Lambda
        device = -1  # CPU

        # Load model and tokenizer
        tokenizer = AutoTokenizer.from_pretrained(model_name)
        model = AutoModelForSeq2SeqLM.from_pretrained(model_name)

        # Create summarization pipeline
        summarizer = pipeline(
            "summarization",
            model=model,
            tokenizer=tokenizer,
            device=device,
            framework="pt"
        )

        load_time = time.time() - start_time
        logger.info(f"Model loaded in {load_time:.2f}s: {model_name}")

        # Cache the model
        _models_cache[model_name] = summarizer
        return summarizer

    except Exception as e:
        logger.error(f"Failed to load model {model_name}: {str(e)}")
        logger.error(f"Error details: {type(e).__name__}")
        raise Exception(f"Failed to load Hugging Face model {model_name}: {str(e)}")

def generate_with_model(model, content: str, content_type: str) -> Optional[str]:
    """Generate title using the loaded model"""
    try:
        # Configure generation parameters based on content type
        if content_type == "technical":
            max_length = int(os.environ.get('MAX_TITLE_LENGTH', '20'))
            min_length = int(os.environ.get('MIN_TITLE_LENGTH', '5'))
        else:
            max_length = int(os.environ.get('MAX_TITLE_LENGTH', '15'))
            min_length = int(os.environ.get('MIN_TITLE_LENGTH', '3'))

        # Prepare content for summarization
        # Limit input length to avoid token limits
        max_input_length = 400  # Conservative limit for Lambda
        words = content.split()
        if len(words) > max_input_length:
            content = ' '.join(words[:max_input_length])
            logger.info(f"Truncated content from {len(words)} to {max_input_length} words")

        # Ensure minimum content length for meaningful summarization
        if len(words) < 10:
            logger.info("Content too short for model summarization")
            return None

        # Generate summary/title with optimized parameters
        result = model(
            content,
            max_length=max_length,
            min_length=min_length,
            do_sample=False,
            num_beams=3,  # Reduced for faster processing
            early_stopping=True,
            no_repeat_ngram_size=2,
            length_penalty=1.0
        )

        if result and len(result) > 0:
            title = result[0]['summary_text']
            logger.info(f"Model generated title: '{title}'")

            # Clean and validate the title
            cleaned_title = clean_generated_title(title)
            if cleaned_title and len(cleaned_title.split()) >= 2:
                return cleaned_title
            else:
                logger.warning(f"Generated title too short or invalid: '{cleaned_title}'")
                return None

    except Exception as e:
        logger.error(f"Model generation failed: {str(e)}")
        logger.error(f"Content length: {len(content)}, Content type: {content_type}")

    return None

def clean_generated_title(title: str) -> str:
    """Clean and format the generated title"""
    if not title:
        return ""

    # Remove quotes and extra whitespace
    title = title.strip()
    title = re.sub(r'^["\']|["\']$', '', title)
    title = re.sub(r'\s+', ' ', title)

    # Remove common prefixes that models sometimes add
    title = re.sub(r'^(Title:|Summary:|Article:|The title is:)\s*', '', title, flags=re.IGNORECASE)

    # Ensure title is not too long
    words = title.split()
    if len(words) > 12:
        title = ' '.join(words[:12])

    # Capitalize properly (title case)
    if title:
        # Simple title case - capitalize first letter and letters after spaces
        title = ' '.join(word.capitalize() if word.lower() not in ['a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by']
                         else word.lower() for word in title.split())
        # Always capitalize first word
        if title:
            title = title[0].upper() + title[1:] if len(title) > 1 else title.upper()

    # Remove trailing periods and other punctuation
    title = title.rstrip('.,!?;:')

    # Ensure title doesn't end mid-sentence
    if title and title[-1] in '-':
        title = title.rstrip('-').strip()

    return title

def generate_fallback_title(content: str) -> str:
    """Generate intelligent fallback title using multiple approaches"""
    if not content or not content.strip():
        return "Untitled"

    try:
        # Try NLTK-enhanced processing if available
        try:
            import nltk
            from nltk.tokenize import sent_tokenize, word_tokenize
            from nltk.corpus import stopwords
            from nltk.tag import pos_tag

            # Download required NLTK data (cached after first download)
            try:
                nltk.data.find('tokenizers/punkt')
            except LookupError:
                nltk.download('punkt', quiet=True)

            try:
                nltk.data.find('corpora/stopwords')
            except LookupError:
                nltk.download('stopwords', quiet=True)

            try:
                nltk.data.find('taggers/averaged_perceptron_tagger')
            except LookupError:
                nltk.download('averaged_perceptron_tagger', quiet=True)

            # Clean and prepare content
            content = content.strip()

            # Get sentences
            sentences = sent_tokenize(content)
            if not sentences:
                return simple_fallback_title(content)

            # Use first sentence as base
            first_sentence = sentences[0].strip()

            # Extract key phrases using POS tagging
            words = word_tokenize(first_sentence)
            pos_tags = pos_tag(words)

            # Get important words (nouns, adjectives, verbs)
            important_words = []
            for word, pos in pos_tags:
                if pos.startswith(('NN', 'JJ', 'VB')) and len(word) > 2:
                    important_words.append(word)

            # If we have important words, create title from them
            if important_words and len(important_words) >= 2:
                title = ' '.join(important_words[:6])
                if len(title) > 50:
                    title = ' '.join(important_words[:4])
            else:
                # Fallback to first sentence approach
                title = first_sentence
                if len(title) > 60:
                    words = title.split()
                    title = ' '.join(words[:8])

            # Clean up the title
            title = re.sub(r'[^\w\s-]', '', title)  # Remove special chars except hyphens
            title = re.sub(r'\s+', ' ', title).strip()  # Clean whitespace

            # Capitalize properly
            title = title.title()

            return title if title else simple_fallback_title(content)

        except ImportError:
            logger.info("NLTK not available, using simple fallback")
            return simple_fallback_title(content)

    except Exception as e:
        logger.warning(f"Enhanced processing failed: {str(e)}, using simple fallback")
        return simple_fallback_title(content)

def simple_fallback_title(content: str) -> str:
    """Simple fallback when NLTK processing fails"""
    content = content.strip()

    # Try to get first sentence
    sentences = re.split(r'[.!?]+', content)
    if sentences and len(sentences[0].strip()) > 0:
        title = sentences[0].strip()

        # Limit length
        if len(title) > 60:
            words = title.split()
            title = ' '.join(words[:8])

        return title

    # Fallback to first few words
    words = content.split()[:6]
    return ' '.join(words)

def has_transformers() -> bool:
    """Check if transformers library is available"""
    try:
        import transformers
        return True
    except ImportError:
        return False

def create_response(status_code: int, body: Dict[str, Any]) -> Dict[str, Any]:
    """Create standardized API response"""
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        },
        'body': json.dumps(body, ensure_ascii=False)
    }
