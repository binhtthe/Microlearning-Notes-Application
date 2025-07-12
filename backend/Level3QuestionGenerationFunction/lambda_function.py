import json
import logging
import os
import requests
from datetime import datetime
from typing import Dict, Any, List

# Set up logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# OpenAI API configuration
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')
OPENAI_API_URL = "https://api.openai.com/v1/chat/completions"

def lambda_handler(event, context):
    """
    AWS Lambda handler for Level 3 question generation
    """
    try:
        logger.info(f"Level 3 Question Generation Lambda triggered with event: {json.dumps(event)}")
        
        # Parse the request - handle API Gateway event structure
        if 'body' in event:
            # API Gateway event
            body = event['body']
            if isinstance(body, str):
                request_data = json.loads(body)
            else:
                request_data = body
        elif isinstance(event, str):
            # Direct string input
            request_data = json.loads(event)
        else:
            # Direct object input
            request_data = event
        
        # Extract parameters (supporting both camelCase and snake_case for backward compatibility)
        atom_content = request_data.get('atomContent', request_data.get('atom_content', ''))
        context_data = request_data.get('context', '')
        question_type = request_data.get('questionType', request_data.get('question_type', 'application'))
        difficulty_level = request_data.get('difficultyLevel', request_data.get('difficulty_level', 'intermediate'))
        industry_focus = request_data.get('industryFocus', request_data.get('industry_focus', 'auto'))
        include_real_world = request_data.get('includeRealWorld', request_data.get('include_real_world', True))
        multi_step = request_data.get('multiStep', request_data.get('multi_step', False))
        
        logger.info(f"Generating Level 3 question for atom: {atom_content[:50]}...")
        
        # Generate the question
        question_data = generate_level3_question(
            atom_content=atom_content,
            context=context_data,
            question_type=question_type,
            difficulty_level=difficulty_level,
            industry_focus=industry_focus,
            include_real_world=include_real_world,
            multi_step=multi_step
        )

        if not question_data:
            raise ValueError("Failed to generate question data")

        logger.info(f"Successfully generated Level 3 question: {question_data.get('questionType', question_data.get('question_type', 'unknown'))}")
        
        return {
            'statusCode': 200,
            'body': json.dumps(question_data),
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
    except Exception as e:
        logger.error(f"Error in Level 3 question generation: {str(e)}")
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': str(e),
                'message': 'Failed to generate Level 3 question'
            }),
            'headers': {
                'Content-Type': 'application/json'
            }
        }

def generate_level3_question(
    atom_content: str,
    context: str,
    question_type: str,
    difficulty_level: str,
    industry_focus: str,
    include_real_world: bool,
    multi_step: bool
) -> Dict[str, Any]:
    """
    Generate a Level 3 application question using OpenAI with a carefully crafted prompt.
    """

    logger.info(f"Generating Level 3 application question for: {atom_content[:100]}...")
    logger.info(f"Context length: {len(context)} characters")

    # Generate question using OpenAI
    question_data = generate_question_with_openai(atom_content, context, difficulty_level)

    logger.info(f"Generated question type: {question_data.get('questionType', question_data.get('question_type', 'unknown'))}")

    return question_data

