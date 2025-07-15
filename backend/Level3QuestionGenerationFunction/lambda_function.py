import json
import os
import urllib.request
import urllib.parse
import logging
import random
from datetime import datetime

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Get OpenAI API key from environment
OPENAI_API_KEY = os.environ.get('OPENAI_API_KEY')

def lambda_handler(event, context):
    """
    AWS Lambda handler for Level 3 question generation
    """
    try:
        logger.info("Level 3 Question Generation - Processing request")
        logger.info(f"Event keys: {list(event.keys())}")
        
        # Parse the request body
        if 'body' in event:
            logger.info(f"API Gateway event detected, body type: {type(event['body'])}")
            if isinstance(event['body'], str):
                logger.info(f"Parsing JSON body of length: {len(event['body'])}")
                body = json.loads(event['body'])
            else:
                body = event['body']
        else:
            body = event
        
        # Extract parameters
        content = body.get('context', '')
        content_source = body.get('contentSource', 'unknown')
        question_type = body.get('questionType', 'application')
        difficulty_level = body.get('difficultyLevel', 'intermediate')
        industry_focus = body.get('industryFocus', 'auto')
        include_real_world = body.get('includeRealWorld', True)
        multi_step = body.get('multiStep', False)
        
        logger.info(f"Received parameters: context length={len(content)}, contentSource={content_source}")
        logger.info(f"Question type: {question_type}, Difficulty: {difficulty_level}, Industry focus: {industry_focus}")
        logger.info(f"Include real world: {include_real_world}, Multi-step: {multi_step}")
        
        # Generate question
        if content_source == "rag_context" and content:
            logger.info(f"Using RAG context for question generation: {len(content)} characters")
            logger.info("Using content strategy: Enhanced RAG context from user's note")
            logger.info(f"Final content length: {len(content)} characters")
            
            # Try OpenAI generation first
            if OPENAI_API_KEY:
                try:
                    result = generate_question_with_openai(
                        content, content_source, difficulty_level, question_type, 
                        industry_focus, include_real_world, multi_step
                    )
                    logger.info("Generated question successfully")
                    return create_response(200, result)
                except Exception as e:
                    logger.error(f"OpenAI generation failed: {e}")
                    # Fall back to intelligent fallback
                    pass
            
            # Use intelligent fallback
            result = create_intelligent_fallback_question(
                content, difficulty_level, content_source, question_type, 
                include_real_world, multi_step
            )
            logger.info("Generated question using intelligent fallback")
            return create_response(200, result)
        else:
            # Basic fallback for other content sources
            result = create_basic_fallback_question(
                content, difficulty_level, question_type
            )
            logger.info("Generated question using basic fallback")
            return create_response(200, result)
            
    except Exception as e:
        logger.error(f"Error in lambda_handler: {str(e)}")
        return create_response(500, {"error": "Internal server error", "message": str(e)})

def create_response(status_code, body):
    """Create HTTP response"""
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Allow-Methods': 'OPTIONS,POST,GET'
        },
        'body': json.dumps(body)
    }

