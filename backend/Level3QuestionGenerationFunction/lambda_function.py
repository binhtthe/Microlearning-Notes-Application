import json
import logging
import os
from datetime import datetime
from typing import Dict, Any, List
import openai
# test
# Set up logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Set OpenAI API key
openai.api_key = os.environ.get('OPENAI_API_KEY')

def lambda_handler(event, context):
    """
    AWS Lambda handler for Level 3 question generation
    """
    try:
        logger.info(f"Level 3 Question Generation Lambda triggered with event: {json.dumps(event)}")
        
        # Parse the request
        if isinstance(event, str):
            request_data = json.loads(event)
        else:
            request_data = event
        
        # Extract parameters
        atom_content = request_data.get('atom_content', '')
        context_data = request_data.get('context', '')
        question_type = request_data.get('question_type', 'application')
        difficulty_level = request_data.get('difficulty_level', 'intermediate')
        industry_focus = request_data.get('industry_focus', 'auto')
        include_real_world = request_data.get('include_real_world', True)
        multi_step = request_data.get('multi_step', False)
        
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
        
        logger.info(f"Successfully generated Level 3 question: {question_data['question_type']}")
        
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

    logger.info(f"Generated question type: {question_data['question_type']}")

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
  "question_type": "application",
  "scenario": "A compelling, realistic scenario that naturally requires the core concept. Should be professionally authentic and engaging (3-4 sentences)",
  "task": "Clear, sophisticated instructions for what the student needs to accomplish. Should require analysis, synthesis, and application (2-3 sentences)",
  "constraints": ["Specific technical requirement 1", "Specific analytical requirement 2", "Specific practical requirement 3", "Specific deliverable requirement 4"],
  "expected_output": "Detailed description of what a comprehensive response should include, with specific components and depth expected",
  "evaluation_criteria": [
    {{"name": "Conceptual Mastery", "description": "Demonstrates deep understanding and accurate application of the core concept", "max_score": 4, "weight": 0.25}},
    {{"name": "Analytical Thinking", "description": "Shows sophisticated analysis, synthesis, and problem-solving approach", "max_score": 4, "weight": 0.25}},
    {{"name": "Practical Application", "description": "Effectively translates theory into realistic, actionable solutions", "max_score": 4, "weight": 0.25}},
    {{"name": "Professional Communication", "description": "Provides clear reasoning, specific examples, and well-structured recommendations", "max_score": 4, "weight": 0.25}}
  ],
  "difficulty_level": "{difficulty_level}",
  "estimated_time_minutes": 20,
  "hints": [
    "Strategic hint 1 that guides deep thinking about the core concept and its implications",
    "Strategic hint 2 that suggests sophisticated approaches to the scenario",
    "Strategic hint 3 that points toward specific examples or applications from the context",
    "Strategic hint 4 that helps with advanced analysis, trade-offs, or implementation considerations"
  ],
  "sample_answer_outline": "Detailed outline of what a strong, comprehensive answer would cover, including key components and depth of analysis expected",
  "sample_answers": {{
    "excellent_answer": {{
      "score": 4,
      "response": "A comprehensive, well-structured response that demonstrates mastery of the concept with sophisticated analysis and practical application",
      "strengths": ["Clear conceptual understanding", "Sophisticated analysis", "Practical solutions", "Professional communication"],
      "score_breakdown": {{"conceptual_mastery": 4, "analytical_thinking": 4, "practical_application": 4, "professional_communication": 4}}
    }},
    "good_answer": {{
      "score": 3,
      "response": "A solid response that shows good understanding with some analysis and practical application, but may lack depth in some areas",
      "strengths": ["Good understanding", "Some analysis", "Practical elements"],
      "weaknesses": ["Could be more detailed", "Analysis could be deeper"],
      "score_breakdown": {{"conceptual_mastery": 3, "analytical_thinking": 3, "practical_application": 3, "professional_communication": 3}}
    }},
    "basic_answer": {{
      "score": 2,
      "response": "A basic response that shows understanding of the concept but limited application and analysis",
      "strengths": ["Shows basic understanding"],
      "weaknesses": ["Limited analysis", "Superficial application", "Lacks depth"],
      "score_breakdown": {{"conceptual_mastery": 2, "analytical_thinking": 2, "practical_application": 2, "professional_communication": 2}}
    }},
    "poor_answer": {{
      "score": 1,
      "response": "A response that shows minimal understanding with little to no practical application or analysis",
      "weaknesses": ["Poor understanding", "No real analysis", "Impractical suggestions", "Poor communication"],
      "score_breakdown": {{"conceptual_mastery": 1, "analytical_thinking": 1, "practical_application": 1, "professional_communication": 1}}
    }}
  }},
  "metadata": {{
    "generation_method": "openai_enhanced_prompt_with_samples",
    "generation_timestamp": "{datetime.utcnow().isoformat()}Z"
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
        response = openai.ChatCompletion.create(
            model="gpt-4",
            messages=[
                {"role": "system", "content": "You are an expert educational content creator who creates engaging, realistic application questions."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.7,
            max_tokens=1500
        )

        # Parse the JSON response
        response_text = response.choices[0].message.content.strip()

        # Clean up the response if it has markdown formatting
        if response_text.startswith("```json"):
            response_text = response_text[7:]
        if response_text.endswith("```"):
            response_text = response_text[:-3]

        question_data = json.loads(response_text)

        logger.info(f"Successfully generated question with OpenAI")
        return question_data

    except Exception as e:
        logger.error(f"Error generating question with OpenAI: {str(e)}")

        # Fallback to a simple structure if OpenAI fails
        return {
            "question_type": "application",
            "scenario": f"Consider a real-world situation where you need to apply the concept: {atom_content}",
            "task": "Explain how you would apply this concept and provide specific examples.",
            "constraints": ["Be specific and practical", "Use concrete examples", "Explain your reasoning"],
            "expected_output": "A detailed response demonstrating practical application",
            "evaluation_criteria": [
                {"name": "Understanding", "description": "Shows clear understanding", "max_score": 4, "weight": 0.5},
                {"name": "Application", "description": "Practical application", "max_score": 4, "weight": 0.5}
            ],
            "difficulty_level": difficulty_level,
            "estimated_time_minutes": 15,
            "hints": ["Think about practical applications", "Consider real-world examples", "Explain your reasoning clearly"],
            "sample_answer_outline": "1. Explain the concept 2. Apply to scenario 3. Provide examples",
            "metadata": {
                "generation_method": "fallback_simple",
                "generation_timestamp": datetime.utcnow().isoformat() + 'Z',
                "error": str(e)
            }
        }

# All the old complex functions have been replaced with the OpenAI-based approach above
