import json
import logging
import os
import requests
from datetime import datetime

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# OpenAI configuration
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')

def lambda_handler(event, context):
    """
    Simple Level 3 question generation using OpenAI
    Takes atom content and context, returns a well-crafted application question
    """
    try:
        logger.info("Level 3 Question Generation - Processing request")
        
        # Parse the request
        if isinstance(event, str):
            request_data = json.loads(event)
        else:
            request_data = event
            
        # Extract required parameters
        atom_content = request_data.get('atomContent', '')
        context = request_data.get('context', '')
        difficulty_level = request_data.get('difficultyLevel', 'intermediate')

        logger.info(f"Atom content length: {len(atom_content)} characters")
        logger.info(f"RAG context length: {len(context)} characters")

        # Determine content strategy: Primary = RAG + atom, Fallback = atom only
        has_rag_context = context and context.strip()
        has_atom_content = atom_content and atom_content.strip()

        if has_rag_context and has_atom_content:
            # Primary: Use RAG context + atom content
            content_for_question = f"Context from note:\n{context}\n\nSpecific atom content:\n{atom_content}"
            content_strategy = "RAG + atom content"
        elif has_atom_content:
            # Fallback: Use atom content only
            content_for_question = atom_content
            content_strategy = "atom content only"
        elif has_rag_context:
            # Emergency fallback: Use RAG context only
            content_for_question = context
            content_strategy = "RAG context only"
        else:
            # No content available
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'error': 'Missing content',
                    'message': 'Either atom content or RAG context is required for question generation'
                })
            }

        logger.info(f"Using content strategy: {content_strategy}")
        logger.info(f"Final content length: {len(content_for_question)} characters")

        # Generate question using OpenAI
        question_data = generate_question_with_openai(content_for_question, content_strategy, difficulty_level)
        
        logger.info(f"Generated question successfully")
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps(question_data)
        }
        
    except Exception as e:
        logger.error(f"Error in Level 3 question generation: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'error': 'Internal server error',
                'message': str(e)
            })
        }

def generate_question_with_openai(content: str, content_strategy: str, difficulty_level: str) -> dict:
    """
    Generate a Level 3 application question using OpenAI with a focused prompt
    """
    
    if not OPENAI_API_KEY:
        logger.error("OpenAI API key not configured")
        return create_fallback_question(content, difficulty_level)

    try:
        # Create a simple, effective prompt for Level 3 application questions
        prompt = f"""Create a Level 3 application question that requires students to apply knowledge in real-world scenarios.

LEARNING CONTENT ({content_strategy}):
{content}

REQUIREMENTS:
- Create a realistic scenario requiring deep application of the learning content
- Include clear task instructions for what the student needs to accomplish
- Provide 2-3 practical constraints or requirements
- Describe what a good response should include
- Appropriate for {difficulty_level} level students
- Completion time: 15-20 minutes

RESPONSE FORMAT (JSON):
{{
  "questionType": "application",
  "scenario": "A realistic scenario requiring the learning content (2-3 sentences)",
  "task": "Clear instructions for what the student needs to accomplish (1-2 sentences)",
  "constraints": ["Requirement 1", "Requirement 2", "Requirement 3"],
  "expectedOutput": "Description of what a good response should include",
  "difficultyLevel": "{difficulty_level}",
  "estimatedTimeMinutes": 15,
  "hints": [
    "Hint about the core concept",
    "Hint about practical application",
    "Hint about analysis approach"
  ]
}}

Create a realistic, professional scenario that requires deep application of the learning content. Return only valid JSON format."""

        headers = {
            'Authorization': f'Bearer {OPENAI_API_KEY}',
            'Content-Type': 'application/json'
        }
        
        data = {
            'model': 'gpt-3.5-turbo',
            'messages': [
                {
                    'role': 'system',
                    'content': 'You are an expert educator who creates challenging, realistic application questions for advanced learners.'
                },
                {
                    'role': 'user',
                    'content': prompt
                }
            ],
            'max_tokens': 800,
            'temperature': 0.7
        }
        
        response = requests.post(
            'https://api.openai.com/v1/chat/completions',
            headers=headers,
            json=data,
            timeout=30
        )
        
        if response.status_code == 200:
            result = response.json()
            content = result['choices'][0]['message']['content'].strip()
            
            # Parse JSON response
            try:
                question_data = json.loads(content)
                logger.info(f"Successfully generated question with OpenAI")
                return question_data
            except json.JSONDecodeError as e:
                logger.error(f"Failed to parse OpenAI JSON response: {e}")
                return create_fallback_question(content, difficulty_level)
        else:
            logger.error(f"OpenAI API error: {response.status_code} - {response.text}")
            return create_fallback_question(content, difficulty_level)

    except Exception as e:
        logger.error(f"OpenAI request failed: {e}")
        return create_fallback_question(content, difficulty_level)

def create_fallback_question(content: str, difficulty_level: str) -> dict:
    """
    Create a simple fallback question when OpenAI is not available
    """
    return {
        "questionType": "application",
        "scenario": f"You are working on a project that requires applying the learning content: {content[:100]}...",
        "task": "Analyze how you would apply this content to solve a real-world problem in your field.",
        "constraints": [
            "Consider practical limitations and resources",
            "Provide specific implementation steps",
            "Address potential challenges"
        ],
        "expectedOutput": "A detailed analysis showing understanding and practical application of the content",
        "difficultyLevel": difficulty_level,
        "estimatedTimeMinutes": 15,
        "hints": [
            "Think about real-world applications of this content",
            "Consider step-by-step implementation",
            "Address practical challenges and solutions"
        ]
    }
