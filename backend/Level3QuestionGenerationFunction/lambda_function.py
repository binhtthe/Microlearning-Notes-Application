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

    # Create the enhanced prompt for Level 3 application questions
    prompt = f"""You are an expert educational content creator specializing in Level 3 application questions. Level 3 questions require students to apply knowledge to real-world scenarios, analyze complex situations, and demonstrate deep practical understanding.

LEARNING CONTENT:
Core Concept: {atom_content}

Rich Context: {context}

TASK: Create a sophisticated Level 3 application question that requires the student to apply the core concept in a realistic, challenging scenario.

ENHANCED REQUIREMENTS:
1. Create a compelling, realistic scenario that naturally requires deep application of the core concept
2. The scenario should be specific, contextual, and professionally authentic (not generic)
3. Leverage the rich context provided - reference specific examples, processes, or applications mentioned
4. The task should require analysis, synthesis, problem-solving, and critical thinking
5. Include 4 strategic hints that guide sophisticated thinking without revealing answers
6. Make it appropriately challenging for {difficulty_level} level professionals/students
7. Estimated completion time: 15-25 minutes for thoughtful analysis

RESPONSE FORMAT (JSON):
{{
  "questionType": "application",
  "scenario": "A compelling, realistic scenario that naturally requires the core concept. Should be professionally authentic and engaging (3-4 sentences)",
  "task": "Clear, sophisticated instructions for what the student needs to accomplish. Should require analysis, synthesis, and application (2-3 sentences)",
  "constraints": ["Specific technical requirement 1", "Specific analytical requirement 2", "Specific practical requirement 3", "Specific deliverable requirement 4"],
  "expectedOutput": "Detailed description of what a comprehensive response should include, with specific components and depth expected",
  "evaluationCriteria": [
    {{"name": "Conceptual Mastery", "description": "Demonstrates deep understanding and accurate application of the core concept", "maxScore": 4, "weight": 0.25}},
    {{"name": "Analytical Thinking", "description": "Shows sophisticated analysis, synthesis, and problem-solving approach", "maxScore": 4, "weight": 0.25}},
    {{"name": "Practical Application", "description": "Effectively translates theory into realistic, actionable solutions", "maxScore": 4, "weight": 0.25}},
    {{"name": "Professional Communication", "description": "Provides clear reasoning, specific examples, and well-structured recommendations", "maxScore": 4, "weight": 0.25}}
  ],
  "difficultyLevel": "{difficulty_level}",
  "estimatedTimeMinutes": 20,
  "hints": [
    "Strategic hint 1 that guides deep thinking about the core concept and its implications",
    "Strategic hint 2 that suggests sophisticated approaches to the scenario",
    "Strategic hint 3 that points toward specific examples or applications from the context",
    "Strategic hint 4 that helps with advanced analysis, trade-offs, or implementation considerations"
  ],
  "sampleAnswerOutline": "Detailed outline of what a strong, comprehensive answer would cover, including key components and depth of analysis expected",
  "sampleAnswers": {{
    "excellentAnswer": {{
      "score": 4,
      "response": "A comprehensive, well-structured response that demonstrates mastery of the concept with sophisticated analysis and practical application",
      "strengths": ["Clear conceptual understanding", "Sophisticated analysis", "Practical solutions", "Professional communication"],
      "scoreBreakdown": {{"conceptualMastery": 4, "analyticalThinking": 4, "practicalApplication": 4, "professionalCommunication": 4}}
    }},
    "goodAnswer": {{
      "score": 3,
      "response": "A solid response that shows good understanding with some analysis and practical application, but may lack depth in some areas",
      "strengths": ["Good understanding", "Some analysis", "Practical elements"],
      "weaknesses": ["Could be more detailed", "Analysis could be deeper"],
      "scoreBreakdown": {{"conceptualMastery": 3, "analyticalThinking": 3, "practicalApplication": 3, "professionalCommunication": 3}}
    }},
    "basicAnswer": {{
      "score": 2,
      "response": "A basic response that shows understanding of the concept but limited application and analysis",
      "strengths": ["Shows basic understanding"],
      "weaknesses": ["Limited analysis", "Superficial application", "Lacks depth"],
      "scoreBreakdown": {{"conceptualMastery": 2, "analyticalThinking": 2, "practicalApplication": 2, "professionalCommunication": 2}}
    }},
    "poorAnswer": {{
      "score": 1,
      "response": "A response that shows minimal understanding with little to no practical application or analysis",
      "weaknesses": ["Poor understanding", "No real analysis", "Impractical suggestions", "Poor communication"],
      "scoreBreakdown": {{"conceptualMastery": 1, "analyticalThinking": 1, "practicalApplication": 1, "professionalCommunication": 1}}
    }}
  }},
  "metadata": {{
    "generationMethod": "openai_enhanced_prompt_with_samples",
    "generationTimestamp": "{datetime.utcnow().isoformat()}Z"
  }}
}}

CRITICAL QUALITY GUIDELINES:
- Create scenarios that feel authentic and professionally realistic, not artificial or forced
- Ensure the task genuinely requires deep understanding and application of the core concept
- LEVERAGE THE RICH CONTEXT: Reference specific examples, processes, applications, or details mentioned in the context
- Make the scenario domain-appropriate: biology content → biology professional scenarios, technology content → tech scenarios, etc.
- Avoid generic consulting scenarios unless the content is actually business/consulting-related
- The question should feel like a real challenge a professional in that field might face
- Include technical depth and sophistication appropriate for the subject matter
- Create scenarios that require synthesis of multiple aspects of the concept, not just basic recall

CONTEXT INTEGRATION EXAMPLES:
- If context mentions specific examples (like "echolocation in bats and dolphins"), reference these in hints or scenario
- If context describes processes (like "light-dependent reactions"), incorporate these technical details
- If context provides applications (like "fraud detection, recommendation systems"), build scenarios around these
- Use the rich context to create more specific, detailed, and engaging questions

SAMPLE ANSWERS REQUIREMENT:
Generate realistic sample answers for each quality level (excellent=4, good=3, basic=2, poor=1):
- EXCELLENT (Score 4): Comprehensive response demonstrating mastery, sophisticated analysis, practical solutions, clear communication
- GOOD (Score 3): Solid response with good understanding, some analysis, practical elements, but may lack depth
- BASIC (Score 2): Basic response showing understanding but limited application and superficial analysis
- POOR (Score 1): Minimal understanding, little analysis, impractical suggestions, poor communication

Each sample answer should be realistic (not just descriptions) and demonstrate the actual quality level expected.

Generate a sophisticated, context-rich question with realistic sample answers now:"""

    try:
        if not OPENAI_API_KEY:
            raise ValueError("OpenAI API key not found in environment variables")

        headers = {
            "Authorization": f"Bearer {OPENAI_API_KEY}",
            "Content-Type": "application/json"
        }

        payload = {
            "model": "gpt-4",
            "messages": [
                {"role": "system", "content": "You are an expert educational content creator who creates engaging, realistic application questions."},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.7,
            "max_tokens": 1500
        }

        logger.info(f"Making OpenAI API call with model: {payload['model']}")
        response = requests.post(OPENAI_API_URL, headers=headers, json=payload, timeout=30)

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
