"""
Ultimate OpenAI GPT-3.5 Evaluation System
Optimized specifically for GPT-3.5 with advanced prompting, intelligent caching, and comprehensive fallback
Maximum accuracy and reliability with single model architecture
"""
import json
import logging
import os
import re
import unicodedata
import boto3
from boto3.dynamodb.conditions import Key, Attr
from concurrent.futures import ThreadPoolExecutor
from typing import Dict, List, Optional, Tuple
from datetime import datetime, timedelta
import hashlib
# import numpy as np  # Temporarily removed to avoid sentence_transformers import error
from collections import Counter
import time
import random
from dataclasses import dataclass
from enum import Enum
import traceback
from functools import lru_cache

# Fixed deployment issue with commented openai dependency
# Optional imports with fallbacks
try:
    from openai import OpenAI
    openai_available = True
except ImportError:
    OpenAI = None
    openai_available = False

try:
    import redis
    redis_available_import = True
except ImportError:
    redis = None
    redis_available_import = False

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Initialize clients
try:
    if openai_available and OpenAI:
        openai_client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))
    else:
        openai_client = None
        logger.warning("OpenAI client not available, will use fallback evaluation")

    try:
        dynamodb = boto3.resource('dynamodb')
        dynamodb_available = True
    except Exception as e:
        dynamodb = None
        dynamodb_available = False
        logger.warning(f"DynamoDB not available: {e}")
    
    # Redis for caching (optional, falls back to in-memory)
    try:
        if redis_available_import and redis:
            redis_client = redis.Redis(
                host=os.environ.get('REDIS_HOST', 'localhost'),
                port=int(os.environ.get('REDIS_PORT', 6379)),
                decode_responses=True,
                socket_timeout=2,
                socket_connect_timeout=2
            )
            redis_client.ping()  # Test connection
            redis_available = True
        else:
            redis_client = None
            redis_available = False
            logger.info("Redis module not available, using in-memory cache")
    except:
        redis_client = None
        redis_available = False
        logger.warning("Redis not available, using in-memory cache")
        
except Exception as e:
    logger.error(f"Initialization error: {str(e)}")
    raise

class EvaluationMethod(Enum):
    """Evaluation methods for tracking"""
    OPENAI_GPT35 = "openai_gpt35"
    OPENAI_ENHANCED = "openai_gpt35_enhanced"
    RULE_BASED_ADVANCED = "rule_based_advanced"
    CACHED = "cached"
    EMERGENCY_FALLBACK = "emergency_fallback"

@dataclass
class EvaluationMetrics:
    """Detailed evaluation metrics"""
    conceptual_understanding: int
    applied_thinking: int
    depth_and_quality: int
    communication: int
    creativity: int
    critical_thinking: int
    practical_feasibility: int
    coherence: int
    completeness: int
    relevance: int

