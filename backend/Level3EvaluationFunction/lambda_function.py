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
        
        # Handle different question formats
        scenario = question_data.get('scenario', '')
        primary_question = question_data.get('primaryQuestion', question_data.get('task', ''))
        hints = question_data.get('hints', [])
        difficulty_level = question_data.get('difficultyLevel', 'intermediate')
        expected_answer = question_data.get('expectedAnswer', '')
        key_concepts = question_data.get('keyConcepts', [])

        logger.info(f"Evaluating response: {len(user_response)} chars, difficulty: {difficulty_level}")

        # Validate inputs
        if not user_response.strip():
            return create_error_response(400, 'Empty user response', 'User response cannot be empty')

        if not primary_question and not scenario and not atom_content:
            return create_error_response(400, 'Missing question data', 'At least one of primaryQuestion, scenario, or atomContent is required for evaluation')

        # Use atom_content as fallback if question data is minimal
        if not primary_question and not scenario:
            primary_question = f"Explain your understanding of: {atom_content}"
            scenario = f"Based on the concept: {atom_content}"

        # Perform intelligent evaluation
        evaluation_result = evaluate_intelligently(
            scenario=scenario,
            primary_question=primary_question,
            hints=hints,
            difficulty_level=difficulty_level,
            user_response=user_response,
            atom_content=atom_content,
            context=context,
            expected_answer=expected_answer,
            key_concepts=key_concepts
        )
        
        logger.info(f"Evaluation complete - Score: {evaluation_result['score']}")
        
        return create_success_response(evaluation_result)
        
    except Exception as e:
        logger.error(f"Error in Level 3 evaluation: {str(e)}")
        return create_error_response(500, 'Internal server error', str(e))

def evaluate_intelligently(scenario, primary_question, hints, difficulty_level, 
                         user_response, atom_content, context, expected_answer, key_concepts):
    """
    Intelligent evaluation using AI or advanced fallback
    """
    
    # Try OpenAI first if available
    if OPENAI_API_KEY:
        try:
            return evaluate_with_advanced_openai(
                scenario, primary_question, hints, difficulty_level,
                user_response, atom_content, context, expected_answer, key_concepts
            )
        except Exception as e:
            logger.error(f"OpenAI evaluation failed: {e}")
            logger.info("Falling back to intelligent analysis")
    
    # Use intelligent fallback
    return evaluate_with_intelligent_analysis(
        scenario, primary_question, hints, difficulty_level,
        user_response, atom_content, context, expected_answer, key_concepts
    )

