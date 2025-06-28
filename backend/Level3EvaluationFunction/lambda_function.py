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
            
        # Extract required parameters
        question = request_data.get('question', '')
        user_response = request_data.get('user_response', '')
        atom_content = request_data.get('atom_content', '')
        context = request_data.get('context', '')
        criteria = request_data.get('criteria', [])
        question_type = request_data.get('question_type', 'scenario')
        difficulty_level = request_data.get('difficulty_level', 'intermediate')
        
        logger.info(f"Evaluating {question_type} response with {len(user_response)} characters")
        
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
        
        logger.info(f"Evaluation complete - Score: {evaluation_result['overall_score']}, Level: {evaluation_result['evaluation_level']}")
        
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
        'overall_score': overall_score,
        'evaluation_level': evaluation_level,
        'feedback': feedback,
        'detailed_feedback': detailed_feedback,
        'criterion_scores': criterion_scores,
        'analysis': response_analysis,
        'confidence_score': 0.8,  # Static confidence for template-based evaluation
        'strengths': strengths,
        'improvements': improvements,
        'next_steps': next_steps,
        'concept_coverage': calculate_concept_coverage(user_response, atom_content),
        'identified_concepts': extract_concepts(user_response),
        'missing_concepts': identify_missing_concepts(user_response, atom_content)
    }

def analyze_response_structure(user_response: str) -> Dict[str, Any]:
    """Analyze the structure and quality of the response"""
    
    if not user_response or not user_response.strip():
        return {
            'word_count': 0,
            'character_count': 0,
            'sentence_count': 0,
            'paragraph_count': 0,
            'structure_quality': 0.0,
            'logical_flow': 0.0,
            'practical_feasibility': 0.0,
            'readability_score': 0.0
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
        'word_count': word_count,
        'character_count': len(user_response),
        'sentence_count': sentence_count,
        'paragraph_count': paragraph_count,
        'structure_quality': structure_quality,
        'logical_flow': logical_flow,
        'practical_feasibility': practical_feasibility,
        'readability_score': readability_score
    }

def evaluate_criteria(user_response: str, criteria: List[Dict[str, Any]], atom_content: str, question_type: str) -> List[Dict[str, Any]]:
    """Evaluate response against each criterion"""
    
    criterion_scores = []
    
    for criterion in criteria:
        name = criterion.get('name', '')
        weight = criterion.get('weight', 0.25)
        max_score = criterion.get('max_score', 4)
        
        # Calculate score based on criterion type
        score = calculate_criterion_score(user_response, criterion, atom_content, question_type)
        weighted_score = score * weight
        
        # Generate feedback for this criterion
        feedback = generate_criterion_feedback(score, max_score, name)
        
        criterion_scores.append({
            'criterion_name': name,
            'score': score,
            'weighted_score': weighted_score,
            'weight': weight,
            'feedback': feedback,
            'met': score >= (max_score * 0.6),  # 60% threshold
            'evidence_found': find_evidence(user_response, criterion),
            'missing_elements': find_missing_elements(user_response, criterion)
        })
    
    return criterion_scores

def calculate_criterion_score(user_response: str, criterion: Dict[str, Any], atom_content: str, question_type: str) -> int:
    """Calculate score for a specific criterion"""
    
    name = criterion.get('name', '').lower()
    max_score = criterion.get('max_score', 4)
    
    # Basic scoring based on response length and content
    word_count = len(re.findall(r'\b\w+\b', user_response.lower()))
    
    if name.find('understanding') != -1 or name.find('conceptual') != -1:
        # Score based on concept mention and explanation depth
        concept_mentions = user_response.lower().count(atom_content.lower())
        explanation_depth = min(word_count / 50, 4)  # 50 words per point
        score = min(max_score, int((concept_mentions * 2 + explanation_depth) / 2))
        
    elif name.find('application') != -1 or name.find('practical') != -1:
        # Score based on practical terms and implementation details
        practical_terms = ['implement', 'solution', 'approach', 'method', 'strategy', 'plan', 'step']
        practical_count = sum(1 for term in practical_terms if term in user_response.lower())
        score = min(max_score, max(1, int(practical_count * 0.8 + word_count / 75)))
        
    elif name.find('analysis') != -1:
        # Score based on analytical depth and structure
        analytical_terms = ['analyze', 'evaluate', 'assess', 'examine', 'consider', 'compare']
        analytical_count = sum(1 for term in analytical_terms if term in user_response.lower())
        score = min(max_score, max(1, int(analytical_count * 0.7 + word_count / 60)))
        
    else:
        # Default scoring based on response quality
        score = min(max_score, max(1, int(word_count / 40)))
    
    return score

def calculate_overall_score(criterion_scores: List[Dict[str, Any]]) -> int:
    """Calculate overall score from criterion scores"""
    
    if not criterion_scores:
        return 0
    
    total_weighted_score = sum(score['weighted_score'] for score in criterion_scores)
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
    word_count = response_analysis.get('word_count', 0)
    if word_count < 50:
        base_feedback += " Consider providing more detailed explanations."
    elif word_count > 300:
        base_feedback += " Good level of detail in your response."
    
    return base_feedback

def generate_detailed_feedback(criterion_scores: List[Dict[str, Any]], response_analysis: Dict[str, Any]) -> str:
    """Generate detailed feedback"""
    
    feedback_parts = []
    
    # Response analysis feedback
    word_count = response_analysis.get('word_count', 0)
    structure_quality = response_analysis.get('structure_quality', 0)
    
    feedback_parts.append(f"Response Analysis: {word_count} words")
    
    if structure_quality > 0.7:
        feedback_parts.append("✓ Well-structured response")
    elif structure_quality < 0.4:
        feedback_parts.append("⚠ Response could benefit from better structure")
    
    # Criterion-specific feedback
    for criterion in criterion_scores:
        if not criterion['met']:
            feedback_parts.append(f"• {criterion['criterion_name']}: {criterion['feedback']}")
    
    return "\n".join(feedback_parts)

def identify_strengths(criterion_scores: List[Dict[str, Any]], response_analysis: Dict[str, Any]) -> List[str]:
    """Identify strengths in the response"""
    
    strengths = []
    
    # Check for high-scoring criteria
    for criterion in criterion_scores:
        if criterion['score'] >= 3:  # Good performance
            strengths.append(f"Strong {criterion['criterion_name'].lower()}")
    
    # Check response quality
    if response_analysis.get('word_count', 0) >= 150:
        strengths.append("Comprehensive response length")
    
    if response_analysis.get('structure_quality', 0) > 0.7:
        strengths.append("Well-organized structure")
    
    if response_analysis.get('practical_feasibility', 0) > 0.6:
        strengths.append("Practical and implementable ideas")
    
    return strengths[:3]  # Limit to top 3 strengths

def identify_improvements(criterion_scores: List[Dict[str, Any]], response_analysis: Dict[str, Any]) -> List[str]:
    """Identify areas for improvement"""
    
    improvements = []
    
    # Check for low-scoring criteria
    for criterion in criterion_scores:
        if criterion['score'] < 2:  # Poor performance
            improvements.append(f"Improve {criterion['criterion_name'].lower()}")
    
    # Check response quality issues
    if response_analysis.get('word_count', 0) < 100:
        improvements.append("Provide more detailed explanations")
    
    if response_analysis.get('structure_quality', 0) < 0.5:
        improvements.append("Better organize your response")
    
    if response_analysis.get('practical_feasibility', 0) < 0.4:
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