class AdvancedTextAnalyzer:
    """Advanced text analysis without external NLP libraries"""
    
    def __init__(self):
        # Comprehensive language patterns
        self.vietnamese_chars = re.compile(r'[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]')
        self.vietnamese_words = {
            'common': ['là', 'của', 'và', 'với', 'trong', 'cho', 'từ', 'có', 'được', 'này', 'đó', 'một', 'các', 'những'],
            'verbs': ['làm', 'đi', 'đến', 'về', 'ra', 'lên', 'xuống', 'vào', 'nói', 'nghĩ', 'biết', 'hiểu'],
            'adjectives': ['tốt', 'xấu', 'lớn', 'nhỏ', 'mới', 'cũ', 'đúng', 'sai', 'nhanh', 'chậm', 'cao', 'thấp']
        }
        
        # Technical domain keywords
        self.technical_patterns = {
            'general': ['algorithm', 'methodology', 'framework', 'analysis', 'synthesis', 'evaluation', 'implementation', 'optimization'],
            'vietnamese_tech': ['thuật toán', 'phương pháp', 'khung', 'phân tích', 'tổng hợp', 'đánh giá', 'triển khai', 'tối ưu'],
            'business': ['strategy', 'management', 'process', 'efficiency', 'productivity', 'performance'],
            'academic': ['research', 'theory', 'concept', 'principle', 'hypothesis', 'conclusion']
        }
        
        # Quality indicators
        self.quality_indicators = {
            'structure': ['first', 'second', 'finally', 'therefore', 'however', 'moreover', 'furthermore'],
            'vietnamese_structure': ['thứ nhất', 'thứ hai', 'cuối cùng', 'do đó', 'tuy nhiên', 'hơn nữa', 'bên cạnh đó'],
            'analysis': ['because', 'since', 'due to', 'as a result', 'consequently', 'leads to'],
            'vietnamese_analysis': ['bởi vì', 'do', 'kết quả là', 'dẫn đến', 'gây ra', 'vì vậy']
        }

    def detect_language_advanced(self, text: str) -> Tuple[str, float]:
        """Advanced language detection with confidence scoring"""
        if not text.strip():
            return "english", 0.5
        
        # Character-based analysis
        vietnamese_char_count = len(self.vietnamese_chars.findall(text))
        total_alpha_chars = len(re.findall(r'[a-zA-ZàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]', text))
        
        char_ratio = vietnamese_char_count / max(1, total_alpha_chars)
        
        # Word-based analysis
        words = re.findall(r'\b\w+\b', text.lower())
        vietnamese_word_count = 0
        
        for category in self.vietnamese_words.values():
            vietnamese_word_count += sum(1 for word in words if word in category)
        
        word_ratio = vietnamese_word_count / max(1, len(words))
        
        # Combined scoring
        if char_ratio > 0.03 or word_ratio > 0.15:
            confidence = min(0.95, char_ratio * 15 + word_ratio * 4)
            return "vietnamese", confidence
        elif char_ratio > 0.01 or word_ratio > 0.05:
            return "mixed", 0.7
        else:
            confidence = min(0.9, 1 - char_ratio * 10)
            return "english", confidence

    def extract_advanced_features(self, text: str, language: str) -> Dict:
        """Extract comprehensive text features"""
        if not text.strip():
            return self._empty_features()
        
        features = {
            'word_count': len(text.split()),
            'char_count': len(text),
            'sentence_count': len([s for s in re.split(r'[.!?]+', text) if s.strip()]),
            'paragraph_count': len([p for p in text.split('\n\n') if p.strip()]),
            'avg_word_length': 0,
            'avg_sentence_length': 0,
            'vocabulary_richness': 0,
            'technical_density': 0,
            'structure_quality': 0,
            'analysis_depth': 0,
            'question_count': text.count('?'),
            'exclamation_count': text.count('!'),
            'list_indicators': 0,
            'connecting_words': 0,
            'complex_sentences': 0,
            'readability_score': 0,
            'coherence_indicators': 0,
            'key_concepts': [],
            'sentiment_indicators': {'positive': 0, 'negative': 0, 'neutral': 0}
        }
        
        words = re.findall(r'\b\w+\b', text.lower())
        sentences = [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]
        
        if words:
            features['avg_word_length'] = sum(len(word) for word in words) / len(words)
            features['vocabulary_richness'] = len(set(words)) / len(words)
        
        if sentences:
            features['avg_sentence_length'] = len(words) / len(sentences)
            features['complex_sentences'] = sum(1 for s in sentences if len(s.split()) > 15)
        
        # Technical density analysis
        tech_count = 0
        patterns = self.technical_patterns['vietnamese_tech'] if language == 'vietnamese' else self.technical_patterns['general']
        for pattern in patterns:
            tech_count += len(re.findall(r'\b' + re.escape(pattern) + r'\b', text.lower()))
        
        features['technical_density'] = tech_count / max(1, len(words)) * 100
        
        # Structure quality
        structure_patterns = self.quality_indicators['vietnamese_structure'] if language == 'vietnamese' else self.quality_indicators['structure']
        structure_count = sum(len(re.findall(r'\b' + re.escape(pattern) + r'\b', text.lower())) for pattern in structure_patterns)
        features['structure_quality'] = min(100, structure_count * 20)
        
        # Analysis depth
        analysis_patterns = self.quality_indicators['vietnamese_analysis'] if language == 'vietnamese' else self.quality_indicators['analysis']
        analysis_count = sum(len(re.findall(r'\b' + re.escape(pattern) + r'\b', text.lower())) for pattern in analysis_patterns)
        features['analysis_depth'] = min(100, analysis_count * 15)
        
        # List indicators
        features['list_indicators'] = len(re.findall(r'(?:^\s*[-•*]\s|^\s*\d+\.\s|\b(?:first|second|third|finally)\b)', text, re.MULTILINE | re.IGNORECASE))
        
        # Connecting words
        connecting_words = ['however', 'therefore', 'moreover', 'furthermore', 'nevertheless', 'consequently']
        if language == 'vietnamese':
            connecting_words = ['tuy nhiên', 'do đó', 'hơn nữa', 'bên cạnh đó', 'tuy vậy', 'vì vậy']
        
        features['connecting_words'] = sum(len(re.findall(r'\b' + re.escape(word) + r'\b', text.lower())) for word in connecting_words)
        
        # Coherence indicators
        features['coherence_indicators'] = features['structure_quality'] + features['connecting_words'] * 10
        
        # Basic readability (simplified Flesch-like)
        if sentences and words:
            avg_sentence_len = len(words) / len(sentences)
            avg_syllables = features['avg_word_length'] * 1.3  # Approximation
            features['readability_score'] = max(0, 100 - avg_sentence_len * 1.5 - avg_syllables * 10)
        
        # Extract key concepts (important nouns and technical terms)
        concept_patterns = r'\b(?:[A-Z][a-z]+|[a-z]{4,})\b'
        all_concepts = re.findall(concept_patterns, text)
        # Filter out common words and keep technical/important terms
        stop_words = {'this', 'that', 'with', 'from', 'they', 'have', 'been', 'were', 'said', 'each', 'which', 'their', 'time', 'will', 'about', 'would', 'there', 'could', 'other'}
        features['key_concepts'] = [concept.lower() for concept in all_concepts if concept.lower() not in stop_words][:15]
        
        # Simple sentiment analysis
        positive_words = ['good', 'excellent', 'effective', 'successful', 'beneficial', 'optimal', 'tốt', 'xuất sắc', 'hiệu quả', 'thành công']
        negative_words = ['bad', 'poor', 'ineffective', 'failed', 'problematic', 'difficult', 'xấu', 'kém', 'thất bại', 'khó khăn']
        
        for word in positive_words:
            features['sentiment_indicators']['positive'] += len(re.findall(r'\b' + re.escape(word) + r'\b', text.lower()))
        for word in negative_words:
            features['sentiment_indicators']['negative'] += len(re.findall(r'\b' + re.escape(word) + r'\b', text.lower()))
        
        return features

    def _empty_features(self) -> Dict:
        """Return empty feature set"""
        return {
            'word_count': 0, 'char_count': 0, 'sentence_count': 0, 'paragraph_count': 0,
            'avg_word_length': 0, 'avg_sentence_length': 0, 'vocabulary_richness': 0,
            'technical_density': 0, 'structure_quality': 0, 'analysis_depth': 0,
            'question_count': 0, 'exclamation_count': 0, 'list_indicators': 0,
            'connecting_words': 0, 'complex_sentences': 0, 'readability_score': 0,
            'coherence_indicators': 0, 'key_concepts': [],
            'sentiment_indicators': {'positive': 0, 'negative': 0, 'neutral': 0}
        }

    def calculate_semantic_similarity_comprehensive(self, text1: str, text2: str, language: str) -> float:
        """Comprehensive similarity calculation using multiple methods"""
        if not text1.strip() or not text2.strip():
            return 0.0
        
        similarities = []
        
        # Method 1: Enhanced Jaccard with n-grams
        jaccard_sim = self._calculate_enhanced_jaccard(text1, text2)
        similarities.append(('jaccard', jaccard_sim, 0.3))
        
        # Method 2: Key concept overlap
        concept_sim = self._calculate_concept_similarity(text1, text2, language)
        similarities.append(('concept', concept_sim, 0.25))
        
        # Method 3: Structure similarity
        structure_sim = self._calculate_structure_similarity(text1, text2, language)
        similarities.append(('structure', structure_sim, 0.2))
        
        # Method 4: Semantic phrase matching
        phrase_sim = self._calculate_phrase_similarity(text1, text2)
        similarities.append(('phrase', phrase_sim, 0.25))
        
        # Weighted combination
        if similarities:
            total_weight = sum(weight for _, _, weight in similarities)
            weighted_sum = sum(sim * weight for _, sim, weight in similarities)
            final_similarity = weighted_sum / total_weight
            
            logger.info(f"Similarity breakdown: {[(name, f'{sim:.3f}') for name, sim, _ in similarities]}, Final: {final_similarity:.3f}")
            return min(1.0, final_similarity)
        
        return 0.0

    def _calculate_enhanced_jaccard(self, text1: str, text2: str) -> float:
        """Enhanced Jaccard with unigrams, bigrams, and trigrams"""
        def get_ngrams(text, n):
            words = re.findall(r'\b\w+\b', text.lower())
            return set(' '.join(words[i:i+n]) for i in range(len(words)-n+1) if len(words[i:i+n]) == n)
        
        # Get unigrams, bigrams, trigrams
        unigrams1, unigrams2 = get_ngrams(text1, 1), get_ngrams(text2, 1)
        bigrams1, bigrams2 = get_ngrams(text1, 2), get_ngrams(text2, 2)
        trigrams1, trigrams2 = get_ngrams(text1, 3), get_ngrams(text2, 3)
        
        # Calculate similarities
        uni_sim = len(unigrams1.intersection(unigrams2)) / len(unigrams1.union(unigrams2)) if unigrams1.union(unigrams2) else 0
        bi_sim = len(bigrams1.intersection(bigrams2)) / len(bigrams1.union(bigrams2)) if bigrams1.union(bigrams2) else 0
        tri_sim = len(trigrams1.intersection(trigrams2)) / len(trigrams1.union(trigrams2)) if trigrams1.union(trigrams2) else 0
        
        # Weighted combination (unigrams are less important than phrases)
        return uni_sim * 0.3 + bi_sim * 0.4 + tri_sim * 0.3

    def _calculate_concept_similarity(self, text1: str, text2: str, language: str) -> float:
        """Calculate similarity based on key concepts"""
        features1 = self.extract_advanced_features(text1, language)
        features2 = self.extract_advanced_features(text2, language)
        
        concepts1 = set(features1['key_concepts'])
        concepts2 = set(features2['key_concepts'])
        
        if not concepts1 or not concepts2:
            return 0.0
        
        # Direct overlap
        direct_overlap = len(concepts1.intersection(concepts2))
        
        # Fuzzy matching for related concepts
        fuzzy_score = 0
        for c1 in concepts1:
            for c2 in concepts2:
                if len(c1) > 3 and len(c2) > 3:
                    if c1 in c2 or c2 in c1:
                        fuzzy_score += 0.5
                    elif self._levenshtein_ratio(c1, c2) > 0.7:
                        fuzzy_score += 0.3
        
        total_score = (direct_overlap + fuzzy_score) / max(len(concepts1), len(concepts2))
        return min(1.0, total_score)

    def _calculate_structure_similarity(self, text1: str, text2: str, language: str) -> float:
        """Calculate structural similarity"""
        features1 = self.extract_advanced_features(text1, language)
        features2 = self.extract_advanced_features(text2, language)
        
        # Compare structural features
        structure_features = ['sentence_count', 'paragraph_count', 'list_indicators', 'connecting_words', 'technical_density']
        
        similarities = []
        for feature in structure_features:
            val1, val2 = features1.get(feature, 0), features2.get(feature, 0)
            if val1 + val2 > 0:
                similarity = 1 - abs(val1 - val2) / (val1 + val2)
                similarities.append(similarity)
        
        return sum(similarities) / len(similarities) if similarities else 0.0

    def _calculate_phrase_similarity(self, text1: str, text2: str) -> float:
        """Calculate similarity based on meaningful phrases"""
        # Extract phrases (2-4 words) that are likely meaningful
        def extract_meaningful_phrases(text):
            sentences = re.split(r'[.!?]+', text)
            phrases = set()
            
            for sentence in sentences:
                words = re.findall(r'\b\w+\b', sentence.lower())
                # Extract 2-4 word phrases
                for length in [2, 3, 4]:
                    for i in range(len(words) - length + 1):
                        phrase = ' '.join(words[i:i+length])
                        if len(phrase) > 6 and not self._is_common_phrase(phrase):
                            phrases.add(phrase)
            return phrases
        
        phrases1 = extract_meaningful_phrases(text1)
        phrases2 = extract_meaningful_phrases(text2)
        
        if not phrases1 or not phrases2:
            return 0.0
        
        return len(phrases1.intersection(phrases2)) / len(phrases1.union(phrases2))

    def _is_common_phrase(self, phrase: str) -> bool:
        """Check if phrase is too common to be meaningful"""
        common_phrases = [
            'in the', 'of the', 'to the', 'and the', 'for the', 'with the',
            'this is', 'that is', 'it is', 'we are', 'they are',
            'trong việc', 'của các', 'đối với', 'bởi vì', 'do đó'
        ]
        return any(common in phrase for common in common_phrases)

    def _levenshtein_ratio(self, s1: str, s2: str) -> float:
        """Calculate Levenshtein similarity ratio"""
        if not s1 or not s2:
            return 0.0
        
        distance = self._levenshtein_distance(s1, s2)
        max_len = max(len(s1), len(s2))
        return 1 - (distance / max_len) if max_len > 0 else 0.0

    def _levenshtein_distance(self, s1: str, s2: str) -> int:
        """Calculate Levenshtein distance"""
        if len(s1) < len(s2):
            return self._levenshtein_distance(s2, s1)
        
        if len(s2) == 0:
            return len(s1)
        
        previous_row = list(range(len(s2) + 1))
        for i, c1 in enumerate(s1):
            current_row = [i + 1]
            for j, c2 in enumerate(s2):
                insertions = previous_row[j + 1] + 1
                deletions = current_row[j] + 1
                substitutions = previous_row[j] + (c1 != c2)
                current_row.append(min(insertions, deletions, substitutions))
            previous_row = current_row
        
        return previous_row[-1]

