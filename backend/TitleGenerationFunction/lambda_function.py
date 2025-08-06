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
        
        logger.info(f"Title generated in {processing_time:.2f}s: '{title[:50]}...'")
        
        return create_response(200, {
            'title': title,
            'contentType': content_type,
            'language': language,
            'processingTimeMs': int(processing_time * 1000)
        })
        
    except Exception as e:
        logger.error(f"Error generating title: {str(e)}", exc_info=True)
        return create_response(500, {
            'error': 'Internal server error',
            'fallbackTitle': generate_fallback_title(event.get('body', {}).get('content', ''))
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
        
        # Generate title
        if model:
            title = generate_with_model(model, cleaned_content, content_type)
            if title and len(title.strip()) >= 3:
                return clean_generated_title(title)
        
        # Fallback to rule-based generation
        logger.warning(f"Model generation failed, using fallback for content_type: {content_type}")
        return generate_fallback_title(content)
        
    except Exception as e:
        logger.error(f"Error in generate_title: {str(e)}")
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
    """Detect content language (simplified implementation)"""
    try:
        # Simple heuristic-based language detection
        vietnamese_chars = re.findall(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]', content.lower())
        
        if len(vietnamese_chars) > len(content) * 0.1:  # 10% threshold
            return 'vi'
        else:
            return 'en'
            
    except Exception as e:
        logger.warning(f"Language detection failed: {str(e)}")
        return 'en'

def select_model(content_type: str, language: str) -> str:
    """Select appropriate model based on content type and language"""
    
    # Model configuration from environment variables
    models = {
        'en': {
            'general': os.environ.get('EN_GENERAL_MODEL', 'facebook/bart-large-cnn'),
            'technical': os.environ.get('EN_TECHNICAL_MODEL', 'facebook/bart-large-cnn'),
            'educational': os.environ.get('EN_EDUCATIONAL_MODEL', 'facebook/bart-large-cnn'),
        },
        'vi': {
            'general': os.environ.get('VI_GENERAL_MODEL', 'vinai/bartpho-word'),
            'technical': os.environ.get('VI_TECHNICAL_MODEL', 'vinai/bartpho-word'),
            'educational': os.environ.get('VI_EDUCATIONAL_MODEL', 'vinai/bartpho-word'),
        }
    }
    
    return models.get(language, models['en']).get(content_type, models['en']['general'])

def load_model(model_name: str):
    """Load and cache Hugging Face model"""
    global _models_cache
    
    if model_name in _models_cache:
        logger.info(f"Using cached model: {model_name}")
        return _models_cache[model_name]
    
    try:
        # Import here to avoid cold start delays if not needed
        from transformers import pipeline
        
        logger.info(f"Loading model: {model_name}")
        start_time = time.time()
        
        # Create summarization pipeline
        model = pipeline(
            "summarization",
            model=model_name,
            tokenizer=model_name,
            device=-1,  # CPU only for Lambda
            framework="pt"
        )
        
        load_time = time.time() - start_time
        logger.info(f"Model loaded in {load_time:.2f}s: {model_name}")
        
        # Cache the model
        _models_cache[model_name] = model
        return model
        
    except Exception as e:
        logger.error(f"Failed to load model {model_name}: {str(e)}")
        return None

def generate_with_model(model, content: str, content_type: str) -> Optional[str]:
    """Generate title using the loaded model"""
    try:
        # Configure generation parameters
        max_length = int(os.environ.get('MAX_TITLE_LENGTH', '15'))
        min_length = int(os.environ.get('MIN_TITLE_LENGTH', '3'))
        
        # Generate summary/title
        result = model(
            content,
            max_length=max_length,
            min_length=min_length,
            do_sample=False,
            num_beams=4,
            early_stopping=True
        )
        
        if result and len(result) > 0:
            title = result[0]['summary_text']
            logger.info(f"Model generated title: '{title}'")
            return title
            
    except Exception as e:
        logger.error(f"Model generation failed: {str(e)}")
    
    return None

def clean_generated_title(title: str) -> str:
    """Clean and format the generated title"""
    if not title:
        return ""
    
    # Remove quotes and extra whitespace
    title = title.strip()
    title = re.sub(r'^["\']|["\']$', '', title)
    title = re.sub(r'\s+', ' ', title)
    
    # Capitalize first letter
    if title:
        title = title[0].upper() + title[1:] if len(title) > 1 else title.upper()
    
    # Remove trailing periods if they exist
    title = title.rstrip('.')
    
    return title

def generate_fallback_title(content: str) -> str:
    """Generate fallback title using rule-based approach"""
    if not content or not content.strip():
        return "Untitled"
    
    # Simple extraction of first meaningful sentence or phrase
    content = content.strip()
    
    # Try to get first sentence
    sentences = re.split(r'[.!?]+', content)
    if sentences and len(sentences[0].strip()) > 0:
        title = sentences[0].strip()
        
        # Limit length
        if len(title) > 60:
            words = title.split()
            title = ' '.join(words[:8]) + ('...' if len(words) > 8 else '')
        
        return title
    
    # Fallback to first few words
    words = content.split()[:6]
    return ' '.join(words) + ('...' if len(content.split()) > 6 else '')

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
