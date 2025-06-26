import json
import logging
import re
import math
from dataclasses import dataclass, asdict
from typing import List, Dict, Tuple
from collections import Counter

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Version: 1.0.1 - Enhanced NLP evaluation for Level 2 review system
# test
# test

@dataclass
class Level2EvaluationResult:
    """Data class for Level 2 evaluation results"""
    is_correct: bool
    score: int  # 0-100
    semantic_similarity: float  # 0.0-1.0
    concept_coverage: float  # 0.0-1.0
    identified_concepts: List[str]
    missing_concepts: List[str]
    detailed_feedback: str
    evaluation_level: str  # Excellent, Good, NeedsImprovement, Inadequate
    next_action: str
    should_unlock_level3: bool
    review_interval_days: int
# test
class Level2NLPEvaluator:
    """NLP-based evaluator for Level 2 essay responses"""
    
    def __init__(self):
        self.stop_words = {
            'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
            'by', 'from', 'up', 'about', 'into', 'through', 'during', 'before', 'after',
            'above', 'below', 'between', 'among', 'is', 'are', 'was', 'were', 'be', 'been',
            'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
            'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those',
            'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them'
        }

    def preprocess_text(self, text: str) -> List[str]:
        """Preprocess text for analysis"""
        # Convert to lowercase and remove punctuation
        text = re.sub(r'[^\w\s]', ' ', text.lower())
        # Split into words and remove stop words
        words = [word for word in text.split() if word and word not in self.stop_words and len(word) > 2]
        return words

    def calculate_cosine_similarity(self, text1: str, text2: str) -> float:
        """Calculate cosine similarity between two texts"""
        words1 = self.preprocess_text(text1)
        words2 = self.preprocess_text(text2)
        
        # Create word frequency vectors
        all_words = set(words1 + words2)
        vector1 = [words1.count(word) for word in all_words]
        vector2 = [words2.count(word) for word in all_words]
        
        # Calculate cosine similarity
        dot_product = sum(a * b for a, b in zip(vector1, vector2))
        magnitude1 = math.sqrt(sum(a * a for a in vector1))
        magnitude2 = math.sqrt(sum(a * a for a in vector2))
        
        if magnitude1 == 0 or magnitude2 == 0:
            return 0.0
        
        return dot_product / (magnitude1 * magnitude2)

    def extract_concepts_from_text(self, text: str) -> List[str]:
        """Extract key concepts from text"""
        concepts = []
        
        # Extract quoted terms
        quoted_terms = re.findall(r'["\']([^"\']+)["\']', text)
        concepts.extend(quoted_terms)
        
        # Extract terms in backticks
        backtick_terms = re.findall(r'`([^`]+)`', text)
        concepts.extend(backtick_terms)
        
        # Extract capitalized terms
        capitalized_terms = re.findall(r'\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b', text)
        concepts.extend([term for term in capitalized_terms if len(term) > 3])
        
        # Extract significant words (4+ characters, not common words)
        words = self.preprocess_text(text)
        word_freq = Counter(words)
        significant_words = [word for word, freq in word_freq.most_common(10) if len(word) > 3]
        concepts.extend(significant_words)
        
        # Clean and deduplicate
        cleaned_concepts = []
        for concept in concepts:
            cleaned = concept.strip()
            if cleaned and len(cleaned) > 2 and cleaned.lower() not in [c.lower() for c in cleaned_concepts]:
                cleaned_concepts.append(cleaned)
        
        return cleaned_concepts

    def calculate_concept_coverage(self, user_answer: str, reference_concepts: List[str]) -> Tuple[float, List[str], List[str]]:
        """Calculate how well user answer covers the reference concepts"""
        user_concepts = self.extract_concepts_from_text(user_answer)
        user_text_lower = user_answer.lower()
        
        identified_concepts = []
        missing_concepts = []
        
        for concept in reference_concepts:
            concept_lower = concept.lower()
            # Check if concept or similar term appears in user answer
            if (concept_lower in user_text_lower or 
                any(concept_lower in user_concept.lower() or user_concept.lower() in concept_lower 
                    for user_concept in user_concepts)):
                identified_concepts.append(concept)
            else:
                missing_concepts.append(concept)
        
        coverage = len(identified_concepts) / len(reference_concepts) if reference_concepts else 0.0
        return coverage, identified_concepts, missing_concepts

    def generate_detailed_feedback(self, user_answer: str, note_paragraph: str, 
                                 semantic_similarity: float, concept_coverage: float,
                                 identified_concepts: List[str], missing_concepts: List[str]) -> str:
        """Generate detailed AI-like feedback"""
        
        feedback_parts = []
        
        # Overall assessment
        if semantic_similarity >= 0.8 and concept_coverage >= 0.8:
            feedback_parts.append("🌟 Excellent work! Your response demonstrates a comprehensive understanding of the material.")
        elif semantic_similarity >= 0.7 and concept_coverage >= 0.7:
            feedback_parts.append("👍 Good response! You show a solid grasp of the key concepts.")
        elif semantic_similarity >= 0.5 and concept_coverage >= 0.5:
            feedback_parts.append("📚 Your response shows some understanding, but could be more comprehensive.")
        else:
            feedback_parts.append("🤔 Your response needs more development to fully demonstrate understanding.")
        
        # Concept coverage feedback
        if identified_concepts:
            feedback_parts.append(f"✅ You successfully addressed: {', '.join(identified_concepts[:3])}.")
        
        if missing_concepts:
            feedback_parts.append(f"💡 Consider elaborating on: {', '.join(missing_concepts[:3])}.")
        
        # Specific suggestions
        word_count = len(user_answer.split())
        if word_count < 30:
            feedback_parts.append("📝 Try to provide more detailed explanations to fully demonstrate your understanding.")
        
        if semantic_similarity < 0.6:
            feedback_parts.append("🎯 Focus on the main themes from the source material and explain them in your own words.")
        
        # Encouragement and next steps
        if semantic_similarity >= 0.8:
            feedback_parts.append("🚀 You're ready to progress to more advanced applications!")
        elif semantic_similarity >= 0.6:
            feedback_parts.append("📈 You're on the right track! A bit more detail would strengthen your response.")
        else:
            feedback_parts.append("💪 Review the material and try to explain the key ideas more thoroughly.")
        
        return " ".join(feedback_parts)

    def determine_evaluation_level(self, semantic_similarity: float, concept_coverage: float) -> str:
        """Determine evaluation level based on metrics"""
        combined_score = (semantic_similarity + concept_coverage) / 2
        
        if combined_score >= 0.90:
            return "Excellent"
        elif combined_score >= 0.70:
            return "Good"
        elif combined_score >= 0.50:
            return "NeedsImprovement"
        else:
            return "Inadequate"

    def calculate_review_interval(self, evaluation_level: str) -> int:
        """Calculate review interval based on evaluation level"""
        intervals = {
            "Excellent": 7,      # 1 week
            "Good": 3,           # 3 days
            "NeedsImprovement": 1, # 1 day
            "Inadequate": 0      # 12 hours (0.5 days)
        }
        return intervals.get(evaluation_level, 1)

    def evaluate_level2_response(self, user_answer: str, note_paragraph: str, 
                               key_concepts: List[str]) -> Level2EvaluationResult:
        """Evaluate Level 2 essay response using NLP techniques"""
        
        # Calculate semantic similarity
        semantic_similarity = self.calculate_cosine_similarity(user_answer, note_paragraph)
        
        # Calculate concept coverage
        concept_coverage, identified_concepts, missing_concepts = self.calculate_concept_coverage(
            user_answer, key_concepts)
        
        # Determine evaluation level
        evaluation_level = self.determine_evaluation_level(semantic_similarity, concept_coverage)
        
        # Calculate score (0-100)
        score = int((semantic_similarity * 0.6 + concept_coverage * 0.4) * 100)
        
        # Generate detailed feedback
        detailed_feedback = self.generate_detailed_feedback(
            user_answer, note_paragraph, semantic_similarity, concept_coverage,
            identified_concepts, missing_concepts)
        
        # Determine next action and Level 3 unlock
        is_correct = evaluation_level in ["Excellent", "Good"]
        should_unlock_level3 = evaluation_level in ["Excellent", "Good"] and score >= 70
        next_action = ""  # NextAction now determined by session service based on atom progression
        
        # Calculate review interval
        review_interval_days = self.calculate_review_interval(evaluation_level)
        
        return Level2EvaluationResult(
            is_correct=is_correct,
            score=score,
            semantic_similarity=semantic_similarity,
            concept_coverage=concept_coverage,
            identified_concepts=identified_concepts,
            missing_concepts=missing_concepts,
            detailed_feedback=detailed_feedback,
            evaluation_level=evaluation_level,
            next_action=next_action,
            should_unlock_level3=should_unlock_level3,
            review_interval_days=review_interval_days
        )

