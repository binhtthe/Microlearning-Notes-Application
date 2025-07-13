import json
import logging
import os
import re
from typing import Dict, List, Any, Optional
from datetime import datetime

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

def lambda_handler(event, context):
    """
    AWS Lambda handler for Level 3 response evaluation
    Evaluates application-level responses using rubric-based assessment
    """
    try:
        logger.info(f"Level 3 Evaluation - Processing request")
        
        # Parse the request
        if isinstance(event, str):
            request_data = json.loads(event)
        else:
            request_data = event
            
        # Extract required parameters (camelCase format)
        question = request_data.get('question', '')
        user_response = request_data.get('userResponse', '')
        atom_content = request_data.get('atomContent', '')
        context = request_data.get('context', '')
        criteria = request_data.get('criteria', [])
        question_type = request_data.get('questionType', 'scenario')
        difficulty_level = request_data.get('difficultyLevel', 'intermediate')

        # Extract question data if provided in new format
        question_data = request_data.get('questionData', {})
        if question_data:
            criteria = question_data.get('evaluationCriteria', criteria)
            question_type = question_data.get('questionType', question_type)
            difficulty_level = question_data.get('difficultyLevel', difficulty_level)
        
        logger.info(f"Evaluating {question_type} response with {len(user_response)} characters")
        logger.info(f"User response preview: {user_response[:100]}...")
        logger.info(f"Number of criteria: {len(criteria)}")
        logger.info(f"Criteria names: {[c.get('name', 'Unknown') for c in criteria]}")

        # Check for missing criteria and report error
        if not criteria:
            error_message = "CRITICAL ERROR: No evaluation criteria provided for Level 3 evaluation"
            logger.error(error_message)
            logger.error("This indicates a problem with question generation or storage/retrieval")
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'error': error_message,
                    'message': 'Level 3 evaluation requires evaluation criteria to be provided. Check question generation and storage.'
                })
            }
        
        # Evaluate the response
        evaluation_result = evaluate_level3_response(
            question=question,
            user_response=user_response,
            atom_content=atom_content,
            context=context,
            criteria=criteria,
            question_type=question_type,
            difficulty_level=difficulty_level
        )
        
        logger.info(f"Evaluation complete - Score: {evaluation_result['overallScore']}, Level: {evaluation_result['evaluationLevel']}")
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization'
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

def evaluate_level3_response(
    question: str,
    user_response: str,
    atom_content: str,
    context: str,
    criteria: List[Dict[str, Any]],
    question_type: str,
    difficulty_level: str
) -> Dict[str, Any]:
    """
    Evaluate a Level 3 response using rubric-based assessment
    """
    
    # Analyze response structure
    response_analysis = analyze_response_structure(user_response)
    
    # Evaluate against criteria
    criterion_scores = evaluate_criteria(user_response, criteria, atom_content, question_type)
    
    # Calculate overall score
    overall_score = calculate_overall_score(criterion_scores)
    
    # Determine evaluation level
    evaluation_level = determine_evaluation_level(overall_score)
    
    # Generate feedback
    feedback = generate_feedback(evaluation_level, criterion_scores, response_analysis)
    detailed_feedback = generate_detailed_feedback(criterion_scores, response_analysis)
    
    # Generate strengths and improvements
    strengths = identify_strengths(criterion_scores, response_analysis)
    improvements = identify_improvements(criterion_scores, response_analysis)
    next_steps = generate_next_steps(evaluation_level, improvements)
    
    return {
        'overallScore': overall_score,
        'evaluationLevel': evaluation_level,
        'feedback': feedback,
        'detailedFeedback': detailed_feedback,
        'criterionScores': criterion_scores,
        'analysis': response_analysis,
        'confidenceScore': 0.8,  # Static confidence for template-based evaluation
        'strengths': strengths,
        'improvements': improvements,
        'nextSteps': next_steps,
        'conceptCoverage': calculate_concept_coverage(user_response, atom_content),
        'identifiedConcepts': extract_concepts(user_response),
        'missingConcepts': identify_missing_concepts(user_response, atom_content)
    }