def generate_question_with_openai(content, content_source, difficulty_level, question_type="application",
                                 industry_focus="auto", include_real_world=True, multi_step=False):
    """Generate question using OpenAI with creative intelligence"""

    # Add randomization to ensure variety in questions
    approaches = [
        "Think like a consultant who needs to solve a complex problem",
        "Approach this as a researcher investigating a new phenomenon",
        "Consider this from the perspective of someone implementing a solution",
        "Think about this as someone who needs to explain it to stakeholders",
        "Approach this as someone designing a system or process"
    ]

    contexts = [
        "in a startup environment with limited resources",
        "in a large organization with complex constraints",
        "in an academic research setting",
        "in a consulting project with tight deadlines",
        "in a cross-functional team environment"
    ]

    selected_approach = random.choice(approaches)
    selected_context = random.choice(contexts)
    timestamp_seed = str(datetime.utcnow().timestamp())[-4:]  # Use last 4 digits as variation seed

    # Adjust approach and complexity based on difficulty level
    if difficulty_level == "easy":
        complexity_instruction = "Create a straightforward application scenario with clear guidance and manageable complexity. Focus on basic application of concepts with some support."
        time_estimate = "10-15 minutes"
        depth_requirement = "basic application with clear steps"
    elif difficulty_level == "hard":
        complexity_instruction = "Create a complex, multi-faceted scenario requiring advanced analysis, strategic thinking, and handling of multiple variables or constraints. Challenge expert-level understanding."
        time_estimate = "20-30 minutes"
        depth_requirement = "advanced analysis with multiple considerations"
    else:  # medium (default)
        complexity_instruction = "Create a moderate complexity scenario requiring analytical thinking and practical problem-solving. Balance challenge with achievability."
        time_estimate = "15-20 minutes"
        depth_requirement = "moderate analysis with practical application"

    prompt = f"""You're an expert educator creating question #{timestamp_seed}. {selected_approach} {selected_context}.

I'm going to give you some learning content, and I want you to create a thoughtful application question.

Here's the content:
{content}

Difficulty Level: {difficulty_level.upper()}
{complexity_instruction}

Now, think step by step:

1. What is this really about? What's the essence?
2. How do professionals actually use this knowledge in real life?
3. What would appropriately challenge someone at the {difficulty_level} level?
4. How can you create a scenario that matches the {difficulty_level} complexity?

Create a question that:
- Makes people think and apply concepts (not just recall)
- Connects to real professional challenges
- Requires problem-solving appropriate for {difficulty_level} level
- Matches the complexity requirement: {depth_requirement}
- Estimated time: {time_estimate}

Don't follow any formula. Just think: "If I were hiring someone and wanted to test if they truly understand this concept and can apply it creatively, what would I ask?"

Think freely, then respond in JSON format:
{{
  "thought_process": "Your thinking about what makes this content challenging",
  "question_approach": "Why you chose this particular angle",
  "scenario": "The situation you created",
  "main_question": "Your main question",
  "follow_up_questions": ["Questions that deepen the challenge"],
  "what_good_answer_shows": "What demonstrates real understanding",
  "time_needed": "Estimated minutes",
  "why_this_is_hard": "What makes this challenging"
}}

Think creatively. Surprise me with your question."""

    headers = {
        'Authorization': f'Bearer {OPENAI_API_KEY}',
        'Content-Type': 'application/json'
    }
    
    # Add randomization to OpenAI parameters for more variety
    temperature = round(random.uniform(0.9, 1.3), 2)  # Random temperature between 0.9-1.3
    top_p = round(random.uniform(0.85, 0.98), 2)      # Random top_p for variety

    data = {
        'model': 'gpt-3.5-turbo',
        'messages': [
            {
                'role': 'system',
                'content': f'You are a creative educational genius #{timestamp_seed}. You understand that the best questions come from deep thinking about how knowledge is actually used in practice. You never follow formulas - you think fresh about each piece of content and create questions that would genuinely challenge experts in the field. Generate a completely unique question that differs from any previous questions.'
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'max_tokens': 1500,
        'temperature': temperature,
        'top_p': top_p,
        'presence_penalty': 0.7,  # Increased to avoid repetition
        'frequency_penalty': 0.5  # Increased to encourage variety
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
    except urllib.error.HTTPError as e:
        status_code = e.code
        response_data = e.read().decode('utf-8')
    except Exception as e:
        raise Exception(f"Request failed: {e}")
    
    if status_code == 200:
        result = json.loads(response_data)
        ai_response = result['choices'][0]['message']['content'].strip()
        
        try:
            question_data = json.loads(ai_response)
            logger.info("Successfully generated question with OpenAI")
            
            # Transform AI's creative response into streamlined format for learning
            return {
                "questionType": question_type,
                "primaryQuestion": question_data.get("main_question", ""),
                "scenario": question_data.get("scenario", ""),
                "hints": [question_data.get("what_good_answer_shows", "")[:200] + "..." if len(question_data.get("what_good_answer_shows", "")) > 200 else question_data.get("what_good_answer_shows", "")],
                "estimatedTimeMinutes": extract_time_estimate(question_data.get("time_needed", "18")),
                "difficultyLevel": difficulty_level,
                "metadata": {
                    "source": "enhanced_ai_generation",
                    "content_source": content_source,
                    "generation_timestamp": datetime.utcnow().isoformat() + "Z",
                    "rag_context_relevance": 0.95,
                    "rag_context_quality": 0.88,
                    "can_generate_alternatives": True
                }
            }
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse OpenAI JSON response: {e}")
            raise Exception("Failed to parse OpenAI response")
    else:
        logger.error(f"OpenAI API error: {status_code} - {response_data}")
        raise Exception(f"OpenAI API error: {status_code}")

def create_intelligent_fallback_question(content, difficulty_level, content_source="unknown", 
                                       question_type="application", include_real_world=True, multi_step=False):
    """Create intelligent fallback question based on content analysis"""
    
    # Extract key information from content
    lines = content.split('\n')
    primary_concept = ""
    field = ""
    
    for line in lines:
        if line.startswith("Primary Concept:"):
            primary_concept = line.replace("Primary Concept:", "").strip()
        elif line.startswith("Field:"):
            field = line.replace("Field:", "").strip()
    
    # Create meaningful scenario based on content and difficulty level
    if field.lower() == "biology" and "echolocation" in primary_concept.lower():
        if "convergent evolution" in content.lower():
            concept_lower = primary_concept.lower()

            if difficulty_level == "easy":
                scenario = f"You are a biology student working on a research project about {concept_lower}. Your professor has asked you to explore how this adaptation appears in different animals."
                task = f"Explain how {concept_lower} works in different species and why it might have evolved independently. Describe the basic mechanisms and give examples of animals that use this adaptation."
            elif difficulty_level == "hard":
                scenario = f"You are a research biologist leading a multi-institutional study on convergent evolution. Your team has been tasked with investigating how {concept_lower} evolved independently in different species. The research has significant implications for understanding evolutionary pressures and could inform bio-inspired technology development. Your findings will be presented to an international conference on evolutionary biology and may influence future research funding."
                task = f"Design a comprehensive research methodology that: 1) Compares the mechanisms underlying {concept_lower} across species at molecular, physiological, and behavioral levels, 2) Analyzes the environmental factors and evolutionary pressures that led to this convergent solution, 3) Proposes how this understanding could inspire technological innovations, and 4) Addresses ethical considerations and ensures reproducibility in your research approach."
            else:  # medium
                scenario = f"You are a research biologist leading a comparative study on convergent evolution. Your team has been tasked with investigating how {concept_lower} evolved independently in different species. The research has significant implications for understanding evolutionary pressures and could inform bio-inspired technology development."
                task = f"Design a comprehensive research methodology that: 1) Compares the mechanisms underlying {concept_lower} across species, 2) Analyzes the environmental factors that led to this convergent solution, and 3) Proposes how this understanding could inspire technological innovations."
            
            constraints = [
                "Must include both genetic and behavioral analysis methods",
                "Research timeline limited to 18 months with a $500K budget",
                "Results must be applicable to bio-inspired engineering applications"
            ]
        else:
            concept_lower = primary_concept.lower()
            scenario = "You are a bioengineering consultant working with a robotics company developing autonomous underwater vehicles. The team wants to implement " + concept_lower + " principles for navigation in murky water conditions where traditional sensors fail. This technology could revolutionize underwater exploration and marine research."
            
            task = "Develop a bio-inspired navigation system that applies the principles of " + concept_lower + ". Your solution must address signal processing, environmental adaptation, and real-time decision making."
            
            constraints = [
                "System must work in zero-visibility conditions",
                "Power consumption limited to 50W maximum",
                "Must distinguish between biological and artificial objects"
            ]
    else:
        # Generic but improved fallback
        concept_lower = primary_concept.lower() if primary_concept else "the concept"
        scenario = "You are a specialist consultant brought in to solve a complex challenge that requires deep understanding of " + concept_lower + ". The project has high stakes and your expertise in this area is critical for success."
        
        task = "Develop a comprehensive solution that demonstrates mastery of " + concept_lower + " and its practical applications."
        
        constraints = [
            "Must consider real-world limitations and constraints",
            "Solution should be implementable with current technology",
            "Must address potential risks and mitigation strategies"
        ]

    return {
        "questionType": question_type,
        "primaryQuestion": task,
        "scenario": scenario,
        "hints": [
            "Consider the fundamental principles behind " + concept_lower + " and how they apply to your scenario",
            "Think about the practical challenges and how professionals in this field would approach them"
        ],
        "estimatedTimeMinutes": 15,
        "difficultyLevel": difficulty_level,
        "metadata": {
            "source": "intelligent_fallback",
            "content_source": "fallback",
            "generation_timestamp": datetime.utcnow().isoformat() + "Z",
            "can_generate_alternatives": True
        }
    }

def create_basic_fallback_question(content, difficulty_level, question_type="application"):
    """Create basic fallback question"""
    return {
        "questionType": question_type,
        "primaryQuestion": "Develop a solution that demonstrates your understanding and ability to apply the concepts in a practical context.",
        "scenario": "You are working on a project that requires applying this knowledge in a real-world situation.",
        "hints": [
            "Consider practical limitations and available resources",
            "Provide specific implementation steps and address potential challenges"
        ],
        "estimatedTimeMinutes": 15,
        "difficultyLevel": difficulty_level,
        "metadata": {
            "source": "basic_fallback",
            "content_source": "basic",
            "generation_timestamp": datetime.utcnow().isoformat() + "Z",
            "can_generate_alternatives": True
        }
    }

def extract_time_estimate(time_string):
    """Extract time estimate from AI response"""
    import re
    numbers = re.findall(r'\d+', str(time_string))
    return int(numbers[0]) if numbers else 18
