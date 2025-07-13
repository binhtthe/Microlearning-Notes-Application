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
        
        # Parse the request - handle API Gateway event format
        logger.info(f"Event keys: {list(event.keys())}")

        if 'body' in event:
            # API Gateway event format
            logger.info(f"API Gateway event detected, body type: {type(event.get('body'))}")
            if isinstance(event.get('body'), str):
                logger.info(f"Parsing JSON body of length: {len(event['body'])}")
                request_data = json.loads(event['body'])
            else:
                logger.info("Using body directly as dict")
                request_data = event.get('body', {})
        elif isinstance(event, str):
            # Direct JSON string
            logger.info("Direct JSON string detected")
            request_data = json.loads(event)
        else:
            # Direct dict
            logger.info("Direct dict detected")
            request_data = event
            
        # Extract required parameters (supporting both old and new parameter names for compatibility)
        # The C# service sends either RAG context or atom content as 'context'
        content = request_data.get('context', '')
        content_source = request_data.get('contentSource', 'unknown')

        # Debug logging to see what we're receiving
        logger.info(f"Received parameters: context length={len(content)}, contentSource={content_source}")
        logger.info(f"Available keys in request: {list(request_data.keys())}")

        # Also check alternative parameter names for backward compatibility
        if not content:
            content = request_data.get('atomContent', request_data.get('atom_content', ''))
            content_source = 'atom_content' if content else 'unknown'
            logger.info(f"Using fallback content: length={len(content)}, source={content_source}")

        difficulty_level = request_data.get('difficultyLevel', request_data.get('difficulty_level', 'intermediate'))
        question_type = request_data.get('questionType', request_data.get('question_type', 'application'))
        industry_focus = request_data.get('industryFocus', request_data.get('industry_focus', 'auto'))
        include_real_world = request_data.get('includeRealWorld', request_data.get('include_real_world', True))
        multi_step = request_data.get('multiStep', request_data.get('multi_step', False))

        logger.info(f"Content source: {content_source}")
        logger.info(f"Content length: {len(content)} characters")
        logger.info(f"Question type: {question_type}, Difficulty: {difficulty_level}, Industry focus: {industry_focus}")
        logger.info(f"Include real world: {include_real_world}, Multi-step: {multi_step}")

        # Validate that we have content to work with
        if not content or not content.strip():
            logger.error(f"No content available for Level 3 question generation")
            logger.error(f"Received content: '{content}' (length: {len(content)})")
            logger.error(f"Content source: '{content_source}'")
            logger.error(f"Request data keys: {list(request_data.keys())}")
            logger.error(f"Full request data: {json.dumps(request_data, indent=2)}")
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'error': 'Missing content',
                    'message': f'Content is required for Level 3 question generation. Received content: "{content}", source: "{content_source}". Please ensure either RAG context or atom content is provided.'
                })
            }

        # Determine content strategy based on what we received
        if content_source == 'rag_context':
            content_strategy = "Enhanced RAG context from user's note"
            logger.info(f"Using RAG context for question generation: {len(content)} characters")
        elif content_source == 'atom_only':
            content_strategy = "Atom content only (note unavailable)"
            logger.info(f"Using atom content only for question generation: {len(content)} characters")
        else:
            content_strategy = "Content provided (source unknown)"
            logger.info(f"Using provided content for question generation: {len(content)} characters")

        # Use the content for question generation
        content_for_question = content

        logger.info(f"Using content strategy: {content_strategy}")
        logger.info(f"Final content length: {len(content_for_question)} characters")

        # Generate question using OpenAI
        question_data = generate_question_with_openai(
            content_for_question,
            content_source,
            difficulty_level,
            question_type,
            industry_focus,
            include_real_world,
            multi_step
        )
        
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