def analyze_response_structure(user_response: str) -> Dict[str, Any]:
    """Analyze the structure and quality of the response"""
    
    if not user_response or not user_response.strip():
        return {
            'wordCount': 0,
            'characterCount': 0,
            'sentenceCount': 0,
            'paragraphCount': 0,
            'structureQuality': 0.0,
            'logicalFlow': 0.0,
            'practicalFeasibility': 0.0,
            'readabilityScore': 0.0
        }
    
    # Basic metrics
    words = re.findall(r'\b\w+\b', user_response.lower())
    sentences = re.split(r'[.!?]+', user_response)
    paragraphs = user_response.split('\n\n')
    
    word_count = len(words)
    sentence_count = len([s for s in sentences if s.strip()])
    paragraph_count = len([p for p in paragraphs if p.strip()])
    
    # Quality metrics
    structure_quality = calculate_structure_quality(paragraph_count, sentence_count)
    logical_flow = calculate_logical_flow(user_response)
    practical_feasibility = calculate_practical_feasibility(user_response)
    readability_score = calculate_readability_score(word_count, sentence_count)
    
    return {
        'wordCount': word_count,
        'characterCount': len(user_response),
        'sentenceCount': sentence_count,
        'paragraphCount': paragraph_count,
        'structureQuality': structure_quality,
        'logicalFlow': logical_flow,
        'practicalFeasibility': practical_feasibility,
        'readabilityScore': readability_score
    }

def evaluate_criteria(user_response: str, criteria: List[Dict[str, Any]], atom_content: str, question_type: str) -> List[Dict[str, Any]]:
    """Evaluate response against each criterion"""
    
    criterion_scores = []
    
    for criterion in criteria:
        name = criterion.get('name', '')
        weight = criterion.get('weight', 0.25)
        max_score = criterion.get('maxScore', 4)
        
        # Calculate score based on criterion type
        score = calculate_criterion_score(user_response, criterion, atom_content, question_type)
        weighted_score = score * weight
        
        # Generate feedback for this criterion
        feedback = generate_criterion_feedback(score, max_score, name)
        
        criterion_scores.append({
            'criterionName': name,
            'score': score,
            'weightedScore': weighted_score,
            'weight': weight,
            'feedback': feedback,
            'met': score >= (max_score * 0.6),  # 60% threshold
            'evidenceFound': find_evidence(user_response, criterion),
            'missingElements': find_missing_elements(user_response, criterion)
        })
    
    return criterion_scores

def calculate_criterion_score(user_response: str, criterion: Dict[str, Any], atom_content: str, question_type: str) -> int:
    """Enhanced criterion scoring that better understands user intentions and response quality"""

    name = criterion.get('name', '').lower()
    max_score = criterion.get('maxScore', 4)

    # Enhanced response analysis
    word_count = len(re.findall(r'\b\w+\b', user_response.lower()))
    sentence_count = len(re.findall(r'[.!?]+', user_response))
    paragraph_count = len([p for p in user_response.split('\n\n') if p.strip()])

    # Analyze response structure and depth
    structure_score = analyze_response_structure_quality(user_response)
    depth_score = analyze_conceptual_depth(user_response, atom_content)

    if name.find('understanding') != -1 or name.find('conceptual') != -1:
        # Enhanced conceptual understanding evaluation
        concept_integration = evaluate_concept_integration(user_response, atom_content)
        explanation_quality = evaluate_explanation_quality(user_response)
        theoretical_grounding = evaluate_theoretical_grounding(user_response, atom_content)

        # Weighted scoring for understanding
        score = min(max_score, int(
            (concept_integration * 0.4 +
             explanation_quality * 0.3 +
             theoretical_grounding * 0.2 +
             structure_score * 0.1) * max_score
        ))

    elif name.find('application') != -1 or name.find('practical') != -1:
        # Enhanced practical application evaluation
        implementation_detail = evaluate_implementation_details(user_response)
        feasibility_assessment = evaluate_solution_feasibility(user_response)
        real_world_consideration = evaluate_real_world_factors(user_response)

        # Weighted scoring for application
        score = min(max_score, int(
            (implementation_detail * 0.4 +
             feasibility_assessment * 0.3 +
             real_world_consideration * 0.2 +
             depth_score * 0.1) * max_score
        ))

    elif name.find('analysis') != -1:
        # Enhanced analytical thinking evaluation
        analytical_depth = evaluate_analytical_depth(user_response)
        evidence_usage = evaluate_evidence_and_reasoning(user_response)
        critical_thinking = evaluate_critical_thinking(user_response)

        # Weighted scoring for analysis
        score = min(max_score, int(
            (analytical_depth * 0.4 +
             evidence_usage * 0.3 +
             critical_thinking * 0.2 +
             structure_score * 0.1) * max_score
        ))

    elif name.find('communication') != -1 or name.find('clarity') != -1:
        # Communication and clarity evaluation
        clarity_score = evaluate_communication_clarity(user_response)
        organization_score = evaluate_response_organization(user_response)

        score = min(max_score, int(
            (clarity_score * 0.5 +
             organization_score * 0.3 +
             structure_score * 0.2) * max_score
        ))

    else:
        # Enhanced default scoring considering multiple factors
        content_quality = evaluate_content_quality(user_response, atom_content)
        response_completeness = evaluate_response_completeness(user_response, question_type)

        score = min(max_score, int(
            (content_quality * 0.5 +
             response_completeness * 0.3 +
             depth_score * 0.2) * max_score
        ))

    # Ensure minimum score of 1 for substantial responses
    return max(1 if word_count > 20 else 0, score)

