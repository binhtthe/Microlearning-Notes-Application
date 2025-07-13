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
    Simple Level 3 evaluation using OpenAI
    Takes question, user response, atom content and context, returns detailed evaluation
    """
    try:
        logger.info("Level 3 Evaluation - Processing request")
        
        # Parse the request
        if isinstance(event, str):
            request_data = json.loads(event)
        else:
            request_data = event
            
        # Extract required parameters
        question_data = request_data.get('questionData', {})
        user_response = request_data.get('userResponse', '')
        atom_content = request_data.get('atomContent', '')
        context = request_data.get('context', '')
        
        # Extract question details
        scenario = question_data.get('scenario', '')
        task = question_data.get('task', '')
        expected_output = question_data.get('expectedOutput', '')
        constraints = question_data.get('constraints', [])
        
        logger.info(f"Evaluating response with {len(user_response)} characters")
        logger.info(f"User response preview: {user_response[:100]}...")

        # Validate required fields
        if not user_response.strip():
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'error': 'Empty user response',
                    'message': 'User response cannot be empty'
                })
            }

        if not scenario or not task:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'error': 'Missing question data',
                    'message': 'Question scenario and task are required'
                })
            }

        # Evaluate the response using OpenAI
        evaluation_result = evaluate_with_openai(
            scenario=scenario,
            task=task,
            expected_output=expected_output,
            constraints=constraints,
            user_response=user_response,
            atom_content=atom_content,
            context=context
        )
        
        logger.info(f"Evaluation complete - Score: {evaluation_result['score']}, Is Correct: {evaluation_result['isCorrect']}")
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps(evaluation_result)
        }
        
    except Exception as e:
        logger.error(f"Error in Level 3 evaluation: {str(e)}")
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

def evaluate_with_openai(scenario: str, task: str, expected_output: str, constraints: list, 
                        user_response: str, atom_content: str, context: str) -> dict:
    """
    Evaluate a Level 3 response using OpenAI with a comprehensive evaluation prompt
    """
    
    if not OPENAI_API_KEY:
        logger.error("OpenAI API key not configured")
        return create_fallback_evaluation(user_response)
    
    try:
        # Create a comprehensive evaluation prompt that returns Level 2 compatible format
        evaluation_prompt = f"""You are an expert educator evaluating a student's response to a Level 3 application question. Provide a thorough, fair evaluation.

LEARNING CONTENT:
Core Concept: {atom_content}
Additional Context: {context}

QUESTION DETAILS:
Scenario: {scenario}
Task: {task}
Expected Output: {expected_output}
Constraints: {', '.join(constraints) if constraints else 'None specified'}

STUDENT'S RESPONSE:
{user_response}

EVALUATION INSTRUCTIONS:
Evaluate this response comprehensively on a scale of 0-100 based on:

1. **Understanding (25%)**: Does the student demonstrate clear understanding of the core concept?
2. **Application (30%)**: How well does the student apply the concept to the given scenario?
3. **Analysis & Reasoning (25%)**: Quality of analysis, logical thinking, and problem-solving approach
4. **Completeness & Clarity (20%)**: How complete and well-communicated is the response?

Provide your evaluation in this exact JSON format:
{{
  "score": [0-100 integer],
  "isCorrect": [true if score >= 70, false otherwise],
  "feedback": "Brief, constructive feedback highlighting main strengths and areas for improvement (2-3 sentences)",
  "detailedFeedback": "Comprehensive analysis covering understanding, application, reasoning, and communication. Be specific about what was done well and what could be improved (4-6 sentences)",
  "strengths": ["Strength 1", "Strength 2", "Strength 3"],
  "improvements": ["Area for improvement 1", "Area for improvement 2"],
  "nextAction": "[continue if score >= 70, retry if score < 70]",
  "confidenceScore": [0.0-1.0 float indicating your confidence in this evaluation]
}}