def generate_question_with_openai(
    content: str,
    content_source: str,
    difficulty_level: str,
    question_type: str = "application",
    industry_focus: str = "auto",
    include_real_world: bool = True,
    multi_step: bool = False
) -> dict:
    """
    Generate a Level 3 application question using OpenAI with a focused prompt
    """
    
    if not OPENAI_API_KEY:
        logger.error("OpenAI API key not configured")
        return create_fallback_question(content, difficulty_level, content_source, question_type, include_real_world, multi_step)

    try:
        # Create a dynamic prompt based on parameters
        real_world_requirement = "realistic, professional scenario" if include_real_world else "theoretical scenario"
        step_requirement = "multi-step solution with clear phases" if multi_step else "comprehensive solution"
        industry_context = f"in the {industry_focus} industry" if industry_focus != "auto" else "in a relevant professional context"

        prompt = f"""Create a Level 3 {question_type} question that requires students to apply knowledge in practical scenarios.

LEARNING CONTENT ({content_strategy}):
{content}

REQUIREMENTS:
- Create a {real_world_requirement} requiring deep application of the learning content
- Design for {industry_context}
- Include clear task instructions for what the student needs to accomplish
- Provide a {step_requirement}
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
  ],
  "sampleAnswers": {{
    "excellentAnswer": {{
      "response": "Example of excellent quality response",
      "score": 90
    }},
    "goodAnswer": {{
      "response": "Example of good quality response",
      "score": 75
    }},
    "basicAnswer": {{
      "response": "Example of basic quality response",
      "score": 60
    }}
  }}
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
                return create_fallback_question(content, difficulty_level, content_source, question_type, include_real_world, multi_step)
        else:
            logger.error(f"OpenAI API error: {response.status_code} - {response.text}")
            return create_fallback_question(content, difficulty_level, content_source, question_type, include_real_world, multi_step)

    except Exception as e:
        logger.error(f"OpenAI request failed: {e}")
        return create_fallback_question(content, difficulty_level, content_source, question_type, include_real_world, multi_step)

def create_fallback_question(
    content: str,
    difficulty_level: str,
    content_source: str = "unknown",
    question_type: str = "application",
    include_real_world: bool = True,
    multi_step: bool = False
) -> dict:
    """
    Create a simple fallback question when OpenAI is not available
    """
    scenario_type = "real-world project" if include_real_world else "theoretical scenario"
    task_approach = "multi-step approach with clear phases" if multi_step else "comprehensive solution"

    # Adjust scenario based on content source
    if content_source == "rag_context":
        content_description = "the knowledge from your notes"
        scenario_intro = f"You are working on a {scenario_type} that requires applying {content_description}:"
    elif content_source == "atom_only":
        content_description = "this concept"
        scenario_intro = f"You are working on a {scenario_type} that requires applying {content_description}:"
    else:
        content_description = "the provided knowledge"
        scenario_intro = f"You are working on a {scenario_type} that requires applying {content_description}:"

    return {
        "questionType": question_type,
        "scenario": f"{scenario_intro} {content[:100]}...",
        "task": f"Develop a {task_approach} to apply this knowledge to solve the problem in your field.",
        "constraints": [
            "Consider practical limitations and resources",
            "Provide specific implementation steps",
            "Address potential challenges and solutions"
        ],
        "expectedOutput": "A detailed analysis showing understanding and practical application of the content",
        "difficultyLevel": difficulty_level,
        "estimatedTimeMinutes": 15,
        "hints": [
            "Think about practical applications of this content",
            "Consider step-by-step implementation approach",
            "Address challenges and provide solutions"
        ],
        "sampleAnswers": {
            "excellentAnswer": {
                "response": f"An excellent response would demonstrate deep understanding of the content and provide comprehensive, well-structured analysis with specific examples and practical implementation details.",
                "score": 90
            },
            "goodAnswer": {
                "response": f"A good response would show solid understanding with practical examples and clear implementation steps, though may lack some depth or detail.",
                "score": 75
            },
            "basicAnswer": {
                "response": f"A basic response would demonstrate fundamental understanding but with limited examples and superficial analysis.",
                "score": 60
            }
        },
        "metadata": {
            "source": "fallback",
            "generatedAt": datetime.utcnow().isoformat() + "Z"
        }
    }