def calculate_overall_score(criterion_scores: List[Dict[str, Any]]) -> int:
    """Calculate overall score from criterion scores"""
    
    if not criterion_scores:
        return 0
    
    total_weighted_score = sum(score['weightedScore'] for score in criterion_scores)
    total_weight = sum(score['weight'] for score in criterion_scores)
    
    if total_weight == 0:
        return 0
    
    # Convert to 0-100 scale (assuming max individual score is 4)
    normalized_score = (total_weighted_score / total_weight) * 25
    return min(100, max(0, int(normalized_score)))

def determine_evaluation_level(score: int) -> str:
    """Determine evaluation level based on score"""

    if score >= 90:
        return "Excellent"
    elif score >= 70:
        return "Good"
    elif score >= 50:
        return "NeedsImprovement"
    else:
        return "Inadequate"

def generate_feedback(evaluation_level: str, criterion_scores: List[Dict[str, Any]], response_analysis: Dict[str, Any]) -> str:
    """Generate overall feedback based on evaluation"""
    
    feedback_templates = {
        "Excellent": "🌟 Outstanding work! You've demonstrated excellent application of the concept with sophisticated understanding.",
        "Good": "👍 Good application! You show solid understanding and practical thinking.",
        "NeedsImprovement": "📈 Your response shows some understanding, but needs more depth and practical application.",
        "Inadequate": "🔄 Your response needs significant improvement. Focus on understanding the core concept and its practical applications."
    }
    
    base_feedback = feedback_templates.get(evaluation_level, "Your response has been evaluated.")
    
    # Add specific observations
    word_count = response_analysis.get('wordCount', 0)
    if word_count < 50:
        base_feedback += " Consider providing more detailed explanations."
    elif word_count > 300:
        base_feedback += " Good level of detail in your response."
    
    return base_feedback

def generate_detailed_feedback(criterion_scores: List[Dict[str, Any]], response_analysis: Dict[str, Any]) -> str:
    """Generate detailed feedback"""
    
    feedback_parts = []
    
    # Response analysis feedback
    word_count = response_analysis.get('wordCount', 0)
    structure_quality = response_analysis.get('structureQuality', 0)
    
    feedback_parts.append(f"Response Analysis: {word_count} words")
    
    if structure_quality > 0.7:
        feedback_parts.append("✓ Well-structured response")
    elif structure_quality < 0.4:
        feedback_parts.append("⚠ Response could benefit from better structure")
    
    # Criterion-specific feedback
    for criterion in criterion_scores:
        if not criterion['met']:
            feedback_parts.append(f"• {criterion['criterionName']}: {criterion['feedback']}")
    
    return "\n".join(feedback_parts)