Be fair but thorough. A score of 70+ indicates good understanding and application. Focus on constructive feedback that helps the student improve."""

        headers = {
            'Authorization': f'Bearer {OPENAI_API_KEY}',
            'Content-Type': 'application/json'
        }
        
        data = {
            'model': 'gpt-3.5-turbo',
            'messages': [
                {
                    'role': 'system',
                    'content': 'You are an expert educator who provides fair, detailed, and constructive evaluations of student work.'
                },
                {
                    'role': 'user',
                    'content': evaluation_prompt
                }
            ],
            'max_tokens': 800,
            'temperature': 0.3
        }
        
        response = requests.post(
            'https://api.openai.com/v1/chat/completions',
            headers=headers,
            json=data,
            timeout=30
        )
        
        if response.status_code == 200:
            result = response.json()
            evaluation_text = result['choices'][0]['message']['content'].strip()
            logger.info(f"OpenAI evaluation response: {evaluation_text}")
            
            # Try to parse JSON response
            try:
                evaluation_data = json.loads(evaluation_text)

                # Validate required fields for Level 3
                required_fields = ['score', 'isCorrect', 'feedback', 'detailedFeedback', 'nextAction', 'confidenceScore']
                for field in required_fields:
                    if field not in evaluation_data:
                        raise ValueError(f"Missing required field: {field}")

                # Ensure score is within valid range
                score = max(0, min(100, int(evaluation_data['score'])))
                evaluation_data['score'] = score
                evaluation_data['isCorrect'] = score >= 70

                # Ensure lists exist
                if 'strengths' not in evaluation_data:
                    evaluation_data['strengths'] = []
                if 'improvements' not in evaluation_data:
                    evaluation_data['improvements'] = []

                # Ensure nextAction is appropriate
                if 'nextAction' not in evaluation_data or evaluation_data['nextAction'] not in ['continue', 'retry']:
                    evaluation_data['nextAction'] = 'continue' if score >= 70 else 'retry'

                logger.info(f"Successfully parsed OpenAI evaluation: Score {score}, Correct: {evaluation_data['isCorrect']}")
                return evaluation_data
                
            except (json.JSONDecodeError, ValueError, KeyError) as e:
                logger.error(f"Failed to parse OpenAI response: {e}")
                return create_fallback_evaluation(user_response)
        else:
            logger.error(f"OpenAI API error: {response.status_code} - {response.text}")
            return create_fallback_evaluation(user_response)
            
    except Exception as e:
        logger.error(f"OpenAI evaluation failed: {e}")
        return create_fallback_evaluation(user_response)

def create_fallback_evaluation(user_response: str) -> dict:
    """
    Create a simple fallback evaluation when OpenAI is not available
    """
    # Simple heuristic based on response length and basic checks
    response_length = len(user_response.strip())

    if response_length < 50:
        score = 20
        feedback = "Response is too brief. Please provide more detailed analysis."
        detailed_feedback = "Your response lacks sufficient detail to demonstrate understanding and application of the concept. Consider expanding your analysis with specific examples and explanations."
        strengths = []
        improvements = ["Provide more detailed explanations", "Include specific examples"]
    elif response_length < 150:
        score = 50
        feedback = "Good start, but please provide more comprehensive analysis and examples."
        detailed_feedback = "Your response shows some understanding but needs more depth. Consider adding more specific details about implementation and addressing potential challenges."
        strengths = ["Shows basic understanding"]
        improvements = ["Add more detail", "Include practical examples"]
    elif response_length < 300:
        score = 70
        feedback = "Good response with adequate detail. Consider adding more specific examples."
        detailed_feedback = "Your response demonstrates good understanding and application. The analysis is solid but could benefit from more specific examples and deeper exploration of implementation details."
        strengths = ["Good understanding", "Adequate detail"]
        improvements = ["Add specific examples"]
    else:
        score = 80
        feedback = "Comprehensive response with good detail and analysis."
        detailed_feedback = "Your response shows strong understanding and application of the concept. The analysis is thorough and well-structured. Good use of detail and practical considerations."
        strengths = ["Comprehensive analysis", "Good detail", "Clear communication"]
        improvements = []

    return {
        "score": score,
        "isCorrect": score >= 70,
        "feedback": feedback,
        "detailedFeedback": detailed_feedback,
        "strengths": strengths,
        "improvements": improvements,
        "nextAction": "continue" if score >= 70 else "retry",
        "confidenceScore": 0.5
    }