def generate_question_with_openai(atom_content: str, context: str, difficulty_level: str) -> Dict[str, Any]:
    """
    Generate a Level 3 application question using OpenAI with a carefully crafted prompt.
    """

    # Create a focused prompt for Level 3 application questions
    prompt = f"""Create a Level 3 application question that requires students to apply knowledge in real-world scenarios.

LEARNING CONTENT:
Core Concept: {atom_content}
Context: {context}

REQUIREMENTS:
- Create a realistic scenario requiring deep application of the core concept
- Reference specific examples from the context provided
- Include analysis, synthesis, and problem-solving elements
- Appropriate for {difficulty_level} level students
- Completion time: 15-20 minutes

RESPONSE FORMAT (JSON):
{{
  "questionType": "application",
  "scenario": "A realistic scenario requiring the core concept (2-3 sentences)",
  "task": "Clear instructions for what the student needs to accomplish (1-2 sentences)",
  "constraints": ["Requirement 1", "Requirement 2", "Requirement 3"],
  "expectedOutput": "Description of what a good response should include",
  "evaluationCriteria": [
    {{"name": "Understanding", "description": "Shows clear understanding of concept", "maxScore": 4}},
    {{"name": "Application", "description": "Applies concept to scenario effectively", "maxScore": 4}}
  ],
  "difficultyLevel": "{difficulty_level}",
  "estimatedTimeMinutes": 15,
  "hints": [
    "Hint 1 about the core concept",
    "Hint 2 about practical application",
    "Hint 3 about analysis approach"
  ],
  "metadata": {{
    "generationMethod": "openai_gpt35",
    "generationTimestamp": "{datetime.utcnow().isoformat()}Z"
  }}
}}

Create a realistic, professional scenario that requires deep application of the core concept. Use specific examples from the context provided. Return only valid JSON format."""

    try:
        if not OPENAI_API_KEY:
            raise ValueError("OpenAI API key not found in environment variables")

        headers = {
            "Authorization": f"Bearer {OPENAI_API_KEY}",
            "Content-Type": "application/json"
        }

        payload = {
            "model": "gpt-3.5-turbo",
            "messages": [
                {"role": "system", "content": "You are an expert educational content creator who creates engaging, realistic application questions."},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.7,
            "max_tokens": 1200
        }

        logger.info(f"Making OpenAI API call with model: {payload['model']}")
        response = requests.post(OPENAI_API_URL, headers=headers, json=payload, timeout=45)

        logger.info(f"OpenAI API response status: {response.status_code}")
        if response.status_code != 200:
            logger.error(f"OpenAI API error response: {response.text}")

        response.raise_for_status()

        response_data = response.json()
        logger.info(f"OpenAI API response received, choices count: {len(response_data.get('choices', []))}")
        response_text = response_data['choices'][0]['message']['content'].strip()

        # Clean up the response if it has markdown formatting
        if response_text.startswith("```json"):
            response_text = response_text[7:]
        if response_text.endswith("```"):
            response_text = response_text[:-3]

        question_data = json.loads(response_text)

        logger.info(f"Successfully generated question with OpenAI")
        return question_data

    except requests.exceptions.RequestException as e:
        logger.error(f"Error calling OpenAI API: {str(e)}")
    except json.JSONDecodeError as e:
        logger.error(f"Error parsing OpenAI response: {str(e)}")
    except Exception as e:
        logger.error(f"Error generating question with OpenAI: {str(e)}")

    # Fallback to a simple structure if OpenAI fails
        return {
            "questionType": "application",
            "scenario": f"Consider a real-world situation where you need to apply the concept: {atom_content}",
            "task": "Explain how you would apply this concept and provide specific examples.",
            "constraints": ["Be specific and practical", "Use concrete examples", "Explain your reasoning"],
            "expectedOutput": "A detailed response demonstrating practical application",
            "evaluationCriteria": [
                {"name": "Understanding", "description": "Shows clear understanding", "maxScore": 4, "weight": 0.5},
                {"name": "Application", "description": "Practical application", "maxScore": 4, "weight": 0.5}
            ],
            "difficultyLevel": difficulty_level,
            "estimatedTimeMinutes": 15,
            "hints": ["Think about practical applications", "Consider real-world examples", "Explain your reasoning clearly"],
            "sampleAnswerOutline": "1. Explain the concept 2. Apply to scenario 3. Provide examples",
            "metadata": {
                "generationMethod": "fallback_simple",
                "generationTimestamp": datetime.utcnow().isoformat() + 'Z',
                "error": str(e)
            }
        }

# All the old complex functions have been replaced with the OpenAI-based approach above