def identify_strengths(criterion_scores: List[Dict[str, Any]], response_analysis: Dict[str, Any]) -> List[str]:
    """Identify strengths in the response"""
    
    strengths = []
    
    # Check for high-scoring criteria
    for criterion in criterion_scores:
        if criterion['score'] >= 3:  # Good performance
            strengths.append(f"Strong {criterion['criterionName'].lower()}")
    
    # Check response quality
    if response_analysis.get('wordCount', 0) >= 150:
        strengths.append("Comprehensive response length")

    if response_analysis.get('structureQuality', 0) > 0.7:
        strengths.append("Well-organized structure")

    if response_analysis.get('practicalFeasibility', 0) > 0.6:
        strengths.append("Practical and implementable ideas")
    
    return strengths[:3]  # Limit to top 3 strengths

def identify_improvements(criterion_scores: List[Dict[str, Any]], response_analysis: Dict[str, Any]) -> List[str]:
    """Identify areas for improvement"""
    
    improvements = []
    
    # Check for low-scoring criteria
    for criterion in criterion_scores:
        if criterion['score'] < 2:  # Poor performance
            improvements.append(f"Improve {criterion['criterionName'].lower()}")
    
    # Check response quality issues
    if response_analysis.get('wordCount', 0) < 100:
        improvements.append("Provide more detailed explanations")

    if response_analysis.get('structureQuality', 0) < 0.5:
        improvements.append("Better organize your response")

    if response_analysis.get('practicalFeasibility', 0) < 0.4:
        improvements.append("Include more practical implementation details")
    
    return improvements[:3]  # Limit to top 3 improvements

def generate_next_steps(evaluation_level: str, improvements: List[str]) -> List[str]:
    """Generate next steps based on evaluation"""
    
    if evaluation_level == "Excellent":
        return ["Continue applying concepts to complex scenarios", "Explore advanced applications"]
    elif evaluation_level == "Good":
        return ["Practice with more challenging scenarios", "Focus on implementation details"]
    elif evaluation_level == "NeedsImprovement":
        return ["Review core concepts", "Practice with simpler applications first"]
    else:
        return ["Study the fundamental concepts again", "Start with basic applications"]

# Helper functions for analysis
def calculate_structure_quality(paragraph_count: int, sentence_count: int) -> float:
    """Calculate structure quality score"""
    if paragraph_count == 0 or sentence_count == 0:
        return 0.0
    
    avg_sentences_per_paragraph = sentence_count / paragraph_count
    # Optimal structure has 3-5 sentences per paragraph
    if 3 <= avg_sentences_per_paragraph <= 5:
        return 1.0
    elif 2 <= avg_sentences_per_paragraph <= 6:
        return 0.8
    elif 1 <= avg_sentences_per_paragraph <= 7:
        return 0.6
    else:
        return 0.4

def calculate_logical_flow(user_response: str) -> float:
    """Calculate logical flow score based on transition words"""
    transition_words = ['therefore', 'however', 'furthermore', 'consequently', 'moreover', 'additionally', 'first', 'second', 'finally']
    found_transitions = sum(1 for word in transition_words if word in user_response.lower())
    return min(1.0, found_transitions / 3.0)

def calculate_practical_feasibility(user_response: str) -> float:
    """Calculate practical feasibility score"""
    practical_terms = ['implement', 'solution', 'approach', 'method', 'strategy', 'plan', 'step', 'process', 'procedure']
    found_terms = sum(1 for term in practical_terms if term in user_response.lower())
    return min(1.0, found_terms / 4.0)

# Enhanced evaluation helper functions for better user intention understanding

def analyze_response_structure_quality(user_response: str) -> float:
    """Analyze the structural quality of the response"""
    paragraphs = [p.strip() for p in user_response.split('\n\n') if p.strip()]
    sentences = re.findall(r'[.!?]+', user_response)

    # Check for logical structure
    structure_indicators = ['first', 'second', 'third', 'finally', 'in conclusion', 'therefore', 'however', 'furthermore']
    structure_count = sum(1 for indicator in structure_indicators if indicator in user_response.lower())

    # Score based on organization
    paragraph_score = min(1.0, len(paragraphs) / 3.0)  # Optimal 3+ paragraphs
    sentence_score = min(1.0, len(sentences) / 8.0)    # Optimal 8+ sentences
    structure_score = min(1.0, structure_count / 3.0)  # Good use of transitions

    return (paragraph_score + sentence_score + structure_score) / 3.0