class IntelligentCacheSystem:
    """Intelligent caching system with Redis fallback to in-memory"""
    
    def __init__(self):
        self.memory_cache = {}  # Fallback in-memory cache
        self.cache_stats = {'hits': 0, 'misses': 0}
        self.max_memory_cache_size = 1000
        
    def generate_cache_key(self, user_response: str, question_id: str, evaluation_data: Dict) -> str:
        """Generate intelligent cache key"""
        # Create a comprehensive cache key including critical evaluation parameters
        cache_data = {
            'response_hash': hashlib.md5(user_response.encode()).hexdigest(),
            'question_id': question_id,
            'evaluation_points_hash': hashlib.md5(str(evaluation_data.get('evaluation_points', [])).encode()).hexdigest(),
            'expected_approach_hash': hashlib.md5(str(evaluation_data.get('expected_approach', '')).encode()).hexdigest(),
            'difficulty': evaluation_data.get('difficulty_level', 'medium'),
            'version': 'v2.0'  # Cache version for invalidation
        }
        
        cache_str = json.dumps(cache_data, sort_keys=True)
        return hashlib.sha256(cache_str.encode()).hexdigest()[:32]  # 32 char key
    
    def get_cached_evaluation(self, cache_key: str) -> Optional[Dict]:
        """Get cached evaluation with fallback"""
        try:
            # Try Redis first
            if redis_available:
                cached_data = redis_client.get(f"eval:{cache_key}")
                if cached_data:
                    self.cache_stats['hits'] += 1
                    logger.info("Cache hit (Redis)")
                    return json.loads(cached_data)
            
            # Fallback to memory cache
            if cache_key in self.memory_cache:
                cache_entry = self.memory_cache[cache_key]
                # Check if not expired (24 hours)
                if datetime.now() - cache_entry['timestamp'] < timedelta(hours=24):
                    self.cache_stats['hits'] += 1
                    logger.info("Cache hit (Memory)")
                    return cache_entry['data']
                else:
                    del self.memory_cache[cache_key]
            
            self.cache_stats['misses'] += 1
            return None
            
        except Exception as e:
            logger.warning(f"Cache retrieval error: {str(e)}")
            self.cache_stats['misses'] += 1
            return None
    
    def save_evaluation_to_cache(self, cache_key: str, evaluation_result: Dict, ttl_hours: int = 24):
        """Save evaluation to cache with intelligent TTL"""
        try:
            # Adjust TTL based on confidence
            confidence = evaluation_result.get('confidence', 0.5)
            adjusted_ttl = int(ttl_hours * (0.5 + confidence))  # Higher confidence = longer cache
            
            # Try Redis first
            if redis_available:
                redis_client.setex(
                    f"eval:{cache_key}",
                    adjusted_ttl * 3600,  # Convert to seconds
                    json.dumps(evaluation_result, ensure_ascii=False)
                )
                logger.info(f"Saved to Redis cache with TTL: {adjusted_ttl}h")
            
            # Always save to memory cache as backup
            self._save_to_memory_cache(cache_key, evaluation_result)
            
        except Exception as e:
            logger.warning(f"Cache save error: {str(e)}")
            # Ensure memory cache as fallback
            self._save_to_memory_cache(cache_key, evaluation_result)
    
    def _save_to_memory_cache(self, cache_key: str, evaluation_result: Dict):
        """Save to in-memory cache with size management"""
        # Clean old entries if cache is full
        if len(self.memory_cache) >= self.max_memory_cache_size:
            # Remove oldest entries (simple FIFO)
            oldest_keys = sorted(self.memory_cache.keys(), 
                               key=lambda k: self.memory_cache[k]['timestamp'])[:100]
            for key in oldest_keys:
                del self.memory_cache[key]
        
        self.memory_cache[cache_key] = {
            'data': evaluation_result,
            'timestamp': datetime.now()
        }
    
    def get_cache_stats(self) -> Dict:
        """Get cache performance statistics"""
        total = self.cache_stats['hits'] + self.cache_stats['misses']
        hit_rate = self.cache_stats['hits'] / total if total > 0 else 0
        
        return {
            'hits': self.cache_stats['hits'],
            'misses': self.cache_stats['misses'],
            'hit_rate': hit_rate,
            'total_requests': total,
            'memory_cache_size': len(self.memory_cache),
            'redis_available': redis_available
        }

