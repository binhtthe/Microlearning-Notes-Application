"""
Shared data models and enums for the question generation system.

This module contains all the data classes and enums used across
the different modules of the question generation system.
"""

from dataclasses import dataclass, asdict
from enum import Enum
from typing import Dict, List, Optional, Any


class QuestionType(Enum):
    """Enhanced question types supporting diverse learning approaches."""
    MULTIPLE_CHOICE = "multiple_choice"
    TRUE_FALSE = "true_false"
    FILL_IN_BLANK = "fill_in_blank"
    FLASHCARD = "flashcard"
    MATCHING = "matching"
    OPEN_ENDED = "open_ended"
    CODE = "code"
    SCENARIO = "scenario"


@dataclass
class GeneratedQuestion:
    """Enhanced question data structure with additional fields for rich content."""
    atom_id: str
    level: int
    question_type: str
    text: str
    correct_answer: str
    options: Optional[List[str]] = None
    hint: Optional[str] = None
    guidance: Optional[str] = None
    pairs: Optional[List[Dict[str, str]]] = None
    front: Optional[str] = None
    back: Optional[str] = None
    explanation: Optional[str] = None
    difficulty_score: Optional[float] = None
    domain: Optional[str] = None
    keywords: Optional[List[str]] = None
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization."""
        return asdict(self)


@dataclass
class ContentAnalysis:
    """Comprehensive content analysis results."""
    keywords: List[str]
    core_concepts: List[str]
    related_concepts: List[str]
    relationships: List[Dict[str, str]]
    attributes: List[Dict[str, str]]
    contextual_phrases: List[str]
    domain: str
    term_frequency: Dict[str, int]
    content_type: str  # 'definition', 'process', 'comparison', etc.
    complexity_score: float
    segments: Optional[List[str]] = None  # For long content


@dataclass
class DomainInferenceResult:
    """Result from domain inference with confidence scoring."""
    domain: str
    confidence: float
    source: str  # 'wikidata', 'cache', 'fallback'
    related_domains: List[str]
    entity_id: Optional[str] = None


@dataclass
class DistractorGenerationConfig:
    """Configuration for distractor generation strategies."""
    use_wordnet: bool = True
    use_semantic_similarity: bool = True
    use_contextual_concepts: bool = True
    domain_specific_patterns: bool = True
    difficulty_level: str = "medium"  # 'easy', 'medium', 'hard'
    avoid_obvious: bool = True
    max_distractors: int = 4


@dataclass
class QuestionGenerationConfig:
    """Configuration for question generation strategies."""
    preferred_types: Optional[List[str]] = None
    avoid_templates: bool = True
    use_keywords_in_questions: bool = True
    difficulty_target: str = "level1"  # 'level1', 'level2', 'adaptive'
    domain_specific_patterns: bool = True
    max_question_length: int = 200


# Question pattern templates for different domains
DOMAIN_QUESTION_PATTERNS = {
    "technology": [
        "How does {concept} work in {context}?",
        "What is the purpose of {concept} in {domain}?",
        "Which technology enables {process}?",
        "What happens when {concept} is implemented?"
    ],
    "medicine": [
        "What characterizes {condition} in patients?",
        "How is {treatment} administered for {condition}?",
        "What causes {symptom} in {context}?",
        "Which factor contributes to {process}?"
    ],
    "science": [
        "What occurs during {process}?",
        "How does {concept} affect {outcome}?",
        "What is the relationship between {factor1} and {factor2}?",
        "Which principle explains {phenomenon}?"
    ],
    "business": [
        "What strategy addresses {challenge}?",
        "How does {concept} impact {outcome}?",
        "What approach is used for {process}?",
        "Which factor influences {decision}?"
    ],
    "general": [
        "What is the significance of {concept}?",
        "How is {concept} characterized?",
        "What defines {concept} in this context?",
        "Which aspect of {concept} is most important?"
    ]
}


# Stop words for content analysis
STOP_WORDS = {
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
    'by', 'from', 'up', 'about', 'into', 'through', 'during', 'before', 'after',
    'above', 'below', 'between', 'among', 'this', 'that', 'these', 'those', 'i',
    'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves', 'you', 'your', 'yours',
    'yourself', 'yourselves', 'he', 'him', 'his', 'himself', 'she', 'her', 'hers',
    'herself', 'it', 'its', 'itself', 'they', 'them', 'their', 'theirs', 'themselves',
    'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how', 'all',
    'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no',
    'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can', 'will',
    'just', 'should', 'now', 'also', 'here', 'there', 'then', 'once', 'during',
    'again', 'further', 'then', 'once'
}


# Content type patterns for analysis
CONTENT_TYPE_PATTERNS = {
    'definition': [
        r'\b(is|are|means|refers to|defined as|known as)\b',
        r'\b(definition|meaning|term)\b'
    ],
    'process': [
        r'\b(process|procedure|method|steps|stages)\b',
        r'\b(first|then|next|finally|during)\b',
        r'\b(converts?|transforms?|changes?)\b'
    ],
    'comparison': [
        r'\b(compared to|versus|while|whereas|unlike|similar to)\b',
        r'\b(difference|similarity|contrast)\b'
    ],
    'cause_effect': [
        r'\b(causes?|results? in|leads to|due to|because of)\b',
        r'\b(effect|impact|consequence|outcome)\b'
    ],
    'example': [
        r'\b(for example|such as|including|like)\b',
        r'\b(instance|case|illustration)\b'
    ]
}