def analyze_conceptual_depth(user_response: str, atom_content: str) -> float:
    """Analyze the conceptual depth of the response"""
    # Look for depth indicators
    depth_terms = ['because', 'therefore', 'consequently', 'as a result', 'this leads to', 'which means', 'due to']
    depth_count = sum(1 for term in depth_terms if term in user_response.lower())

    # Check for concept elaboration
    concept_words = atom_content.lower().split()[:5]  # Key concept words
    elaboration_count = sum(1 for word in concept_words if user_response.lower().count(word) > 1)

    depth_score = min(1.0, depth_count / 3.0)
    elaboration_score = min(1.0, elaboration_count / 2.0)

    return (depth_score + elaboration_score) / 2.0

def evaluate_concept_integration(user_response: str, atom_content: str) -> float:
    """Evaluate how well concepts are integrated into the response"""
    concept_words = [word for word in atom_content.lower().split() if len(word) > 3][:5]

    # Check for meaningful concept usage (not just mention)
    meaningful_usage = 0
    for word in concept_words:
        if word in user_response.lower():
            # Check if used in context (surrounded by explanation)
            word_positions = [m.start() for m in re.finditer(word, user_response.lower())]
            for pos in word_positions:
                context_before = user_response[max(0, pos-50):pos].strip()
                context_after = user_response[pos+len(word):pos+len(word)+50].strip()
                if len(context_before) > 10 and len(context_after) > 10:
                    meaningful_usage += 1
                    break

    return min(1.0, meaningful_usage / max(1, len(concept_words)))

def evaluate_explanation_quality(user_response: str) -> float:
    """Evaluate the quality of explanations provided"""
    explanation_indicators = ['explain', 'because', 'reason', 'why', 'how', 'what', 'when', 'where']
    explanation_count = sum(1 for indicator in explanation_indicators if indicator in user_response.lower())

    # Check for examples and illustrations
    example_indicators = ['example', 'instance', 'such as', 'for example', 'like', 'including']
    example_count = sum(1 for indicator in example_indicators if indicator in user_response.lower())

    explanation_score = min(1.0, explanation_count / 4.0)
    example_score = min(1.0, example_count / 2.0)

    return (explanation_score + example_score) / 2.0

def evaluate_theoretical_grounding(user_response: str, atom_content: str) -> float:
    """Evaluate theoretical grounding and understanding"""
    theory_terms = ['theory', 'principle', 'concept', 'framework', 'model', 'approach', 'methodology']
    theory_count = sum(1 for term in theory_terms if term in user_response.lower())

    # Check for proper terminology usage
    word_count = len(user_response.split())
    terminology_density = theory_count / max(1, word_count / 50)  # Terms per 50 words

    return min(1.0, terminology_density)

def evaluate_implementation_details(user_response: str) -> float:
    """Evaluate the level of implementation detail provided"""
    implementation_terms = ['step', 'phase', 'stage', 'process', 'procedure', 'method', 'technique', 'tool']
    implementation_count = sum(1 for term in implementation_terms if term in user_response.lower())

    # Check for specific details
    detail_indicators = ['specific', 'detailed', 'exactly', 'precisely', 'particular', 'concrete']
    detail_count = sum(1 for indicator in detail_indicators if indicator in user_response.lower())

    implementation_score = min(1.0, implementation_count / 4.0)
    detail_score = min(1.0, detail_count / 2.0)

    return (implementation_score + detail_score) / 2.0

def evaluate_solution_feasibility(user_response: str) -> float:
    """Evaluate the feasibility of proposed solutions"""
    feasibility_terms = ['realistic', 'practical', 'achievable', 'feasible', 'viable', 'workable']
    constraint_terms = ['budget', 'time', 'resource', 'limitation', 'constraint', 'challenge']

    feasibility_count = sum(1 for term in feasibility_terms if term in user_response.lower())
    constraint_count = sum(1 for term in constraint_terms if term in user_response.lower())

    feasibility_score = min(1.0, feasibility_count / 2.0)
    constraint_awareness = min(1.0, constraint_count / 2.0)

    return (feasibility_score + constraint_awareness) / 2.0

