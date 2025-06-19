"""
Modular Question Generation System

This package contains the Level 1 question generation system
with OpenAI-powered question generation for high-quality, diverse questions.

Modules:
- models: Shared data classes and enums
- openai_question_generator: OpenAI-powered question generation
- adaptive_cache: DynamoDB-based learning and caching (optional)
"""

__version__ = "3.0.0"
__author__ = "Microlearning Note Study App"

# Import main classes for easy access
from .models import QuestionType, GeneratedQuestion
from .openai_question_generator import OpenAIQuestionGenerator

# Optional imports for backward compatibility and caching
try:
    from .adaptive_cache import AdaptiveCache
except ImportError:
    AdaptiveCache = None

__all__ = [
    'QuestionType',
    'GeneratedQuestion',
    'OpenAIQuestionGenerator',
    'AdaptiveCache'
]
