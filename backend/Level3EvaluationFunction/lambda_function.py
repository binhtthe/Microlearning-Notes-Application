import json
import logging
import os
import urllib.request
import urllib.parse
from datetime import datetime
import re

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Get OpenAI API key from environment
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')

def lambda_handler(event, context):
    """
    Intelligent Level 3 evaluation using advanced analysis
    """
    try:
        logger.info("Level 3 Evaluation - Processing request")
        
        # Parse the request - handle multiple formats
        if 'body' in event:
            if isinstance(event['body'], str):
                request_data = json.loads(event['body'])
            else:
                request_data = event['body']
        elif isinstance(event, str):
            request_data = json.loads(event)
        else:
            request_data = event
            
        # Extract parameters with flexible structure
        question_data = request_data.get('questionData', {})
        user_response = request_data.get('userResponse', '')
        atom_content = request_data.get('atomContent', '')
        context = request_data.get('context', '')
        
        # Handle different question formats (from your new generator)
        scenario = question_data.get('scenario', '')
        primary_question = question_data.get('primaryQuestion', question_data.get('task', ''))
        hints = question_data.get('hints', [])
        difficulty_level = question_data.get('difficultyLevel', 'intermediate')

        logger.info(f"Evaluating response: {len(user_response)} chars, difficulty: {difficulty_level}")
        logger.info(f"Question data - scenario: {len(scenario)} chars, primary_question: {len(primary_question)} chars")

        # Validate inputs
        if not user_response.strip():
            return create_error_response(400, 'Empty user response', 'User response cannot be empty')

        # More flexible validation - allow evaluation even with minimal question data
        if not primary_question and not scenario and not atom_content:
            return create_error_response(400, 'Missing question data', 'At least one of primaryQuestion, scenario, or atomContent is required for evaluation')

        # Use atom_content as fallback if question data is minimal
        if not primary_question and not scenario:
            primary_question = f"Explain your understanding of: {atom_content}"
            scenario = f"Based on the concept: {atom_content}"
            logger.info(f"Using atom_content as fallback for question data")

        # Perform intelligent evaluation
        evaluation_result = evaluate_intelligently(
            scenario=scenario,
            primary_question=primary_question,
            hints=hints,
            difficulty_level=difficulty_level,
            user_response=user_response,
            atom_content=atom_content,
            context=context
        )
        
        logger.info(f"Evaluation complete - Score: {evaluation_result['score']}")
        
        return create_success_response(evaluation_result)
        
    except Exception as e:
        logger.error(f"Error in Level 3 evaluation: {str(e)}")
        return create_error_response(500, 'Internal server error', str(e))

def evaluate_intelligently(scenario, primary_question, hints, difficulty_level, 
                         user_response, atom_content, context):
    """
    Intelligent evaluation using AI or advanced fallback
    """
    
    # Try OpenAI first if available
    if OPENAI_API_KEY:
        try:
            return evaluate_with_advanced_openai(
                scenario, primary_question, hints, difficulty_level,
                user_response, atom_content, context
            )
        except Exception as e:
            logger.error(f"OpenAI evaluation failed: {e}")
            logger.info("Falling back to intelligent analysis")
    
    # Use intelligent fallback
    return evaluate_with_intelligent_analysis(
        scenario, primary_question, hints, difficulty_level,
        user_response, atom_content, context
    )