def evaluate_real_world_factors(user_response: str) -> float:
    """Evaluate consideration of real-world factors"""
    real_world_terms = ['stakeholder', 'user', 'customer', 'business', 'organization', 'team', 'management']
    context_terms = ['environment', 'situation', 'context', 'setting', 'circumstances', 'conditions']

    real_world_count = sum(1 for term in real_world_terms if term in user_response.lower())
    context_count = sum(1 for term in context_terms if term in user_response.lower())

    return min(1.0, (real_world_count + context_count) / 4.0)

def evaluate_analytical_depth(user_response: str) -> float:
    """Evaluate the depth of analytical thinking"""
    analytical_terms = ['analyze', 'evaluate', 'assess', 'examine', 'investigate', 'explore', 'consider']
    comparison_terms = ['compare', 'contrast', 'versus', 'alternative', 'option', 'choice']

    analytical_count = sum(1 for term in analytical_terms if term in user_response.lower())
    comparison_count = sum(1 for term in comparison_terms if term in user_response.lower())

    analytical_score = min(1.0, analytical_count / 3.0)
    comparison_score = min(1.0, comparison_count / 2.0)

    return (analytical_score + comparison_score) / 2.0

def evaluate_evidence_and_reasoning(user_response: str) -> float:
    """Evaluate use of evidence and reasoning"""
    evidence_terms = ['evidence', 'data', 'research', 'study', 'finding', 'result', 'proof']
    reasoning_terms = ['because', 'therefore', 'thus', 'hence', 'consequently', 'as a result']

    evidence_count = sum(1 for term in evidence_terms if term in user_response.lower())
    reasoning_count = sum(1 for term in reasoning_terms if term in user_response.lower())

    evidence_score = min(1.0, evidence_count / 2.0)
    reasoning_score = min(1.0, reasoning_count / 3.0)

    return (evidence_score + reasoning_score) / 2.0

def evaluate_critical_thinking(user_response: str) -> float:
    """Evaluate critical thinking indicators"""
    critical_terms = ['however', 'although', 'despite', 'nevertheless', 'on the other hand', 'alternatively']
    questioning_terms = ['why', 'what if', 'how', 'question', 'challenge', 'assumption']

    critical_count = sum(1 for term in critical_terms if term in user_response.lower())
    questioning_count = sum(1 for term in questioning_terms if term in user_response.lower())

    return min(1.0, (critical_count + questioning_count) / 4.0)

def evaluate_communication_clarity(user_response: str) -> float:
    """Evaluate communication clarity"""
    sentences = re.findall(r'[.!?]+', user_response)
    words = user_response.split()

    # Average sentence length (optimal: 15-20 words)
    avg_sentence_length = len(words) / max(1, len(sentences))
    length_score = 1.0 if 10 <= avg_sentence_length <= 25 else 0.5

    # Check for clear language
    clear_terms = ['clear', 'obvious', 'evident', 'apparent', 'straightforward', 'simple']
    clarity_count = sum(1 for term in clear_terms if term in user_response.lower())
    clarity_score = min(1.0, clarity_count / 2.0)

    return (length_score + clarity_score) / 2.0

def evaluate_response_organization(user_response: str) -> float:
    """Evaluate response organization"""
    organization_terms = ['first', 'second', 'third', 'next', 'then', 'finally', 'conclusion']
    organization_count = sum(1 for term in organization_terms if term in user_response.lower())

    # Check for numbered or bulleted lists
    list_patterns = re.findall(r'[1-9]\.|•|\*|\-', user_response)
    list_score = min(1.0, len(list_patterns) / 3.0)

    organization_score = min(1.0, organization_count / 3.0)

    return (organization_score + list_score) / 2.0

