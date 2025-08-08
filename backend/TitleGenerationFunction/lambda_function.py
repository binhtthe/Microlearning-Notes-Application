import json
import time
import logging
from transformers import pipeline

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize model lazily to handle potential loading issues
generator = None

def get_generator():
    """Lazy load the generator with error handling"""
    global generator
    if generator is None:
        try:
            logger.info("Loading title generation model...")
            generator = pipeline("text2text-generation", model="fabiochiu/t5-base-medium-title-generation")
            logger.info("Model loaded successfully")
        except Exception as e:
            logger.error(f"Failed to load model: {str(e)}")
            # Fallback to a smaller model if the main one fails
            logger.info("Falling back to smaller model...")
            generator = pipeline("text2text-generation", model="google/mt5-small")
            logger.info("Fallback model loaded successfully")
    return generator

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

def generate_title(content: str, content_type: str = "general", language: str = "auto") -> str:
    """Generate title using Hugging Face model"""
    if not content or not content.strip():
        return "Untitled"
# 12
    # Auto-detect language if needed
    if language == "auto":
        language = detect_language(content)

    # Clean and truncate content for processing
    clean_content = content.strip()
    if len(clean_content) > 1000:  # Limit input length for better performance
        clean_content = clean_content[:1000] + "..."

    try:
        # Get the generator (lazy loading)
        model_generator = get_generator()

        # Generate title using the specialized model
        result = model_generator(clean_content, max_length=10, min_length=3, do_sample=False)
        generated_title = result[0]['generated_text'].strip()

        # Post-process the title
        if generated_title:
            # Remove common prefixes/suffixes that might be generated
            generated_title = generated_title.replace("Title: ", "").replace("title: ", "")
            generated_title = generated_title.strip('"').strip("'").strip()

            # Ensure reasonable length
            if len(generated_title) > 100:
                generated_title = generated_title[:100].strip()

            # Ensure minimum quality
            if len(generated_title) >= 3 and not generated_title.lower() in ['the', 'and', 'for', 'with']:
                return generated_title

    except Exception as e:
        logger.error(f"Error generating title: {str(e)}")

    # Fallback: extract first meaningful words
    words = clean_content.split()[:8]
    fallback_title = " ".join(words)
    if len(fallback_title) > 50:
        fallback_title = fallback_title[:50].strip()

    return fallback_title if fallback_title else "Untitled"

def lambda_handler(event, context):
    """AWS Lambda handler for title generation"""
    start_time = time.time()

    try:
        logger.info("Processing title generation request")

        # Parse request body if it's a string
        if isinstance(event.get('body'), str):
            body = json.loads(event['body'])
        else:
            body = event.get('body', event)

        # Extract parameters
        content = body.get('content', '')
        content_type = body.get('contentType', 'general')
        language = body.get('language', 'auto')

        # Validate input
        if not content or not content.strip():
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'Error': 'Content is required',
                    'Title': None
                })
            }

        # Generate title
        generated_title = generate_title(content, content_type, language)
        processing_time = int((time.time() - start_time) * 1000)

        # Detect final language
        detected_language = detect_language(content)

        logger.info(f"Generated title: '{generated_title}' in {processing_time}ms")

        # Return response in expected format
        response = {
            'Title': generated_title,
            'ContentType': content_type,
            'Language': detected_language,
            'ProcessingTimeMs': processing_time,
            'Error': None,
            'FallbackTitle': None
        }

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token'
            },
            'body': json.dumps(response)
        }

    except Exception as e:
        processing_time = int((time.time() - start_time) * 1000)
        logger.error(f"Error in lambda_handler: {str(e)}")

        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'Title': None,
                'ContentType': content_type if 'content_type' in locals() else 'general',
                'Language': 'english',
                'ProcessingTimeMs': processing_time,
                'Error': str(e),
                'FallbackTitle': 'Untitled'
            })
        }