def lambda_handler(event, context):
    """AWS Lambda handler for Level 2 NLP evaluation"""
    
    try:
        logger.info(f"Received event: {json.dumps(event)}")
        
        # Parse request body
        if isinstance(event.get('body'), str):
            body = json.loads(event['body'])
        else:
            body = event.get('body', event)
        
        # Extract required parameters
        user_answer = body.get('user_answer')
        note_paragraph = body.get('note_paragraph')
        key_concepts = body.get('key_concepts', [])
        
        # Validate inputs
        if not user_answer:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
                },
                'body': json.dumps({'error': 'user_answer is required'})
            }
        
        if not note_paragraph:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
                },
                'body': json.dumps({'error': 'note_paragraph is required'})
            }
        
        # Evaluate response
        evaluator = Level2NLPEvaluator()
        result = evaluator.evaluate_level2_response(user_answer, note_paragraph, key_concepts)
        
        # Convert to dictionary for JSON response
        result_dict = asdict(result)
        
        logger.info(f"Evaluation result: {result_dict}")
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps(result_dict)
        }
        
    except Exception as e:
        logger.error(f"Error evaluating Level 2 response: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Amz-Date, X-Api-Key, X-Amz-Security-Token, X-User-Id'
            },
            'body': json.dumps({'error': f'Internal server error: {str(e)}'})
        }