def evaluate_content_quality(user_response: str, atom_content: str) -> float:
    """Evaluate overall content quality"""
    word_count = len(user_response.split())

    # Length appropriateness (optimal: 200-800 words for Level 3)
    length_score = 1.0 if 150 <= word_count <= 1000 else 0.7 if word_count >= 100 else 0.3

    # Relevance to atom content
    atom_words = [word.lower() for word in atom_content.split() if len(word) > 3][:5]
    relevance_count = sum(1 for word in atom_words if word in user_response.lower())
    relevance_score = min(1.0, relevance_count / max(1, len(atom_words)))

    return (length_score + relevance_score) / 2.0

def evaluate_response_completeness(user_response: str, question_type: str) -> float:
    """Evaluate response completeness based on question type"""
    # For application questions, look for comprehensive application elements
    if question_type == 'application':
        completeness_indicators = ['concept', 'explanation', 'example', 'application', 'reasoning', 'implication']
    else:
        # Fallback for any legacy question types
        completeness_indicators = ['concept', 'explanation', 'example', 'application']

    found_elements = sum(1 for element in completeness_indicators if element in user_response.lower())
    return found_elements / len(completeness_indicators)

def calculate_readability_score(word_count: int, sentence_count: int) -> float:
    """Calculate readability score"""
    if sentence_count == 0:
        return 0.0
    
    avg_words_per_sentence = word_count / sentence_count
    # Optimal readability around 15-20 words per sentence
    if 15 <= avg_words_per_sentence <= 20:
        return 1.0
    elif 10 <= avg_words_per_sentence <= 25:
        return 0.8
    else:
        return 0.6

def calculate_concept_coverage(user_response: str, atom_content: str) -> float:
    """Calculate how well the response covers the concept"""
    if not atom_content:
        return 0.5
    
    concept_words = re.findall(r'\b\w+\b', atom_content.lower())
    response_words = re.findall(r'\b\w+\b', user_response.lower())
    
    if not concept_words:
        return 0.5
    
    coverage = sum(1 for word in concept_words if word in response_words) / len(concept_words)
    return min(1.0, coverage)

def extract_concepts(user_response: str) -> List[str]:
    """Extract key concepts from the response"""
    # Simple extraction of capitalized words and technical terms
    concepts = re.findall(r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b', user_response)
    return list(set(concepts))[:5]  # Return top 5 unique concepts

def identify_missing_concepts(user_response: str, atom_content: str) -> List[str]:
    """Identify concepts that should be mentioned but are missing"""
    if not atom_content:
        return []
    
    concept_words = re.findall(r'\b\w+\b', atom_content.lower())
    response_words = re.findall(r'\b\w+\b', user_response.lower())
    
    missing = [word for word in concept_words if word not in response_words and len(word) > 3]
    return missing[:3]  # Return top 3 missing concepts

def find_evidence(user_response: str, criterion: Dict[str, Any]) -> List[str]:
    """Find evidence in response that supports the criterion"""
    # Simple keyword-based evidence finding
    keywords = criterion.get('keywords', [])
    evidence = []
    
    for keyword in keywords:
        if keyword.lower() in user_response.lower():
            evidence.append(f"Mentions '{keyword}'")
    
    return evidence[:2]  # Limit to 2 pieces of evidence

def find_missing_elements(user_response: str, criterion: Dict[str, Any]) -> List[str]:
    """Find missing elements for the criterion"""
    # Simple implementation - could be enhanced with more sophisticated analysis
    name = criterion.get('name', '').lower()
    
    if 'understanding' in name and len(user_response) < 100:
        return ["Needs more detailed explanation of concepts"]
    elif 'application' in name and 'implement' not in user_response.lower():
        return ["Missing implementation details"]
    elif 'analysis' in name and 'analyze' not in user_response.lower():
        return ["Lacks analytical depth"]
    
    return []

def generate_criterion_feedback(score: int, max_score: int, criterion_name: str) -> str:
    """Generate feedback for a specific criterion"""
    percentage = (score / max_score) * 100
    
    if percentage >= 80:
        return f"Excellent {criterion_name.lower()}"
    elif percentage >= 60:
        return f"Good {criterion_name.lower()}"
    elif percentage >= 40:
        return f"Adequate {criterion_name.lower()}"
    else:
        return f"Needs improvement in {criterion_name.lower()}"