class OptimizedOpenAIEvaluator:
    """Optimized evaluator specifically designed for OpenAI GPT-3.5"""
    
    def __init__(self):
        self.text_analyzer = AdvancedTextAnalyzer()
        self.cache_system = IntelligentCacheSystem()
        self.evaluation_stats = {'total_evaluations': 0, 'openai_calls': 0, 'fallback_uses': 0}
    
    def evaluate_response_optimized(self, request_data: Dict) -> Dict:
        """Main optimized evaluation method"""
        start_time = time.time()
        
        try:
            # Step 1: Input validation and preprocessing
            user_response = request_data.get('userAnswer', request_data.get('userResponse', ''))
            question_id = request_data.get('questionId', '')
            
            if not user_response.strip():
                raise ValueError("Empty user response provided")
            
            # Step 2: Get evaluation data
            evaluation_data = self._get_evaluation_data(request_data, question_id)
            
            # Step 3: Check intelligent cache
            cache_key = self.cache_system.generate_cache_key(user_response, question_id, evaluation_data)
            cached_result = self.cache_system.get_cached_evaluation(cache_key)
            
            if cached_result:
                cached_result['processing_time'] = time.time() - start_time
                cached_result['cache_hit'] = True
                cached_result['evaluation_method'] = EvaluationMethod.CACHED.value
                return cached_result
            
            # Step 4: Language detection and feature extraction
            language, lang_confidence = self.text_analyzer.detect_language_advanced(user_response)
            features = self.text_analyzer.extract_advanced_features(user_response, language)
            
            # Step 5: Advanced rule-based pre-evaluation
            rule_based_result = self._advanced_rule_based_evaluation(
                user_response, evaluation_data, features, language, lang_confidence
            )
            
            # Step 6: OpenAI evaluation with intelligent prompting
            try:
                openai_result = self._evaluate_with_openai_optimized(
                    request_data, evaluation_data, features, language, rule_based_result
                )
                self.evaluation_stats['openai_calls'] += 1
                
                # Combine rule-based insights with OpenAI results
                final_result = self._combine_evaluations(openai_result, rule_based_result, features)
                final_result['evaluation_method'] = EvaluationMethod.OPENAI_ENHANCED.value
                
            except Exception as e:
                logger.warning(f"OpenAI evaluation failed: {str(e)}, using advanced fallback")
                final_result = self._enhanced_fallback_evaluation(
                    user_response, evaluation_data, features, language, rule_based_result
                )
                final_result['evaluation_method'] = EvaluationMethod.RULE_BASED_ADVANCED.value
                self.evaluation_stats['fallback_uses'] += 1
            
            # Step 7: Post-processing and quality assurance
            final_result = self._post_process_evaluation(final_result, features, language)
            
            # Step 8: Performance tracking and caching
            processing_time = time.time() - start_time
            final_result['processing_time'] = processing_time
            final_result['cache_hit'] = False
            final_result['language'] = language
            final_result['language_confidence'] = lang_confidence
            
            self.evaluation_stats['total_evaluations'] += 1
            
            # Save to cache
            self.cache_system.save_evaluation_to_cache(cache_key, final_result)
            
            return final_result
            
        except Exception as e:
            logger.error(f"Evaluation failed completely: {str(e)}")
            logger.error(traceback.format_exc())
            return self._emergency_evaluation(request_data, str(e))
    
    def _get_evaluation_data(self, request_data: Dict, question_id: str) -> Dict:
        """Get evaluation data from DynamoDB or request"""
        if question_id and dynamodb_available and dynamodb:
            try:
                # Use the correct table name for unified session questions
                table = dynamodb.Table(os.environ.get('QUESTIONS_TABLE_NAME', 'UnifiedSessionQuestions'))

                # Try to get the question data using GSI if we have AtomId and Level
                atom_id = request_data.get('atomId', '')
                level = request_data.get('level', 3)

                if atom_id:
                    # Query using the GSI AtomId_Level-QuestionSequence-index
                    atom_level_key = f"{atom_id}#{level}"
                    response = table.query(
                        IndexName='AtomId_Level-QuestionSequence-index',
                        KeyConditionExpression=Key('AtomId_Level').eq(atom_level_key),
                        FilterExpression=Attr('QuestionId').eq(question_id),
                        Limit=1
                    )

                    if response.get('Items'):
                        item = response['Items'][0]
                        # Parse the QuestionData JSON to get evaluation data
                        question_data_str = item.get('QuestionData', '{}')
                        try:
                            question_data = json.loads(question_data_str)
                            metadata = question_data.get('Metadata', {})
                            python_response = metadata.get('pythonLambdaResponse', {})

                            # Extract evaluation data from the metadata
                            # Check if evaluation data is in the inner metadata
                            inner_metadata = python_response.get('metadata', {})

                            return {
                                'expected_approach': inner_metadata.get('expectedApproach', python_response.get('expectedApproach', '')),
                                'evaluation_points': inner_metadata.get('evaluationPoints', python_response.get('evaluationPoints', [])),
                                'context': question_data.get('AtomContent', ''),
                                'difficulty_level': inner_metadata.get('difficultyLevel', python_response.get('difficultyLevel', 'hard')),  # Level 3 is typically hard
                                'question_type': 'application',
                                'hints': question_data.get('Hints', []),
                                'scenario': question_data.get('Scenario', ''),
                                'evaluation_criteria': question_data.get('EvaluationCriteria', [])
                            }
                        except json.JSONDecodeError as e:
                            logger.warning(f"Failed to parse QuestionData JSON: {str(e)}")

                logger.info(f"Could not find question data for QuestionId: {question_id}")

            except Exception as e:
                logger.warning(f"Failed to retrieve evaluation data: {str(e)}")
        elif question_id and not dynamodb_available:
            logger.info(f"DynamoDB not available, using request data for question: {question_id}")

        # Fallback to request data
        return {
            'expected_approach': request_data.get('expectedApproach', ''),
            'evaluation_points': request_data.get('evaluationPoints', []),
            'context': request_data.get('noteContent', ''),
            'difficulty_level': request_data.get('difficultyLevel', 'hard'),  # Level 3 is typically hard
            'question_type': 'application',
            'hints': request_data.get('hints', [])
        }
    
    def _advanced_rule_based_evaluation(self, user_response: str, evaluation_data: Dict, 
                                      features: Dict, language: str, lang_confidence: float) -> Dict:
        """Advanced rule-based evaluation for pre-analysis"""
        
        # Base scoring components
        scores = {}
        
        # 1. Length and structure appropriateness
        word_count = features['word_count']
        difficulty = evaluation_data.get('difficulty_level', 'medium').lower()
        
        # Dynamic length expectations based on difficulty
        length_ranges = {
            'easy': (25, 120, 80),      # (min, max, optimal)
            'medium': (40, 200, 120),
            'hard': (60, 300, 180)
        }
        min_len, max_len, optimal_len = length_ranges.get(difficulty, (40, 200, 120))
        
        if word_count < min_len:
            length_score = (word_count / min_len) * 50
        elif word_count > max_len:
            length_score = 75 - ((word_count - max_len) / optimal_len) * 25
        else:
            # Closer to optimal = higher score
            distance_from_optimal = abs(word_count - optimal_len) / optimal_len
            length_score = 85 - (distance_from_optimal * 15)
        
        scores['length_appropriateness'] = max(20, min(100, length_score))
        
        # 2. Technical depth and vocabulary
        tech_score = min(100, features['technical_density'] * 3 + len(features['key_concepts']) * 2)
        scores['technical_depth'] = max(30, tech_score)
        
        # 3. Structure and coherence
        structure_score = (
            features['structure_quality'] * 0.3 +
            features['coherence_indicators'] * 0.2 +
            features['connecting_words'] * 8 +
            features['list_indicators'] * 5 +
            min(30, features['paragraph_count'] * 10)
        )
        scores['structure_coherence'] = max(40, min(100, structure_score))
        
        # 4. Analysis depth
        analysis_score = (
            features['analysis_depth'] * 0.4 +
            features['complex_sentences'] * 3 +
            (features['question_count'] * 5) +  # Questions show critical thinking
            min(25, features['vocabulary_richness'] * 50)
        )
        scores['analysis_depth'] = max(35, min(100, analysis_score))
        
        # 5. Language quality
        lang_score = 70  # Base score
        if lang_confidence > 0.8:
            lang_score += 15
        elif lang_confidence < 0.6:
            lang_score -= 10
        
        # Adjust for sentiment (very negative responses might indicate confusion)
        sentiment = features['sentiment_indicators']
        if sentiment['negative'] > sentiment['positive'] * 2:
            lang_score -= 5
        
        scores['language_quality'] = max(40, min(100, lang_score))
        
        # 6. Semantic similarity (if expected approach available)
        if evaluation_data.get('expected_approach'):
            similarity = self.text_analyzer.calculate_semantic_similarity_comprehensive(
                user_response, evaluation_data['expected_approach'], language
            )
            scores['semantic_alignment'] = similarity * 100
        else:
            scores['semantic_alignment'] = 65  # Neutral score when no reference
        
        # Calculate weighted overall score
        weights = {
            'semantic_alignment': 0.30,
            'technical_depth': 0.20,
            'analysis_depth': 0.20,
            'structure_coherence': 0.15,
            'length_appropriateness': 0.10,
            'language_quality': 0.05
        }
        
        overall_score = sum(scores[component] * weights[component] for component in weights)
        
        return {
            'overall_score': int(overall_score),
            'component_scores': scores,
            'is_passing': overall_score >= 50,
            'confidence': 0.75,
            'semantic_similarity': scores['semantic_alignment'] / 100,
            'strengths': self._identify_strengths(scores, features, language),
            'weaknesses': self._identify_weaknesses(scores, features, language),
            'suggestions': self._generate_suggestions(scores, features, language)
        }
    
    def _identify_strengths(self, scores: Dict, features: Dict, language: str) -> List[str]:
        """Identify response strengths based on scores"""
        strengths = []
        
        if language == 'vietnamese':
            if scores['semantic_alignment'] > 75:
                strengths.append("Nội dung phù hợp cao với yêu cầu đề bài")
            if scores['technical_depth'] > 70:
                strengths.append("Sử dụng thuật ngữ chuyên môn phong phú và chính xác")
            if scores['analysis_depth'] > 75:
                strengths.append("Thể hiện tư duy phân tích sâu sắc với nhiều góc độ")
            if scores['structure_coherence'] > 80:
                strengths.append("Cấu trúc bài viết rõ ràng, logic và mạch lạc")
            if features['connecting_words'] > 3:
                strengths.append("Sử dụng từ nối hiệu quả để liên kết ý tưởng")
            if features['vocabulary_richness'] > 0.7:
                strengths.append("Vốn từ vựng đa dạng và phong phú")
        else:
            if scores['semantic_alignment'] > 75:
                strengths.append("Content highly relevant to question requirements")
            if scores['technical_depth'] > 70:
                strengths.append("Rich use of technical terminology and concepts")
            if scores['analysis_depth'] > 75:
                strengths.append("Demonstrates deep analytical thinking from multiple perspectives")
            if scores['structure_coherence'] > 80:
                strengths.append("Clear, logical and well-structured presentation")
            if features['connecting_words'] > 3:
                strengths.append("Effective use of transitional phrases to connect ideas")
            if features['vocabulary_richness'] > 0.7:
                strengths.append("Diverse and sophisticated vocabulary usage")
        
        return strengths[:4]  # Return top 4 strengths
    
    def _identify_weaknesses(self, scores: Dict, features: Dict, language: str) -> List[str]:
        """Identify response weaknesses based on scores"""
        weaknesses = []
        
        if language == 'vietnamese':
            if scores['semantic_alignment'] < 50:
                weaknesses.append("Nội dung chưa tập trung vào yêu cầu chính của đề bài")
            if scores['technical_depth'] < 50:
                weaknesses.append("Thiếu thuật ngữ chuyên môn và độ sâu kỹ thuật")
            if scores['analysis_depth'] < 50:
                weaknesses.append("Phân tích còn hời hợt, thiếu chiều sâu")
            if scores['length_appropriateness'] < 60:
                if features['word_count'] < 30:
                    weaknesses.append("Câu trả lời quá ngắn, cần mở rộng thêm ý tưởng")
                else:
                    weaknesses.append("Câu trả lời quá dài, cần tập trung vào điểm chính")
            if scores['structure_coherence'] < 60:
                weaknesses.append("Cấu trúc bài viết chưa rõ ràng, thiếu logic")
        else:
            if scores['semantic_alignment'] < 50:
                weaknesses.append("Content not focused on main question requirements")
            if scores['technical_depth'] < 50:
                weaknesses.append("Lacks technical terminology and depth")
            if scores['analysis_depth'] < 50:
                weaknesses.append("Analysis remains superficial, needs more depth")
            if scores['length_appropriateness'] < 60:
                if features['word_count'] < 30:
                    weaknesses.append("Response too brief, needs expansion of ideas")
                else:
                    weaknesses.append("Response too lengthy, should focus on key points")
            if scores['structure_coherence'] < 60:
                weaknesses.append("Structure unclear, lacks logical flow")
        
        return weaknesses[:3]  # Return top 3 weaknesses
    
    def _generate_suggestions(self, scores: Dict, features: Dict, language: str) -> List[str]:
        """Generate improvement suggestions"""
        suggestions = []
        
        if language == 'vietnamese':
            if scores['semantic_alignment'] < 70:
                suggestions.append("Đọc lại đề bài cẩn thận và tập trung trả lời đúng yêu cầu")
            if scores['technical_depth'] < 60:
                suggestions.append("Bổ sung thêm thuật ngữ chuyên môn và ví dụ cụ thể")
            if scores['analysis_depth'] < 65:
                suggestions.append("Phân tích vấn đề từ nhiều góc độ và đi sâu vào chi tiết")
            if features['connecting_words'] < 2:
                suggestions.append("Sử dụng từ nối để tạo mối liên kết giữa các ý tưởng")
            if features['list_indicators'] == 0 and features['word_count'] > 80:
                suggestions.append("Sử dụng danh sách hoặc điểm để trình bày rõ ràng hơn")
        else:
            if scores['semantic_alignment'] < 70:
                suggestions.append("Carefully re-read the question and focus on addressing requirements")
            if scores['technical_depth'] < 60:
                suggestions.append("Include more technical terminology and specific examples")
            if scores['analysis_depth'] < 65:
                suggestions.append("Analyze the issue from multiple angles with deeper detail")
            if features['connecting_words'] < 2:
                suggestions.append("Use transitional phrases to better connect ideas")
            if features['list_indicators'] == 0 and features['word_count'] > 80:
                suggestions.append("Use bullet points or lists for clearer presentation")
        
        return suggestions[:4]  # Return top 4 suggestions
    
    def _evaluate_with_openai_optimized(self, request_data: Dict, evaluation_data: Dict,
                                      features: Dict, language: str, rule_based_result: Dict) -> Dict:
        """Optimized OpenAI evaluation with intelligent prompting"""

        # Check if OpenAI is available
        if not openai_available or not openai_client:
            logger.warning("OpenAI not available, using fallback evaluation")
            return None

        # Create context-rich prompt optimized for GPT-3.5
        prompt = self._create_optimized_prompt(request_data, evaluation_data, features, language, rule_based_result)
        
        max_retries = 2
        base_temperature = 0.25  # Lower temperature for consistency
        
        for attempt in range(max_retries):
            try:
                # Adjust parameters based on attempt
                temperature = base_temperature + (attempt * 0.1)
                max_tokens = 1800 if language == 'vietnamese' else 2000
                
                response = openai_client.chat.completions.create(
                    model="gpt-3.5-turbo-1106",  # Use latest 3.5 model
                    messages=[
                        {
                            "role": "system", 
                            "content": self._get_system_prompt(language)
                        },
                        {
                            "role": "user", 
                            "content": prompt
                        }
                    ],
                    temperature=temperature,
                    max_tokens=max_tokens,
                    top_p=0.9,
                    frequency_penalty=0.1,
                    presence_penalty=0.1,
                    response_format={"type": "json_object"}
                )
                
                result_text = response.choices[0].message.content.strip()
                
                # Parse and validate JSON
                result = json.loads(result_text)
                
                # Validation and enhancement
                validated_result = self._validate_and_enhance_openai_result(result, rule_based_result, features)
                
                if validated_result:
                    validated_result['openai_attempt'] = attempt + 1
                    return validated_result
                else:
                    logger.warning(f"OpenAI result validation failed on attempt {attempt + 1}")
                    
            except json.JSONDecodeError as e:
                logger.warning(f"JSON parsing failed on attempt {attempt + 1}: {str(e)}")
                if attempt == max_retries - 1:
                    raise
            except Exception as e:
                logger.warning(f"OpenAI call failed on attempt {attempt + 1}: {str(e)}")
                if attempt == max_retries - 1:
                    raise
        
        raise Exception("All OpenAI evaluation attempts failed")
    
    def _create_optimized_prompt(self, request_data: Dict, evaluation_data: Dict, 
                               features: Dict, language: str, rule_based_result: Dict) -> str:
        """Create highly optimized prompt for GPT-3.5"""
        
        user_response = request_data.get('userAnswer', request_data.get('userResponse', ''))
        question = request_data.get('question', '')
        
        # Include pre-analysis context
        analysis_context = f"""
PRE-ANALYSIS INSIGHTS:
- Response length: {features['word_count']} words ({features['sentence_count']} sentences)
- Technical density: {features['technical_density']:.1f}%
- Structure quality: {features['structure_quality']}/100
- Key concepts: {', '.join(features['key_concepts'][:8])}
- Rule-based score: {rule_based_result['overall_score']}/100
- Semantic similarity: {rule_based_result['semantic_similarity']:.2f}
- Language: {language}

IDENTIFIED STRENGTHS: {'; '.join(rule_based_result['strengths'])}
IDENTIFIED WEAKNESSES: {'; '.join(rule_based_result['weaknesses'])}
"""
        
        base_context = f"""
EVALUATION CRITERIA:
- Expected approach: {evaluation_data.get('expected_approach', 'Not specified')}
- Evaluation points: {json.dumps(evaluation_data.get('evaluation_points', []), ensure_ascii=False)}
- Difficulty level: {evaluation_data.get('difficulty_level', 'medium')}
- Question context: {evaluation_data.get('context', 'Not provided')}
"""
        
        if language == 'vietnamese':
            return f"""
Bạn là chuyên gia đánh giá giáo dục hàng đầu với 25+ năm kinh nghiệm. Hãy đánh giá câu trả lời sau một cách toàn diện, chính xác và xây dựng.

{analysis_context}

{base_context}

QUESTION: {question}

USER RESPONSE: {user_response}

Hãy đánh giá toàn diện và trả về JSON với format chính xác sau:

{{
    "score": [số nguyên 0-100],
    "is_correct": [true/false],
    "confidence": [0.0-1.0],
    "conceptual_understanding": [0-100],
    "applied_thinking": [0-100],
    "depth_and_quality": [0-100],
    "communication": [0-100],
    "creativity": [0-100],
    "critical_thinking": [0-100],
    "practical_feasibility": [0-100],
    "coherence": [0-100],
    "completeness": [0-100],
    "relevance": [0-100],
    "feedback": "Nhận xét tổng quan tích cực và khuyến khích (tối thiểu 40 ký tự)",
    "detailed_feedback": "Phân tích chi tiết, xây dựng với gợi ý cụ thể (tối thiểu 200 ký tự)",
    "correctAspects": ["Điểm mạnh cụ thể 1", "Điểm mạnh cụ thể 2", "Điểm mạnh cụ thể 3"],
    "incorrectAspects": ["Lỗi hoặc thiếu sót 1", "Lỗi hoặc thiếu sót 2"],
    "missingAspects": ["Khía cạnh thiếu 1", "Khía cạnh thiếu 2", "Khía cạnh thiếu 3"],
    "improvements": ["Cải thiện cụ thể 1", "Cải thiện cụ thể 2", "Cải thiện cụ thể 3"],
    "semantic_similarity": [0.0-1.0],
    "language_quality": [0.0-1.0]
}}

YÊU CẦU QUAN TRỌNG:
- Xem xét insights từ phân tích trước nhưng đưa ra đánh giá độc lập
- Phản hồi chi tiết, xây dựng, khuyến khích học viên
- Tất cả nội dung bằng tiếng Việt
- JSON hợp lệ không có dấu phẩy thừa
- Mỗi mục trong danh sách phải có ít nhất 25 ký tự
"""
        else:
            return f"""
You are a leading educational assessment expert with 25+ years of experience. Provide a comprehensive, accurate, and constructive evaluation of the following response.

{analysis_context}

{base_context}

QUESTION: {question}

USER RESPONSE: {user_response}

Please provide a comprehensive evaluation and return JSON in exactly this format:

{{
    "score": [integer 0-100],
    "is_correct": [true/false],
    "confidence": [0.0-1.0],
    "conceptual_understanding": [0-100],
    "applied_thinking": [0-100],
    "depth_and_quality": [0-100],
    "communication": [0-100],
    "creativity": [0-100],
    "critical_thinking": [0-100],
    "practical_feasibility": [0-100],
    "coherence": [0-100],
    "completeness": [0-100],
    "relevance": [0-100],
    "feedback": "Positive and encouraging overall assessment (minimum 40 characters)",
    "detailed_feedback": "Detailed constructive analysis with specific suggestions (minimum 200 characters)",
    "correctAspects": ["Specific strength 1", "Specific strength 2", "Specific strength 3"],
    "incorrectAspects": ["Error or issue 1", "Error or issue 2"],
    "missingAspects": ["Missing aspect 1", "Missing aspect 2", "Missing aspect 3"],
    "improvements": ["Specific improvement 1", "Specific improvement 2", "Specific improvement 3"],
    "semantic_similarity": [0.0-1.0],
    "language_quality": [0.0-1.0]
}}

CRITICAL REQUIREMENTS:
- Consider pre-analysis insights but provide independent evaluation
- Detailed, constructive, encouraging feedback
- All content in English
- Valid JSON with no trailing commas
- Each list item must be at least 25 characters
"""
    
    def _get_system_prompt(self, language: str) -> str:
        """Get optimized system prompt for GPT-3.5"""
        if language == 'vietnamese':
            return """Bạn là chuyên gia đánh giá giáo dục hàng đầu với khả năng phân tích sâu sắc và đưa ra phản hồi xây dựng chất lượng cao. Nhiệm vụ của bạn là đánh giá câu trả lời học viên một cách công bằng, chi tiết và khuyến khích. Luôn tập trung vào việc giúp học viên cải thiện và phát triển. Trả về JSON hợp lệ với tất cả thông tin được yêu cầu."""
        else:
            return """You are a leading educational assessment expert with advanced analytical capabilities and a talent for providing high-quality constructive feedback. Your role is to evaluate student responses fairly, thoroughly, and encouragingly. Always focus on helping students improve and grow. Return valid JSON with all required information."""
    
    def _validate_and_enhance_openai_result(self, result: Dict, rule_based_result: Dict, features: Dict) -> Optional[Dict]:
        """Validate and enhance OpenAI result"""
        try:
            # Required fields validation
            required_fields = [
                'score', 'is_correct', 'confidence', 'feedback', 'detailed_feedback',
                'correctAspects', 'incorrectAspects', 'missingAspects', 'improvements'
            ]
            
            for field in required_fields:
                if field not in result:
                    logger.warning(f"Missing required field: {field}")
                    return None
            
            # Data type and range validation
            result['score'] = max(0, min(100, int(result.get('score', 50))))
            result['confidence'] = max(0.0, min(1.0, float(result.get('confidence', 0.5))))
            result['is_correct'] = bool(result.get('is_correct', result['score'] >= 50))
            
            # Detailed metrics validation
            metric_fields = [
                'conceptual_understanding', 'applied_thinking', 'depth_and_quality', 'communication',
                'creativity', 'critical_thinking', 'practical_feasibility', 'coherence',
                'completeness', 'relevance'
            ]
            
            for field in metric_fields:
                if field in result:
                    result[field] = max(0, min(100, int(result.get(field, 50))))
                else:
                    # Estimate based on overall score if missing
                    result[field] = max(40, result['score'] + random.randint(-10, 10))
            
            # List fields validation
            list_fields = ['correctAspects', 'incorrectAspects', 'missingAspects', 'improvements']
            for field in list_fields:
                if not isinstance(result.get(field), list):
                    result[field] = []
                
                # Ensure minimum content length
                result[field] = [item for item in result[field] if len(str(item).strip()) >= 20]
                
                # Ensure minimum number of items
                min_items = {'correctAspects': 2, 'incorrectAspects': 1, 'missingAspects': 2, 'improvements': 2}
                while len(result[field]) < min_items.get(field, 1):
                    # Convert camelCase to readable format
                    readable_field = field.replace('Aspects', ' aspects').replace('improvements', 'improvements')
                    if field == 'correctAspects':
                        readable_field = 'correct aspects'
                    elif field == 'incorrectAspects':
                        readable_field = 'incorrect aspects'
                    elif field == 'missingAspects':
                        readable_field = 'missing aspects'
                    result[field].append(f"Additional analysis needed for {readable_field}")
            
            # Text fields validation
            if len(result.get('feedback', '')) < 30:
                result['feedback'] = "Comprehensive evaluation completed with detailed analysis and recommendations."
            
            if len(result.get('detailed_feedback', '')) < 150:
                result['detailed_feedback'] = "The response demonstrates understanding of the topic with room for improvement in depth and analysis. Consider expanding key points with specific examples and connecting ideas more clearly to strengthen the overall argument."
            
            # Semantic similarity enhancement
            if 'semantic_similarity' not in result or not (0 <= result['semantic_similarity'] <= 1):
                result['semantic_similarity'] = rule_based_result.get('semantic_similarity', 0.5)
            
            # Language quality enhancement
            if 'language_quality' not in result or not (0 <= result['language_quality'] <= 1):
                result['language_quality'] = min(1.0, features.get('vocabulary_richness', 0.5) + 0.3)
            
            return result
            
        except Exception as e:
            logger.error(f"Result validation failed: {str(e)}")
            return None
    
    def _combine_evaluations(self, openai_result: Dict, rule_based_result: Dict, features: Dict) -> Dict:
        """Intelligently combine OpenAI and rule-based evaluations"""
        
        # Weight the results based on confidence and consistency
        openai_confidence = openai_result.get('confidence', 0.5)
        rule_confidence = rule_based_result.get('confidence', 0.75)
        
        # Check score consistency
        score_diff = abs(openai_result['score'] - rule_based_result['overall_score'])
        consistency_factor = max(0.5, 1 - (score_diff / 50))  # Higher consistency = more weight to OpenAI
        
        # Adaptive weighting
        openai_weight = 0.8 * consistency_factor * openai_confidence
        rule_weight = 0.2 + (1 - openai_weight)
        
        # Combine scores
        final_score = int(
            openai_result['score'] * openai_weight + 
            rule_based_result['overall_score'] * rule_weight
        )
        
        # Enhance aspects with rule-based insights
        combined_result = openai_result.copy()
        combined_result['score'] = final_score
        combined_result['is_correct'] = final_score >= 50
        
        # Merge strengths and suggestions
        if rule_based_result.get('strengths'):
            existing_correct = set(combined_result['correctAspects'])
            for strength in rule_based_result['strengths'][:2]:
                if not any(self._are_similar_aspects(strength, existing) for existing in existing_correct):
                    combined_result['correctAspects'].append(strength)
        
        if rule_based_result.get('suggestions'):
            existing_improvements = set(combined_result['improvements'])
            for suggestion in rule_based_result['suggestions'][:2]:
                if not any(self._are_similar_aspects(suggestion, existing) for existing in existing_improvements):
                    combined_result['improvements'].append(suggestion)
        
        # Add combination metadata
        combined_result['combination_info'] = {
            'openai_weight': openai_weight,
            'rule_weight': rule_weight,
            'consistency_factor': consistency_factor,
            'score_difference': score_diff
        }
        
        return combined_result
    
    def _are_similar_aspects(self, aspect1: str, aspect2: str) -> bool:
        """Check if two aspects are similar to avoid duplication"""
        if not aspect1 or not aspect2:
            return False
        
        # Simple similarity check
        words1 = set(re.findall(r'\b\w{3,}\b', aspect1.lower()))
        words2 = set(re.findall(r'\b\w{3,}\b', aspect2.lower()))
        
        if not words1 or not words2:
            return False
        
        overlap = len(words1.intersection(words2))
        total = len(words1.union(words2))
        
        return overlap / total > 0.6 if total > 0 else False
    
    def _enhanced_fallback_evaluation(self, user_response: str, evaluation_data: Dict, 
                                    features: Dict, language: str, rule_based_result: Dict) -> Dict:
        """Enhanced fallback when OpenAI fails"""
        
        # Use rule-based result as foundation
        base_score = rule_based_result['overall_score']
        
        # Generate comprehensive feedback
        if language == 'vietnamese':
            feedback = "Đánh giá tự động nâng cao: Câu trả lời đã được phân tích toàn diện sử dụng các phương pháp phân tích ngôn ngữ tiên tiến."
            
            detailed_parts = [
                f"Phân tích độ dài và cấu trúc: {rule_based_result['component_scores']['length_appropriateness']:.0f}/100.",
                f"Đánh giá độ sâu kỹ thuật: {rule_based_result['component_scores']['technical_depth']:.0f}/100.",
                f"Phân tích tính mạch lạc: {rule_based_result['component_scores']['structure_coherence']:.0f}/100."
            ]
            
            if rule_based_result['semantic_similarity'] > 0.7:
                detailed_parts.append("Nội dung có độ liên quan cao với yêu cầu đề bài.")
            elif rule_based_result['semantic_similarity'] > 0.4:
                detailed_parts.append("Nội dung có liên quan nhưng cần tập trung hơn vào yêu cầu chính.")
            else:
                detailed_parts.append("Nội dung cần được điều chỉnh để phù hợp hơn với yêu cầu.")
            
            detailed_feedback = " ".join(detailed_parts)
            
        else:
            feedback = "Advanced automated evaluation: Response analyzed comprehensively using advanced linguistic analysis methods."
            
            detailed_parts = [
                f"Length and structure analysis: {rule_based_result['component_scores']['length_appropriateness']:.0f}/100.",
                f"Technical depth assessment: {rule_based_result['component_scores']['technical_depth']:.0f}/100.",
                f"Coherence analysis: {rule_based_result['component_scores']['structure_coherence']:.0f}/100."
            ]
            
            if rule_based_result['semantic_similarity'] > 0.7:
                detailed_parts.append("Content highly relevant to question requirements.")
            elif rule_based_result['semantic_similarity'] > 0.4:
                detailed_parts.append("Content relevant but needs better focus on main requirements.")
            else:
                detailed_parts.append("Content should be adjusted to better match requirements.")
            
            detailed_feedback = " ".join(detailed_parts)
        
        # Create metrics from component scores
        component_scores = rule_based_result['component_scores']
        
        return {
            'score': base_score,
            'is_correct': base_score >= 50,
            'confidence': 0.8,  # High confidence in advanced rule-based method
            'feedback': feedback,
            'detailed_feedback': detailed_feedback,
            'conceptual_understanding': int(component_scores['semantic_alignment']),
            'applied_thinking': int(component_scores['technical_depth']),
            'depth_and_quality': int(component_scores['analysis_depth']),
            'communication': int(component_scores['structure_coherence']),
            'creativity': max(50, int(features.get('vocabulary_richness', 0.5) * 100)),
            'critical_thinking': int(component_scores['analysis_depth']),
            'practical_feasibility': int((component_scores['semantic_alignment'] + component_scores['technical_depth']) / 2),
            'coherence': int(component_scores['structure_coherence']),
            'completeness': int(component_scores['length_appropriateness']),
            'relevance': int(component_scores['semantic_alignment']),
            'correctAspects': self._ensure_minimum_items(rule_based_result.get('strengths', []), 2, language, 'strengths'),
            'incorrectAspects': self._ensure_minimum_items(rule_based_result.get('weaknesses', []), 1, language, 'weaknesses'),
            'missingAspects': self._generate_missing_aspects(features, language),
            'improvements': self._ensure_minimum_items(rule_based_result.get('suggestions', []), 2, language, 'improvements'),
            'next_action': 'continue' if base_score >= 50 else 'retry',
            'semantic_similarity': rule_based_result['semantic_similarity'],
            'language_quality': min(1.0, features.get('vocabulary_richness', 0.5) + 0.3),
            'fallback_reason': 'openai_unavailable'
        }
    
    def _generate_missing_aspects(self, features: Dict, language: str) -> List[str]:
        """Generate missing aspects based on feature analysis"""
        missing = []
        
        if language == 'vietnamese':
            if features['technical_density'] < 2:
                missing.append("Thiếu thuật ngữ chuyên môn để tăng độ chính xác")
            if features['connecting_words'] < 2:
                missing.append("Cần thêm từ nối để liên kết ý tưởng tốt hơn")
            if features['analysis_depth'] < 30:
                missing.append("Thiếu phân tích sâu từ nhiều góc độ khác nhau")
            if features['list_indicators'] == 0 and features['word_count'] > 100:
                missing.append("Nên sử dụng danh sách để trình bày rõ ràng hơn")
        else:
            if features['technical_density'] < 2:
                missing.append("Lacks technical terminology for enhanced accuracy")
            if features['connecting_words'] < 2:
                missing.append("Needs more transitional phrases to connect ideas")
            if features['analysis_depth'] < 30:
                missing.append("Missing deep analysis from multiple perspectives")
            if features['list_indicators'] == 0 and features['word_count'] > 100:
                missing.append("Should use lists for clearer presentation")
        
        # Ensure minimum items
        while len(missing) < 2:
            if language == 'vietnamese':
                missing.append("Cần bổ sung thêm chi tiết và ví dụ cụ thể")
            else:
                missing.append("Needs additional details and specific examples")
        
        return missing[:3]

    def _ensure_minimum_items(self, items: List[str], min_count: int, language: str, item_type: str) -> List[str]:
        """Ensure list has minimum required items for validation"""
        # Filter out items that are too short
        valid_items = [item for item in items if len(str(item).strip()) >= 25]

        # Add default items if needed
        while len(valid_items) < min_count:
            if item_type == 'strengths':
                if language == 'vietnamese':
                    default_items = [
                        "Thể hiện nỗ lực tích cực trong việc trả lời câu hỏi",
                        "Sử dụng từ vựng đa dạng và phong phú trong câu trả lời"
                    ]
                else:
                    default_items = [
                        "Demonstrates positive effort in addressing the question",
                        "Uses diverse and sophisticated vocabulary in the response"
                    ]
            elif item_type == 'improvements':
                if language == 'vietnamese':
                    default_items = [
                        "Đọc lại đề bài cẩn thận và tập trung trả lời đúng yêu cầu",
                        "Bổ sung thêm thuật ngữ chuyên môn và ví dụ cụ thể để tăng độ chính xác"
                    ]
                else:
                    default_items = [
                        "Carefully re-read the question and focus on addressing requirements",
                        "Include more technical terminology and specific examples for enhanced accuracy"
                    ]
            else:  # weaknesses
                if language == 'vietnamese':
                    default_items = [
                        "Phân tích còn hời hợt, cần thêm chiều sâu và chi tiết"
                    ]
                else:
                    default_items = [
                        "Analysis remains superficial, needs more depth and detail"
                    ]

            # Add items that aren't already present
            for default_item in default_items:
                if default_item not in valid_items and len(valid_items) < min_count:
                    valid_items.append(default_item)

        return valid_items[:5]  # Limit to 5 items max

    def _post_process_evaluation(self, result: Dict, features: Dict, language: str) -> Dict:
        """Final post-processing and quality assurance"""
        
        # Ensure score consistency
        result['is_correct'] = result['score'] >= 50
        result['next_action'] = 'continue' if result['is_correct'] else 'retry'
        
        # Validate confidence range
        result['confidence'] = max(0.3, min(1.0, result.get('confidence', 0.5)))
        
        # Language quality adjustments
        if language == 'mixed':
            result['score'] = int(result['score'] * 0.95)
            result['language_quality'] = result.get('language_quality', 0.8) * 0.9
        
        # Ensure list fields have proper content and meet validation requirements
        # correctAspects and improvements must have at least 2 items
        result['correctAspects'] = self._ensure_minimum_items(result.get('correctAspects', []), 2, language, 'strengths')
        result['improvements'] = self._ensure_minimum_items(result.get('improvements', []), 2, language, 'improvements')
        result['incorrectAspects'] = self._ensure_minimum_items(result.get('incorrectAspects', []), 1, language, 'weaknesses')
        result['missingAspects'] = self._ensure_minimum_items(result.get('missingAspects', []), 1, language, 'improvements')
        
        # Ensure feedback quality
        if len(result.get('feedback', '')) < 30:
            result['feedback'] = "Evaluation completed with comprehensive analysis and constructive feedback."
        
        if len(result.get('detailed_feedback', '')) < 100:
            if language == 'vietnamese':
                result['detailed_feedback'] = "Câu trả lời đã được đánh giá toàn diện. Có những điểm tích cực cần được ghi nhận và một số khía cạnh có thể cải thiện để nâng cao chất lượng phản hồi."
            else:
                result['detailed_feedback'] = "The response has been comprehensively evaluated. There are positive aspects to acknowledge and several areas that could be improved to enhance response quality."
        
        return result
    
    def _emergency_evaluation(self, request_data: Dict, error_message: str) -> Dict:
        """Emergency evaluation when everything fails"""
        user_response = request_data.get('userAnswer', request_data.get('userResponse', ''))
        
        # Basic emergency scoring
        word_count = len(user_response.split()) if user_response else 0
        base_score = 30  # Minimum effort score
        
        if word_count > 15:
            base_score += 15
        if word_count > 40:
            base_score += 10
        if word_count > 80:
            base_score += 5
        
        # Language detection for emergency response
        is_vietnamese = any(char in user_response for char in 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ')
        
        if is_vietnamese:
            feedback = "Đánh giá khẩn cấp: Hệ thống gặp sự cố kỹ thuật nhưng vẫn cung cấp phản hồi cơ bản."
            detailed_feedback = f"Đã phát hiện lỗi hệ thống: {error_message}. Câu trả lời được đánh giá với phương pháp cơ bản. Vui lòng thử lại sau để có đánh giá chi tiết hơn."
            correctAspects = [
                "Đã cung cấp phản hồi trong phạm vi yêu cầu của câu hỏi",
                "Thể hiện nỗ lực tích cực trong việc trả lời câu hỏi"
            ]
            incorrectAspects = ["Không thể thực hiện phân tích chi tiết do lỗi hệ thống"]
            missingAspects = ["Phân tích kỹ thuật chi tiết", "Đánh giá toàn diện"]
            improvements = [
                "Hệ thống sẽ cung cấp phản hồi tốt hơn khi khắc phục xong sự cố kỹ thuật",
                "Vui lòng thử lại sau để nhận được đánh giá chi tiết và chính xác hơn"
            ]
        else:
            feedback = "Emergency evaluation: System encountered technical issues but provides basic assessment."
            detailed_feedback = f"System error detected: {error_message}. Response evaluated using basic methods. Please try again later for detailed evaluation."
            correctAspects = [
                "Response provided within reasonable scope of the question",
                "Demonstrates positive effort in addressing the question"
            ]
            incorrectAspects = ["Unable to perform detailed analysis due to system error"]
            missingAspects = ["Detailed technical analysis", "Comprehensive evaluation"]
            improvements = [
                "System will provide better feedback when technical issues are resolved",
                "Please try again later for more detailed and accurate evaluation"
            ]
        
        return {
            'score': base_score,
            'is_correct': base_score >= 50,
            'confidence': 0.3,
            'evaluation_method': EvaluationMethod.EMERGENCY_FALLBACK.value,
            'feedback': feedback,
            'detailed_feedback': detailed_feedback,
            'conceptual_understanding': base_score,
            'applied_thinking': base_score,
            'depth_and_quality': base_score,
            'communication': base_score,
            'creativity': base_score,
            'critical_thinking': base_score,
            'practical_feasibility': base_score,
            'coherence': base_score,
            'completeness': base_score,
            'relevance': base_score,
            'correctAspects': correctAspects,
            'incorrectAspects': incorrectAspects,
            'missingAspects': missingAspects,
            'improvements': improvements,
            'next_action': 'continue' if base_score >= 50 else 'retry',
            'semantic_similarity': 0.5,
            'language_quality': 0.7,
            'processing_time': 0.1,
            'cache_hit': False,
            'error_info': error_message
        }
    
    def get_evaluation_stats(self) -> Dict:
        """Get evaluation system statistics"""
        cache_stats = self.cache_system.get_cache_stats()
        
        return {
            'evaluation_stats': self.evaluation_stats,
            'cache_stats': cache_stats,
            'system_health': {
                'openai_available': bool(os.environ.get("OPENAI_API_KEY")),
                'redis_available': redis_available,
                'dynamodb_available': dynamodb_available
            }
        }

# Global evaluator instance
evaluator = OptimizedOpenAIEvaluator()

def _make_json_serializable(obj):
    """Convert objects to JSON serializable format"""
    if isinstance(obj, dict):
        return {k: _make_json_serializable(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [_make_json_serializable(item) for item in obj]
    elif isinstance(obj, Enum):
        return obj.value
    elif hasattr(obj, '__dict__'):
        return _make_json_serializable(obj.__dict__)
    elif isinstance(obj, (str, int, float, bool, type(None))):
        return obj
    else:
        return str(obj)

def lambda_handler(event, context):
    """Optimized Lambda handler for OpenAI GPT-3.5 evaluation"""
    try:
        # Parse request
        if isinstance(event.get('body'), str):
            request_data = json.loads(event['body'])
        else:
            request_data = event.get('body', event)
        
        # Handle batch requests
        responses = request_data.get('responses', [request_data])
        if isinstance(responses, dict):
            responses = [responses]
        
        # Process responses with controlled concurrency
        def evaluate_single_response(data):
            return evaluator.evaluate_response_optimized(data)
        
        # Use ThreadPoolExecutor for parallel processing
        max_workers = min(3, len(responses))  # Limit concurrent OpenAI calls
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            results = list(executor.map(evaluate_single_response, responses))
        
        # Process any failed evaluations
        processed_results = []
        for i, result in enumerate(results):
            if isinstance(result, Exception):
                logger.error(f"Evaluation {i} failed: {str(result)}")
                processed_results.append(
                    evaluator._emergency_evaluation(responses[i], str(result))
                )
            else:
                processed_results.append(result)
        
        # Return single result or array based on input
        final_results = processed_results[0] if len(processed_results) == 1 else processed_results

        # Ensure JSON serializable
        try:
            json.dumps(final_results, ensure_ascii=False)
        except TypeError as e:
            logger.error(f"JSON serialization error: {str(e)}")
            logger.error(f"Problematic data: {final_results}")
            # Convert any remaining non-serializable objects
            final_results = _make_json_serializable(final_results)

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization',
                'X-Evaluation-Engine': 'Optimized-OpenAI-GPT35-v2.0',
                'X-Cache-Available': str(redis_available)
            },
            'body': json.dumps(final_results, ensure_ascii=False)
        }

    except Exception as e:
        logger.error(f"Lambda handler critical error: {str(e)}")
        logger.error(traceback.format_exc())
        
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'error': 'CriticalSystemError',
                'message': f'Evaluation system completely failed: {str(e)}',
                'fallback_info': 'Emergency evaluation may be available in some cases'
            }, ensure_ascii=False)
        }

# Additional utility functions for monitoring and optimization
def get_system_health():
    """Get comprehensive system health check"""
    return evaluator.get_evaluation_stats()

def clear_cache():
    """Clear evaluation cache (for testing/maintenance)"""
    try:
        if redis_available:
            keys = redis_client.keys("eval:*")
            if keys:
                redis_client.delete(*keys)
                return f"Cleared {len(keys)} Redis cache entries"
        
        evaluator.cache_system.memory_cache.clear()
        return "Cache cleared successfully"
    except Exception as e:
        return f"Cache clear failed: {str(e)}"

def optimize_cache_settings(new_ttl_hours: int = 24):
    """Optimize cache settings based on usage patterns"""
    # This would implement dynamic cache optimization
    # Based on hit rates, response patterns, etc.
    pass