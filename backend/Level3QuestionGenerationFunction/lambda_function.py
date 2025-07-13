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

        prompt = f"""You are an expert educational designer creating profound, meaningful Level 3 application questions that challenge students to think deeply and apply knowledge in realistic contexts.

LEARNING CONTENT ({content_strategy}):
{content}

ANALYSIS TASK:
1. Identify the core concept and its key principles
2. Extract the most important contextual information that enriches understanding
3. Find real-world applications where this knowledge creates significant value
4. Design a scenario that requires deep thinking, not just recall

QUESTION DESIGN PRINCIPLES:
- Create a {real_world_requirement} that feels authentic and important
- Design for {industry_context} where this knowledge makes a real difference
- Require students to synthesize, analyze, and apply - not just describe
- Include specific, meaningful constraints that mirror real-world limitations
- Challenge students to think like professionals in the field
- Appropriate for {difficulty_level} level students
- Completion time: 15-20 minutes

CONTEXT INTEGRATION:
- If the content mentions specific examples, build upon them meaningfully
- If there are related concepts (like convergent evolution), weave them into the scenario
- Create connections between the core concept and broader implications
- Make the question feel personally relevant and intellectually stimulating

RESPONSE FORMAT (JSON):
{{
  "questionType": "application",
  "scenario": "A compelling, specific scenario that feels authentic and important. Should establish clear context, stakeholders, and why this matters. (3-4 sentences)",
  "task": "Precise, actionable instructions that require deep thinking and application. Should specify deliverables and success criteria. (2-3 sentences)",
  "constraints": [
    "Specific, realistic limitation that adds complexity",
    "Resource or time constraint that mirrors real-world conditions",
    "Technical or practical requirement that requires deeper understanding"
  ],
  "expectedOutput": "Detailed description of what constitutes an excellent response, including key elements, depth of analysis, and practical considerations",
  "difficultyLevel": "{difficulty_level}",
  "estimatedTimeMinutes": 15,
  "hints": [
    "Strategic hint that guides thinking about the core concept's application",
    "Practical hint about implementation or methodology",
    "Analytical hint about evaluation or optimization"
  ],
  "sampleAnswers": {{
    "excellentAnswer": {{
      "response": "Detailed example showing sophisticated understanding and practical application",
      "score": 90
    }},
    "goodAnswer": {{
      "response": "Solid example showing good understanding with room for deeper analysis",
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
    Create a meaningful fallback question when OpenAI is not available
    """

    # Extract key information from content
    lines = content.split('\n')
    primary_concept = ""
    field = ""
    key_concepts = []

    for line in lines:
        if line.startswith("Primary Concept:"):
            primary_concept = line.replace("Primary Concept:", "").strip()
        elif line.startswith("Field:"):
            field = line.replace("Field:", "").strip()
        elif line.startswith("Key Concepts:"):
            concepts_text = line.replace("Key Concepts:", "").strip()
            key_concepts = [c.strip() for c in concepts_text.split(',')]

    # Create meaningful scenario based on content
    if field.lower() == "biology" and "echolocation" in primary_concept.lower():
        if "convergent evolution" in content.lower():
            scenario = f"""You are a research biologist leading a comparative study on convergent evolution. Your team has been tasked with investigating how {primary_concept.lower()} evolved independently in different species. The research has significant implications for understanding evolutionary pressures and could inform bio-inspired technology development. Your findings will be presented to an international conference on evolutionary biology."""

            task = f"""Design a comprehensive research methodology that: 1) Compares the mechanisms underlying {primary_concept.lower()} across species, 2) Analyzes the environmental factors that led to this convergent solution, and 3) Proposes how this understanding could inspire technological innovations."""

            constraints = [
                "Must include both genetic and behavioral analysis methods",
                "Research timeline limited to 18 months with a $500K budget",
                "Results must be applicable to bio-inspired engineering applications"
            ]
        else:
            scenario = f"""You are a bioengineering consultant working with a robotics company developing autonomous underwater vehicles. The team wants to implement {primary_concept.lower()} principles for navigation in murky water conditions where traditional sensors fail. This technology could revolutionize underwater exploration and marine research."""

            task = f"""Develop a bio-inspired navigation system that applies the principles of {primary_concept.lower()}. Your solution must address signal processing, environmental adaptation, and real-time decision making."""

            constraints = [
                "System must work in zero-visibility conditions",
                "Power consumption limited to 50W maximum",
                "Must distinguish between biological and artificial objects"
            ]
    else:
        # Generic but improved fallback
        scenario = f"""You are a specialist consultant brought in to solve a complex challenge that requires deep understanding of {primary_concept.lower()}. The project has high stakes and your expertise in this area is critical for success."""

        task = f"""Develop a comprehensive solution that demonstrates mastery of {primary_concept.lower()} and its practical applications."""

        constraints = [
            "Must consider real-world limitations and constraints",
            "Solution should be implementable with current technology",
            "Must address potential risks and mitigation strategies"
        ]

    return {
        "questionType": question_type,
        "scenario": scenario,
        "task": task,
        "constraints": constraints,
        "expectedOutput": f"A detailed solution demonstrating deep understanding of {primary_concept.lower()}, practical implementation steps, analysis of challenges, and innovative applications of the underlying principles",
        "difficultyLevel": difficulty_level,
        "estimatedTimeMinutes": 15,
        "hints": [
            f"Consider the fundamental principles behind {primary_concept.lower()} and how they apply to your scenario",
            "Think about the practical challenges and how professionals in this field would approach them",
            "Analyze both the technical and broader implications of your solution"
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