def evaluate_with_advanced_openai(scenario, primary_question, hints, difficulty_level,
                                user_response, atom_content, context, expected_answer, key_concepts):
    """
    Dynamic OpenAI evaluation with content-aware assessment
    """
    
    # Create dynamic, content-aware evaluation prompt
    prompt = f"""You are an expert educational evaluator. Analyze this student response with deep understanding of what they actually wrote, not using generic templates.

LEARNING CONTENT:
{atom_content}

CONTEXT: {context}

QUESTION:
Scenario: {scenario}
Question: {primary_question}
Difficulty: {difficulty_level}
Hints given: {'; '.join(hints) if hints else 'None'}
Expected elements: {expected_answer if expected_answer else 'Analyze based on content'}
Key concepts: {', '.join(key_concepts) if key_concepts else 'Determine from context'}

STUDENT RESPONSE TO ANALYZE:
{user_response}

EVALUATION INSTRUCTIONS:

1. READ AND UNDERSTAND the student's actual response thoroughly
2. IDENTIFY what the student specifically wrote about, mentioned, explained, or demonstrated
3. ANALYZE the quality of their specific thoughts, not against a template
4. PROVIDE feedback based on their actual content and thinking

Your evaluation must be:
- SPECIFIC to what the student actually wrote
- BASED ON EVIDENCE from their response
- FOCUSED ON THEIR ACTUAL THINKING PROCESS
- HELPFUL for their specific strengths and gaps

Return JSON with SPECIFIC, EVIDENCE-BASED evaluation:

{{
  "score": [0-100],
  "isCorrect": [true if >= 50, false if < 50],
  "feedback": "Brief comment about what the student actually demonstrated",
  "detailedFeedback": "Specific analysis of their actual response content and quality",
  "conceptualUnderstanding": [0-100],
  "appliedThinking": [0-100], 
  "depthAndQuality": [0-100],
  "communication": [0-100],
  "correctAspects": ["What they specifically got right with quotes/references"],
  "incorrectAspects": ["What they specifically got wrong with quotes/references"],
  "missingAspects": ["What they didn't address that was needed"],
  "knowledgeGaps": ["Specific concepts they seem to misunderstand or lack"],
  "improvements": ["Specific ways to improve based on their actual response"],
  "nextAction": "continue" or "retry",
  "confidenceScore": [0.8-1.0],
  "teacherComment": "Personal comment about their specific response and progress",
  "studyRecommendations": ["Specific study suggestions based on their gaps"],
  "conceptsToReview": ["Specific concepts they need to work on"],
  "practiceActivities": ["Specific practice based on their weaknesses"],
  "evaluationReasoning": "Why this score based on their specific response content"
}}

CRITICAL: Base everything on what the student ACTUALLY wrote, not on generic criteria. Quote or reference specific parts of their response in your feedback."""

    headers = {
        'Authorization': f'Bearer {OPENAI_API_KEY}',
        'Content-Type': 'application/json'
    }
    
    data = {
        'model': 'gpt-3.5-turbo',
        'messages': [
            {
                'role': 'system',
                'content': '''You are an expert teacher who reads student responses carefully and provides specific, evidence-based feedback. You never use generic templates or boilerplate responses. Every piece of feedback you give references specific content from the student's actual response.

Your evaluation principles:
1. Read the response completely and understand what the student is trying to communicate
2. Identify specific strengths in their thinking and expression  
3. Point out specific errors or misconceptions with examples
4. Suggest improvements based on what they actually wrote
5. Provide encouragement based on their genuine efforts and insights

You avoid generic phrases like "good understanding" without specifying what understanding they demonstrated.'''
            },
            {
                'role': 'user',
                'content': prompt
            }
        ],
        'max_tokens': 2000,
        'temperature': 0.1  # Low temperature for consistent, focused analysis
    }
    
    json_data = json.dumps(data).encode('utf-8')
    req = urllib.request.Request(
        'https://api.openai.com/v1/chat/completions',
        data=json_data,
        headers=headers,
        method='POST'
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as response:
            response_data = response.read().decode('utf-8')
            status_code = response.getcode()
    except Exception as e:
        raise Exception(f"OpenAI request failed: {e}")
    
    if status_code == 200:
        result = json.loads(response_data)
        ai_response = result['choices'][0]['message']['content'].strip()
        
        try:
            evaluation_data = json.loads(ai_response)
            evaluation_data = validate_evaluation_response(evaluation_data, user_response)
            
            logger.info(f"Content-aware evaluation successful: {evaluation_data['score']}")
            return evaluation_data
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse OpenAI response: {e}")
            evaluation_data = extract_json_from_response(ai_response)
            if evaluation_data:
                evaluation_data = validate_evaluation_response(evaluation_data, user_response)
                return evaluation_data
            raise Exception("Failed to parse OpenAI evaluation")
    else:
        raise Exception(f"OpenAI API error: {status_code}")

def evaluate_with_intelligent_analysis(scenario, primary_question, hints, difficulty_level,
                                     user_response, atom_content, context, expected_answer, key_concepts):
    """
    Content-aware fallback evaluation
    """
    
    logger.info("Using content-aware intelligent analysis")
    
    # Analyze actual response content
    content_analysis = analyze_actual_response_content(user_response, atom_content, key_concepts)
    
    # Analyze question requirements  
    question_requirements = analyze_question_requirements(scenario, primary_question, difficulty_level)
    
    # Generate content-specific scores
    scores = calculate_content_aware_scores(content_analysis, question_requirements, expected_answer)
    
    # Generate specific, non-template feedback
    feedback = generate_content_specific_feedback(
        content_analysis, question_requirements, scores, user_response
    )
    
    overall_score = int(sum(scores.values()) / len(scores))
    
    return {
        "score": overall_score,
        "isCorrect": overall_score >= 50,
        "feedback": feedback["brief"],
        "detailedFeedback": feedback["detailed"],
        "conceptualUnderstanding": scores["conceptual"],
        "appliedThinking": scores["application"],
        "depthAndQuality": scores["depth"],
        "communication": scores["communication"],
        "correctAspects": feedback["correct_aspects"],
        "incorrectAspects": feedback["incorrect_aspects"],
        "missingAspects": feedback["missing_aspects"],
        "knowledgeGaps": feedback["knowledge_gaps"],
        "improvements": feedback["improvements"],
        "nextAction": "continue" if overall_score >= 50 else "retry",
        "confidenceScore": 0.75,
        "teacherComment": feedback["teacher_comment"],
        "studyRecommendations": feedback["study_recommendations"],
        "conceptsToReview": feedback["concepts_to_review"],
        "practiceActivities": feedback["practice_activities"],
        "evaluationReasoning": feedback["reasoning"],
        "metadata": {
            "source": "content_aware_analysis",
            "evaluation_timestamp": datetime.utcnow().isoformat() + "Z",
            "analysis_method": "dynamic_content_analysis"
        }
    }

def analyze_actual_response_content(user_response, atom_content, key_concepts):
    """
    Analyze what the student actually wrote about
    """
    
    response_lower = user_response.lower()
    sentences = [s.strip() for s in user_response.split('.') if s.strip()]
    words = user_response.split()
    
    # Identify topics the student actually discussed
    discussed_topics = extract_discussed_topics(user_response, atom_content)
    
    # Check for specific concept mentions
    concept_mentions = {}
    if key_concepts:
        for concept in key_concepts:
            mentions = count_concept_mentions(user_response, concept)
            if mentions > 0:
                concept_mentions[concept] = mentions
    
    # Analyze reasoning patterns
    reasoning_indicators = find_reasoning_patterns(user_response)
    
    # Check for examples and specificity  
    examples_found = extract_examples_from_response(user_response)
    
    # Assess depth of explanation
    explanation_depth = assess_explanation_depth(user_response)
    
    # Identify technical terms used
    technical_terms = identify_technical_terms(user_response, atom_content)
    
    return {
        "discussed_topics": discussed_topics,
        "concept_mentions": concept_mentions,
        "reasoning_indicators": reasoning_indicators,
        "examples_found": examples_found,
        "explanation_depth": explanation_depth,
        "technical_terms": technical_terms,
        "word_count": len(words),
        "sentence_count": len(sentences),
        "response_text": user_response
    }

def extract_discussed_topics(response, atom_content):
    """
    Extract what topics the student actually discussed
    """
    response_lower = response.lower()
    topics = []
    
    # Look for key phrases that indicate topic discussion
    topic_indicators = [
        r"talk about (\w+)",
        r"discuss (\w+)", 
        r"explain (\w+)",
        r"(\w+) is important",
        r"the (\w+) shows",
        r"regarding (\w+)",
        r"about (\w+)"
    ]
    
    for pattern in topic_indicators:
        matches = re.findall(pattern, response_lower)
        topics.extend(matches)
    
    # Extract nouns and technical terms as potential topics
    words = response.split()
    potential_topics = [word for word in words if len(word) > 4 and word[0].isupper()]
    
    return list(set(topics + potential_topics))

def count_concept_mentions(response, concept):
    """
    Count how many times a concept is mentioned or referenced
    """
    response_lower = response.lower()
    concept_lower = concept.lower()
    
    # Direct mentions
    direct_count = response_lower.count(concept_lower)
    
    # Related word mentions (simple stemming)
    related_words = generate_related_words(concept)
    related_count = sum(response_lower.count(word.lower()) for word in related_words)
    
    return direct_count + related_count

def generate_related_words(concept):
    """
    Generate related words for a concept
    """
    # Simple related word generation
    related = []
    
    # Add plural/singular forms
    if concept.endswith('s'):
        related.append(concept[:-1])
    else:
        related.append(concept + 's')
    
    # Add common variations
    concept_variations = {
        'analyze': ['analysis', 'analytical', 'analyzing'],
        'strategy': ['strategic', 'strategies'],
        'implement': ['implementation', 'implementing'],
        'evaluate': ['evaluation', 'evaluating'],
        'develop': ['development', 'developing']
    }
    
    for base, variations in concept_variations.items():
        if base in concept.lower():
            related.extend(variations)
    
    return related

def find_reasoning_patterns(response):
    """
    Find actual reasoning patterns in the response
    """
    response_lower = response.lower()
    
    patterns_found = {}
    
    # Causal reasoning
    causal_words = ['because', 'since', 'due to', 'as a result', 'therefore', 'thus', 'consequently']
    patterns_found['causal'] = sum(1 for word in causal_words if word in response_lower)
    
    # Comparative reasoning
    comparative_words = ['however', 'whereas', 'compared to', 'in contrast', 'similarly', 'unlike']
    patterns_found['comparative'] = sum(1 for word in comparative_words if word in response_lower)
    
    # Conditional reasoning
    conditional_words = ['if', 'when', 'unless', 'provided that', 'assuming']
    patterns_found['conditional'] = sum(1 for word in conditional_words if word in response_lower)
    
    # Sequential reasoning
    sequential_words = ['first', 'then', 'next', 'finally', 'subsequently']
    patterns_found['sequential'] = sum(1 for word in sequential_words if word in response_lower)
    
    return patterns_found

def extract_examples_from_response(response):
    """
    Extract actual examples mentioned in the response
    """
    examples = []
    
    # Look for example indicators
    example_patterns = [
        r"for example,?\s+([^.]+)",
        r"such as\s+([^.]+)",
        r"like\s+([^.]+)",
        r"including\s+([^.]+)",
        r"specifically,?\s+([^.]+)"
    ]
    
    for pattern in example_patterns:
        matches = re.findall(pattern, response, re.IGNORECASE)
        examples.extend([match.strip() for match in matches])
    
    return examples

def assess_explanation_depth(response):
    """
    Assess how deep the explanation actually goes
    """
    sentences = [s.strip() for s in response.split('.') if s.strip()]
    
    depth_indicators = {
        'surface': 0,  # Just stating facts
        'elaboration': 0,  # Explaining why/how
        'analysis': 0,  # Breaking down components
        'synthesis': 0  # Connecting ideas
    }
    
    for sentence in sentences:
        sentence_lower = sentence.lower()
        
        # Surface level - just stating
        if any(word in sentence_lower for word in ['is', 'are', 'was', 'were']) and len(sentence.split()) < 10:
            depth_indicators['surface'] += 1
        
        # Elaboration - explaining
        elif any(word in sentence_lower for word in ['because', 'since', 'why', 'how']):
            depth_indicators['elaboration'] += 1
        
        # Analysis - breaking down
        elif any(word in sentence_lower for word in ['component', 'aspect', 'element', 'part', 'factor']):
            depth_indicators['analysis'] += 1
        
        # Synthesis - connecting
        elif any(word in sentence_lower for word in ['connect', 'relate', 'link', 'combine', 'integrate']):
            depth_indicators['synthesis'] += 1
    
    return depth_indicators

def identify_technical_terms(response, atom_content):
    """
    Identify technical terms actually used by the student
    """
    # Extract potential technical terms from atom content
    atom_terms = set(re.findall(r'\b[A-Z][a-z]+\b', atom_content))
    
    # Find which ones the student actually used
    used_terms = []
    for term in atom_terms:
        if term.lower() in response.lower():
            used_terms.append(term)
    
    return used_terms

def calculate_content_aware_scores(content_analysis, question_requirements, expected_answer):
    """
    Calculate scores based on actual content analysis
    """
    
    # Conceptual score based on concept mentions and technical terms
    concept_score = 0
    if content_analysis["concept_mentions"]:
        concept_score += min(40, len(content_analysis["concept_mentions"]) * 10)
    if content_analysis["technical_terms"]:
        concept_score += min(30, len(content_analysis["technical_terms"]) * 8)
    if content_analysis["discussed_topics"]:
        concept_score += min(30, len(content_analysis["discussed_topics"]) * 6)
    
    # Application score based on reasoning and examples
    application_score = 0
    reasoning_total = sum(content_analysis["reasoning_indicators"].values())
    application_score += min(50, reasoning_total * 12)
    if content_analysis["examples_found"]:
        application_score += min(30, len(content_analysis["examples_found"]) * 15)
    application_score += min(20, content_analysis["word_count"] / 15)
    
    # Depth score based on explanation depth
    depth_weights = {'surface': 1, 'elaboration': 3, 'analysis': 5, 'synthesis': 8}
    depth_score = 0
    for level, count in content_analysis["explanation_depth"].items():
        depth_score += count * depth_weights[level]
    depth_score = min(100, depth_score)
    
    # Communication score based on structure and clarity
    communication_score = 0
    avg_sentence_length = content_analysis["word_count"] / max(content_analysis["sentence_count"], 1)
    if 10 <= avg_sentence_length <= 25:  # Good sentence length
        communication_score += 40
    if content_analysis["sentence_count"] >= 3:  # Multiple sentences
        communication_score += 30
    communication_score += min(30, content_analysis["word_count"] / 10)
    
    return {
        "conceptual": min(100, max(0, int(concept_score))),
        "application": min(100, max(0, int(application_score))),
        "depth": min(100, max(0, int(depth_score))),
        "communication": min(100, max(0, int(communication_score)))
    }

def generate_content_specific_feedback(content_analysis, question_requirements, scores, user_response):
    """
    Generate feedback specific to what the student actually wrote
    """
    
    # Extract specific quotes for reference
    response_excerpt = user_response[:200] + "..." if len(user_response) > 200 else user_response
    
    # Generate specific correct aspects
    correct_aspects = []
    if content_analysis["concept_mentions"]:
        concepts_mentioned = list(content_analysis["concept_mentions"].keys())
        correct_aspects.append(f"You correctly addressed {', '.join(concepts_mentioned[:3])}")
    
    if content_analysis["examples_found"]:
        correct_aspects.append(f"Good use of specific examples: {content_analysis['examples_found'][0][:50]}...")
    
    if content_analysis["reasoning_indicators"]["causal"] > 0:
        correct_aspects.append("You demonstrated causal reasoning in your explanation")
    
    # Generate specific incorrect aspects based on actual content
    incorrect_aspects = []
    if scores["conceptual"] < 60:
        missing_concepts = []
        # This would need to be determined by comparing with expected concepts
        if missing_concepts:
            incorrect_aspects.append(f"You didn't address key concepts: {', '.join(missing_concepts)}")
    
    # Generate missing aspects based on what wasn't covered
    missing_aspects = []
    if not content_analysis["examples_found"]:
        missing_aspects.append("Your response would benefit from specific examples")
    
    if sum(content_analysis["reasoning_indicators"].values()) == 0:
        missing_aspects.append("More analytical reasoning needed to support your points")
    
    # Generate specific improvements
    improvements = []
    if content_analysis["explanation_depth"]["surface"] > content_analysis["explanation_depth"]["elaboration"]:
        improvements.append("Expand on your points with more detailed explanations")
    
    if content_analysis["word_count"] < 100:
        improvements.append("Provide more comprehensive responses with greater detail")
    
    # Generate overall feedback
    overall_score = sum(scores.values()) / len(scores)
    
    if overall_score >= 80:
        brief = f"Strong response! You effectively addressed {len(content_analysis['discussed_topics'])} key topics with good reasoning."
    elif overall_score >= 65:
        brief = f"Good start with {len(content_analysis['concept_mentions'])} concepts mentioned. Consider adding more depth and examples."
    elif overall_score >= 50:
        brief = f"You show understanding but need to develop your analysis further. Good effort on {'reasoning' if sum(content_analysis['reasoning_indicators'].values()) > 0 else 'basic explanation'}."
    else:
        brief = "Your response shows initial thinking but needs significant development in analysis and detail."
    
    # Detailed feedback referencing actual content
    detailed_parts = []
    detailed_parts.append(f"In your response, you wrote about {len(content_analysis['discussed_topics'])} main topics")
    if content_analysis["technical_terms"]:
        detailed_parts.append(f"and used technical terms like {', '.join(content_analysis['technical_terms'][:3])}")
    detailed_parts.append(f"Your reasoning showed {sum(content_analysis['reasoning_indicators'].values())} analytical connections")
    
    detailed = ". ".join(detailed_parts) + "."
    
    return {
        "brief": brief,
        "detailed": detailed,
        "correct_aspects": correct_aspects,
        "incorrect_aspects": incorrect_aspects,
        "missing_aspects": missing_aspects,
        "knowledge_gaps": [],  # Would be determined by content analysis
        "improvements": improvements,
        "teacher_comment": f"I can see you put thought into this response. {'Keep building on your analysis skills' if scores['depth'] < 70 else 'Your analytical approach is developing well'}.",
        "study_recommendations": generate_specific_study_recommendations(content_analysis, scores),
        "concepts_to_review": [],  # Would be based on missing concepts
        "practice_activities": generate_specific_practice_activities(content_analysis, scores),
        "reasoning": f"Score based on your specific discussion of {len(content_analysis['discussed_topics'])} topics with {sum(content_analysis['reasoning_indicators'].values())} reasoning elements"
    }

def generate_specific_study_recommendations(content_analysis, scores):
    """
    Generate study recommendations based on actual response analysis
    """
    recommendations = []
    
    if scores["conceptual"] < 70:
        recommendations.append("Review the core concepts you didn't mention in your response")
    
    if not content_analysis["examples_found"]:
        recommendations.append("Practice finding specific examples to illustrate your points")
    
    if sum(content_analysis["reasoning_indicators"].values()) < 2:
        recommendations.append("Work on connecting ideas with reasoning words like 'because', 'therefore', 'however'")
    
    return recommendations

def generate_specific_practice_activities(content_analysis, scores):
    """
    Generate practice activities based on actual response weaknesses
    """
    activities = []
    
    if content_analysis["word_count"] < 150:
        activities.append("Practice writing longer, more detailed explanations")
    
    if content_analysis["explanation_depth"]["analysis"] == 0:
        activities.append("Practice breaking down concepts into components and analyzing relationships")
    
    if not content_analysis["examples_found"]:
        activities.append("Find and practice using specific examples for each concept you learn")
    
    return activities

def analyze_question_requirements(scenario, primary_question, difficulty_level):
    """
    Analyze what the question actually requires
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
    
    return {
        "cognitive_level": cognitive_level,
        "difficulty_level": difficulty_level,
        "expected_length": 200 if difficulty_level == "intermediate" else 150
    }

def extract_json_from_response(response_text):
    """
    Extract JSON from response text if it's embedded
    """
    try:
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())
    except:
        pass
    return None

def validate_evaluation_response(evaluation_data, user_response):
    """
    Validate that evaluation is specific to the actual response
    """
    
    # Ensure score is valid
    score = max(0, min(100, int(evaluation_data.get('score', 0))))
    evaluation_data['score'] = score
    evaluation_data['isCorrect'] = score >= 50

    # Ensure all required fields exist, but only add minimal defaults
    required_fields = {
        'feedback': 'Response analyzed',
        'detailedFeedback': 'Evaluation completed based on response content',
        'nextAction': 'continue' if score >= 50 else 'retry',
        'confidenceScore': 0.85,
        'teacherComment': 'Keep working on developing your analysis skills',
        'evaluationReasoning': 'Score based on response content and quality'
    }
    
    for field, default in required_fields.items():
        if field not in evaluation_data or not evaluation_data[field]:
            evaluation_data[field] = default
    
    # Ensure lists exist but don't add generic content
    list_fields = [
        'correctAspects', 'incorrectAspects', 'missingAspects', 
        'knowledgeGaps', 'improvements', 'studyRecommendations',
        'conceptsToReview', 'practiceActivities'
    ]
    
    for field in list_fields:
        if field not in evaluation_data:
            evaluation_data[field] = []
    
    # Ensure component scores exist
    component_scores = ['conceptualUnderstanding', 'appliedThinking', 'depthAndQuality', 'communication']
    for component in component_scores:
        if component not in evaluation_data:
            evaluation_data[component] = max(40, score - 10)
    
    # Add metadata
    evaluation_data['metadata'] = {
        'source': 'content_aware_evaluation',
        'evaluation_timestamp': datetime.utcnow().isoformat() + "Z",
        'model_used': 'gpt-3.5-turbo',
        'evaluation_version': '4.0',
        'response_length': len(user_response),
        'analysis_method': 'content_specific'
    }
    
    return evaluation_data

def create_success_response(data):
    """Create success response"""
    return {
        'statusCode': 200,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        },
        'body': json.dumps(data, ensure_ascii=False, indent=2)
    }

def create_error_response(status_code, error, message):
    """Create error response"""
    error_response = {
        'error': error,
        'message': message,
        'timestamp': datetime.utcnow().isoformat() + "Z",
        'statusCode': status_code
    }
    
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS', 
            'Access-Control-Allow-Headers':'Content-Type, Authorization'
       },
       'body': json.dumps(error_response, ensure_ascii=False)
   }