def evaluate_with_advanced_openai(scenario, primary_question, hints, difficulty_level,
                                user_response, atom_content, context):
    """
    Advanced OpenAI evaluation with intelligent prompting
    """
    
    # Create intelligent evaluation prompt
    prompt = f"""You are an expert educator evaluating a student's response to a challenging application question. Think deeply about what this question is really testing.

LEARNING CONTENT:
{atom_content}

ADDITIONAL CONTEXT:
{context}

QUESTION DETAILS:
Scenario: {scenario}
Main Question: {primary_question}
Difficulty Level: {difficulty_level}
Guidance Provided: {'; '.join(hints) if hints else 'None'}

STUDENT'S RESPONSE:
{user_response}

EVALUATION APPROACH:
First, understand what this question is really testing:
1. What core concepts must the student understand?
2. What type of thinking does this question require? (analysis, synthesis, evaluation, application)
3. What would a professional in this field need to demonstrate?
4. How should the difficulty level affect expectations?

Then evaluate the response on these dimensions:

**Conceptual Understanding (30%)**
- Does the student grasp the core concepts?
- Are there misconceptions or gaps?

**Applied Thinking (35%)**
- How well does the student apply knowledge to the scenario?
- Is the reasoning logical and appropriate?
- Does the response show professional-level thinking?

**Depth and Quality (25%)**
- Is the analysis sufficiently deep for the difficulty level?
- Are multiple perspectives considered?
- Is the approach systematic and thorough?

**Communication (10%)**
- Is the response clear and well-organized?
- Are ideas expressed effectively?

SCORING GUIDELINES:
- 90-100: Exceptional - Demonstrates mastery, innovative thinking, professional-quality analysis
- 80-89: Proficient - Strong understanding and application with good analysis
- 70-79: Satisfactory - Adequate understanding and application, meets expectations
- 60-69: Developing - Shows understanding but weak application or significant gaps
- Below 60: Inadequate - Major misconceptions or insufficient demonstration of learning

Return evaluation in JSON format:
{{
  "score": [0-100 integer],
  "isCorrect": [true if score >= 70, false otherwise],
  "feedback": "Concise, actionable feedback (2-3 sentences)",
  "detailedFeedback": "Comprehensive analysis of the response quality and areas for improvement (4-6 sentences)",
  "conceptualUnderstanding": [0-100 score for concept grasp],
  "appliedThinking": [0-100 score for application quality],
  "depthAndQuality": [0-100 score for analysis depth],
  "communication": [0-100 score for clarity],
  "strengths": ["Specific strength 1", "Specific strength 2"],
  "improvements": ["Specific improvement 1", "Specific improvement 2"],
  "nextAction": "[continue if score >= 70, retry if score < 70]",
  "confidenceScore": [0.0-1.0 confidence in this evaluation],
  "evaluationReasoning": "Brief explanation of why this score was assigned"
}}

Focus on what the question is actually testing and whether the student demonstrates the required level of thinking for a {difficulty_level} question."""

    headers = {
        'Authorization': f'Bearer {OPENAI_API_KEY}',
        'Content-Type': 'application/json'
    }
    
    data = {
        'model': 'gpt-3.5-turbo',  
        'messages': [
            {
                'role': 'system',
                'content': 'You are an expert educational evaluator who understands that different questions test different types of thinking. You evaluate based on what each question is actually designed to assess, not generic criteria.'
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'max_tokens': 1200,
        'temperature': 0.2  # Lower temperature for consistent evaluation
    }
    
    # Convert data to JSON and encode
    json_data = json.dumps(data).encode('utf-8')

    # Create request
    req = urllib.request.Request(
        'https://api.openai.com/v1/chat/completions',
        data=json_data,
        headers=headers,
        method='POST'
    )

    # Make request
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            response_data = response.read().decode('utf-8')
            status_code = response.getcode()
    except Exception as e:
        raise Exception(f"OpenAI request failed: {e}")
    
    if status_code == 200:
        result = json.loads(response_data)
        ai_response = result['choices'][0]['message']['content'].strip()
        
        try:
            evaluation_data = json.loads(ai_response)
            
            # Validate and clean response
            evaluation_data = validate_and_clean_evaluation(evaluation_data)
            
            logger.info(f"OpenAI evaluation successful: {evaluation_data['score']}")
            return evaluation_data
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse OpenAI response: {e}")
            raise Exception("Failed to parse OpenAI evaluation")
    else:
        raise Exception(f"OpenAI API error: {status_code}")

def evaluate_with_intelligent_analysis(scenario, primary_question, hints, difficulty_level,
                                     user_response, atom_content, context):
    """
    Intelligent fallback evaluation based on content analysis
    """
    
    logger.info("Using intelligent analysis for evaluation")
    
    # Analyze the response comprehensively
    response_analysis = analyze_response_quality(user_response, atom_content, context)
    
    # Analyze what the question is testing
    question_analysis = analyze_question_requirements(scenario, primary_question, difficulty_level)
    
    # Score based on intelligent analysis
    scores = calculate_intelligent_scores(response_analysis, question_analysis, difficulty_level)
    
    # Generate feedback
    feedback = generate_intelligent_feedback(response_analysis, question_analysis, scores)
    
    overall_score = int(sum(scores.values()) / len(scores))
    
    return {
        "score": overall_score,
        "isCorrect": overall_score >= 70,
        "feedback": feedback["brief"],
        "detailedFeedback": feedback["detailed"],
        "conceptualUnderstanding": scores["conceptual"],
        "appliedThinking": scores["application"],
        "depthAndQuality": scores["depth"],
        "communication": scores["communication"],
        "strengths": feedback["strengths"],
        "improvements": feedback["improvements"],
        "nextAction": "continue" if overall_score >= 70 else "retry",
        "confidenceScore": 0.75,
        "evaluationReasoning": feedback["reasoning"],
        "metadata": {
            "source": "intelligent_analysis",
            "evaluation_timestamp": datetime.utcnow().isoformat() + "Z"
        }
    }

def analyze_response_quality(user_response, atom_content, context):
    """
    Analyze the quality of the user's response
    """
    
    response_lower = user_response.lower()
    words = user_response.split()
    sentences = user_response.split('.')
    
    # Content analysis
    content_keywords = extract_key_terms(atom_content + " " + context)
    keyword_usage = sum(1 for keyword in content_keywords if keyword.lower() in response_lower)
    keyword_coverage = keyword_usage / max(len(content_keywords), 1)
    
    # Structure analysis
    avg_sentence_length = sum(len(s.split()) for s in sentences) / max(len(sentences), 1)
    word_count = len(words)
    
    # Depth indicators
    analysis_words = ['because', 'therefore', 'however', 'although', 'furthermore', 'moreover', 'consequently']
    analysis_count = sum(1 for word in analysis_words if word in response_lower)
    
    # Professional language
    professional_terms = ['implement', 'analyze', 'evaluate', 'consider', 'approach', 'strategy', 'solution']
    professional_count = sum(1 for term in professional_terms if term in response_lower)
    
    # Examples and specificity
    has_examples = any(phrase in response_lower for phrase in ['for example', 'such as', 'specifically', 'in particular'])
    
    return {
        "word_count": word_count,
        "keyword_coverage": keyword_coverage,
        "analysis_depth": analysis_count,
        "professional_language": professional_count,
        "has_examples": has_examples,
        "avg_sentence_length": avg_sentence_length,
        "structure_quality": min(100, (word_count / 10) + (analysis_count * 10))
    }

def analyze_question_requirements(scenario, primary_question, difficulty_level):
    """
    Analyze what the question is actually testing
    """
    
    combined_text = (scenario + " " + primary_question).lower()
    
    # Determine cognitive level required
    if any(word in combined_text for word in ['design', 'create', 'develop', 'propose']):
        cognitive_level = "creation"
    elif any(word in combined_text for word in ['evaluate', 'assess', 'judge', 'critique']):
        cognitive_level = "evaluation"
    elif any(word in combined_text for word in ['analyze', 'compare', 'examine', 'investigate']):
        cognitive_level = "analysis"
    elif any(word in combined_text for word in ['apply', 'implement', 'use', 'solve']):
        cognitive_level = "application"
    else:
        cognitive_level = "understanding"
    
    # Determine domain requirements
    domain_complexity = "high" if any(word in combined_text for word in ['complex', 'comprehensive', 'strategic']) else "medium"
    
    # Expected response characteristics
    if difficulty_level == "advanced":
        expected_depth = "high"
        expected_length = 300
    elif difficulty_level == "intermediate":
        expected_depth = "medium"
        expected_length = 200
    else:
        expected_depth = "basic"
        expected_length = 150
    
    return {
        "cognitive_level": cognitive_level,
        "domain_complexity": domain_complexity,
        "expected_depth": expected_depth,
        "expected_length": expected_length,
        "difficulty_level": difficulty_level
    }

def calculate_intelligent_scores(response_analysis, question_analysis, difficulty_level):
    """
    Calculate scores based on intelligent analysis
    """
    
    # Conceptual understanding score
    conceptual_score = min(100, response_analysis["keyword_coverage"] * 100 + 
                          (20 if response_analysis["word_count"] > 100 else 0))
    
    # Application thinking score
    application_score = min(100, response_analysis["professional_language"] * 15 +
                           response_analysis["analysis_depth"] * 10 +
                           (20 if response_analysis["has_examples"] else 0) +
                           min(40, response_analysis["word_count"] / 5))
    
    # Depth and quality score
    expected_length = question_analysis["expected_length"]
    length_ratio = min(1.5, response_analysis["word_count"] / expected_length)
    depth_score = min(100, length_ratio * 60 + response_analysis["analysis_depth"] * 10)
    
    # Communication score
    communication_score = min(100, response_analysis["structure_quality"])
    
    return {
        "conceptual": int(conceptual_score),
        "application": int(application_score),
        "depth": int(depth_score),
        "communication": int(communication_score)
    }

def generate_intelligent_feedback(response_analysis, question_analysis, scores):
    """
    Generate intelligent, specific feedback
    """
    
    strengths = []
    improvements = []
    
    # Identify strengths
    if scores["conceptual"] >= 80:
        strengths.append("Strong grasp of core concepts")
    if scores["application"] >= 80:
        strengths.append("Good practical application of knowledge")
    if response_analysis["has_examples"]:
        strengths.append("Good use of specific examples")
    if response_analysis["analysis_depth"] >= 3:
        strengths.append("Shows analytical thinking")
    
    # Identify improvements
    if scores["conceptual"] < 70:
        improvements.append("Strengthen understanding of core concepts")
    if scores["application"] < 70:
        improvements.append("Improve practical application and reasoning")
    if scores["depth"] < 70:
        improvements.append("Provide more detailed analysis")
    if scores["communication"] < 70:
        improvements.append("Improve clarity and organization")
    
    # Generate feedback text
    overall_score = sum(scores.values()) / len(scores)
    
    if overall_score >= 85:
        brief = "Excellent response demonstrating strong understanding and application."
    elif overall_score >= 75:
        brief = "Good response with solid understanding. Consider adding more depth."
    elif overall_score >= 65:
        brief = "Adequate response showing basic understanding. Needs more detail and analysis."
    else:
        brief = "Response shows limited understanding. Please review concepts and provide more comprehensive analysis."
    
    detailed = f"Your response demonstrates {scores['conceptual']}% conceptual understanding and {scores['application']}% application quality. " + \
              f"The analysis depth is at {scores['depth']}% of expected level for a {question_analysis['difficulty_level']} question. " + \
              ("Good use of examples and analytical thinking. " if response_analysis["has_examples"] else "Consider adding specific examples. ") + \
              f"Communication clarity is at {scores['communication']}%."
    
    reasoning = f"Score based on {question_analysis['cognitive_level']} requirements for {question_analysis['difficulty_level']} level question"
    
    return {
        "brief": brief,
        "detailed": detailed,
        "strengths": strengths[:3],  # Limit to top 3
        "improvements": improvements[:3],  # Limit to top 3
        "reasoning": reasoning
    }

def extract_key_terms(content):
    """Extract key terms from content"""
    import re
    
    # Find meaningful terms
    words = re.findall(r'\b[a-zA-Z]{4,}\b', content)
    # Filter out common words
    stop_words = {'that', 'with', 'have', 'this', 'will', 'from', 'they', 'been', 'said', 'each', 'which', 'their', 'time', 'would', 'there', 'could', 'other'}
    key_terms = [word for word in words if word.lower() not in stop_words and len(word) > 4]
    
    # Return unique terms
    return list(set(key_terms))[:10]

def validate_and_clean_evaluation(evaluation_data):
    """Validate and clean evaluation data"""
    
    # Ensure score is valid
    score = max(0, min(100, int(evaluation_data.get('score', 0))))
    evaluation_data['score'] = score
    evaluation_data['isCorrect'] = score >= 70
    
    # Ensure required fields exist
    required_fields = {
        'feedback': 'Good response.',
        'detailedFeedback': 'Your response shows understanding of the concepts.',
        'nextAction': 'continue' if score >= 70 else 'retry',
        'confidenceScore': 0.8
    }
    
    for field, default in required_fields.items():
        if field not in evaluation_data:
            evaluation_data[field] = default
    
    # Ensure lists exist
    if 'strengths' not in evaluation_data:
        evaluation_data['strengths'] = []
    if 'improvements' not in evaluation_data:
        evaluation_data['improvements'] = []
    
    return evaluation_data

def create_success_response(data):
    """Create success response"""
    return {
        'statusCode': 200,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        },
        'body': json.dumps(data)
    }

def create_error_response(status_code, error, message):
    """Create error response"""
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        },
        'body': json.dumps({
            'error': error,
            'message': message
        })
    }