"""
Advanced Distractor Generation Engine

This module implements Phase 3 of the enhancement plan:
- WordNet integration for semantic distractors
- BERT-based semantic similarity (optional)
- Domain-specific distractor strategies
- Educational distractor quality scoring
"""

import random
import re
import logging
from typing import Dict, List, Optional, Set, Tuple
from .models import ContentAnalysis, DistractorGenerationConfig

logger = logging.getLogger(__name__)

# Try to import multilingual BERT for semantic similarity
try:
    from sentence_transformers import SentenceTransformer
    from sklearn.metrics.pairwise import cosine_similarity
    import numpy as np
    MBERT_AVAILABLE = True
    logger.info("mBERT (multilingual BERT) available for semantic distractors")
except ImportError:
    MBERT_AVAILABLE = False
    logger.warning("mBERT not available. Using fallback distractor generation.")

# Try to import language detection
try:
    from langdetect import detect
    LANGDETECT_AVAILABLE = True
except ImportError:
    LANGDETECT_AVAILABLE = False
    logger.warning("Language detection not available. Assuming English.")

# Try to import NLTK WordNet (fallback for English)
try:
    import nltk
    from nltk.corpus import wordnet
    WORDNET_AVAILABLE = True

    # Download required NLTK data if not present
    try:
        wordnet.synsets('test')
    except LookupError:
        nltk.download('wordnet', quiet=True)
        nltk.download('omw-1.4', quiet=True)

except ImportError:
    WORDNET_AVAILABLE = False
    logger.warning("NLTK WordNet not available. Using fallback distractor generation.")


class DistractorGenerator:
    """
    Advanced distractor generation engine for creating challenging and educational distractors.
    
    This generator creates distractors using:
    1. WordNet semantic relationships (synonyms, hypernyms, hyponyms)
    2. Content-based contextual distractors
    3. Domain-specific distractor patterns
    4. Educational quality scoring to ensure learning value
    """
    
    def __init__(self, config: Optional[DistractorGenerationConfig] = None):
        self.config = config or DistractorGenerationConfig()

        # Initialize multilingual BERT model for semantic similarity
        self.mbert_model = None
        if MBERT_AVAILABLE:
            try:
                # Use multilingual sentence transformer
                self.mbert_model = SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')
                logger.info("Initialized multilingual BERT model for semantic distractors")
            except Exception as e:
                logger.warning(f"Failed to initialize mBERT model: {str(e)}")
                self.mbert_model = None

        # Domain-specific distractor patterns
        self.domain_distractors = {
            'technology': {
                'software': ['hardware', 'firmware', 'middleware', 'shareware'],
                'algorithm': ['heuristic', 'protocol', 'framework', 'methodology'],
                'data': ['metadata', 'information', 'knowledge', 'intelligence'],
                'system': ['platform', 'framework', 'architecture', 'infrastructure']
            },
            'medicine': {
                'treatment': ['diagnosis', 'prevention', 'therapy', 'intervention'],
                'disease': ['syndrome', 'condition', 'disorder', 'pathology'],
                'patient': ['client', 'subject', 'individual', 'case'],
                'medical': ['clinical', 'therapeutic', 'diagnostic', 'surgical']
            },
            'biology': {
                'cell': ['tissue', 'organ', 'organism', 'molecule'],
                'protein': ['enzyme', 'hormone', 'antibody', 'antigen'],
                'genetic': ['hereditary', 'chromosomal', 'molecular', 'cellular'],
                'evolution': ['adaptation', 'mutation', 'selection', 'variation']
            },
            'physics': {
                'energy': ['power', 'force', 'momentum', 'velocity'],
                'particle': ['wave', 'field', 'quantum', 'photon'],
                'electromagnetic': ['gravitational', 'nuclear', 'mechanical', 'thermal'],
                'quantum': ['classical', 'relativistic', 'atomic', 'molecular']
            },
            'chemistry': {
                'molecule': ['compound', 'element', 'ion', 'radical'],
                'reaction': ['process', 'mechanism', 'pathway', 'synthesis'],
                'chemical': ['physical', 'biological', 'organic', 'inorganic'],
                'bond': ['interaction', 'attraction', 'connection', 'linkage']
            },
            'business': {
                'strategy': ['tactic', 'approach', 'method', 'plan'],
                'market': ['industry', 'sector', 'segment', 'niche'],
                'customer': ['client', 'consumer', 'user', 'buyer'],
                'management': ['leadership', 'administration', 'governance', 'oversight']
            }
        }
        
        # Common distractor patterns
        self.distractor_patterns = {
            'opposite': ['non-', 'anti-', 'counter-', 'reverse-'],
            'similar': ['pseudo-', 'quasi-', 'semi-', 'near-'],
            'related': ['related', 'associated', 'connected', 'linked'],
            'alternative': ['alternative', 'substitute', 'replacement', 'variant']
        }
    
    def generate_distractors(self, correct_answer: str, content: str, 
                           analysis: ContentAnalysis, count: int = 3) -> List[str]:
        """
        Generate high-quality educational distractors for the correct answer.
        
        Args:
            correct_answer: The correct answer to generate distractors for
            content: Original content text
            analysis: Content analysis results
            count: Number of distractors to generate
            
        Returns:
            List of distractor strings
        """
        distractors = set()

        # Detect language for multilingual processing
        detected_language = 'en'  # Default to English
        if LANGDETECT_AVAILABLE:
            try:
                detected_language = detect(content)
            except:
                detected_language = 'en'

        # Strategy 1: mBERT-based semantic distractors (multilingual)
        if MBERT_AVAILABLE and self.mbert_model and self.config.use_semantic_similarity:
            mbert_distractors = self._generate_mbert_distractors(
                correct_answer, content, analysis, detected_language, count
            )
            distractors.update(mbert_distractors)

        # Strategy 2: WordNet-based semantic distractors (English fallback)
        elif WORDNET_AVAILABLE and self.config.use_wordnet and detected_language == 'en':
            wordnet_distractors = self._generate_wordnet_distractors(correct_answer, count)
            distractors.update(wordnet_distractors)
        
        # Strategy 3: Domain-specific distractors
        if self.config.domain_specific_patterns:
            domain_distractors = self._generate_domain_distractors(
                correct_answer, analysis.domain, count
            )
            distractors.update(domain_distractors)

        # Strategy 4: Content-based contextual distractors
        if self.config.use_contextual_concepts:
            contextual_distractors = self._generate_contextual_distractors(
                correct_answer, analysis, count
            )
            distractors.update(contextual_distractors)

        # Strategy 5: Pattern-based distractors
        pattern_distractors = self._generate_pattern_distractors(correct_answer, count)
        distractors.update(pattern_distractors)
        
        # Remove the correct answer if it somehow got included
        distractors.discard(correct_answer.lower())
        distractors.discard(correct_answer)
        
        # Convert to list and filter
        distractor_list = list(distractors)
        
        # Score and rank distractors
        scored_distractors = self._score_distractors(
            distractor_list, correct_answer, analysis
        )
        
        # Select best distractors
        best_distractors = [d for d, _ in scored_distractors[:count * 2]]
        
        # Ensure we have enough distractors
        if len(best_distractors) < count:
            fallback_distractors = self._generate_fallback_distractors(
                correct_answer, analysis, count - len(best_distractors)
            )
            best_distractors.extend(fallback_distractors)
        
        return best_distractors[:count]
    
    def _generate_wordnet_distractors(self, correct_answer: str, count: int) -> List[str]:
        """Generate distractors using WordNet semantic relationships."""
        if not WORDNET_AVAILABLE:
            return []
        
        distractors = set()
        
        try:
            # Get synsets for the correct answer
            synsets = wordnet.synsets(correct_answer.replace(' ', '_'))
            
            for synset in synsets[:3]:  # Limit to first 3 synsets
                # Get synonyms
                for lemma in synset.lemmas():
                    if lemma.name() != correct_answer.replace(' ', '_'):
                        distractors.add(lemma.name().replace('_', ' '))
                
                # Get hypernyms (more general concepts)
                for hypernym in synset.hypernyms():
                    for lemma in hypernym.lemmas():
                        distractors.add(lemma.name().replace('_', ' '))
                
                # Get hyponyms (more specific concepts)
                for hyponym in synset.hyponyms()[:2]:  # Limit hyponyms
                    for lemma in hyponym.lemmas():
                        distractors.add(lemma.name().replace('_', ' '))
                
                # Get coordinate terms (siblings in taxonomy)
                for hypernym in synset.hypernyms():
                    for sibling in hypernym.hyponyms():
                        if sibling != synset:
                            for lemma in sibling.lemmas()[:1]:  # One per sibling
                                distractors.add(lemma.name().replace('_', ' '))
        
        except Exception as e:
            logger.warning(f"WordNet distractor generation failed: {str(e)}")
        
        return list(distractors)[:count * 2]
    
    def _generate_domain_distractors(self, correct_answer: str, domain: str, 
                                   count: int) -> List[str]:
        """Generate domain-specific distractors."""
        distractors = set()
        
        domain_dict = self.domain_distractors.get(domain, {})
        
        # Look for exact matches
        answer_lower = correct_answer.lower()
        if answer_lower in domain_dict:
            distractors.update(domain_dict[answer_lower])
        
        # Look for partial matches
        for key, values in domain_dict.items():
            if key in answer_lower or answer_lower in key:
                distractors.update(values)
        
        # Add general domain terms
        all_domain_terms = []
        for terms in domain_dict.values():
            all_domain_terms.extend(terms)
        
        if all_domain_terms:
            distractors.update(random.sample(
                all_domain_terms, 
                min(count, len(all_domain_terms))
            ))
        
        return list(distractors)
    
    def _generate_contextual_distractors(self, correct_answer: str, 
                                       analysis: ContentAnalysis, count: int) -> List[str]:
        """Generate distractors from content context."""
        distractors = set()
        
        # Use related concepts from analysis
        for concept in analysis.related_concepts:
            if concept.lower() != correct_answer.lower():
                distractors.add(concept)
        
        # Use core concepts
        for concept in analysis.core_concepts:
            if concept.lower() != correct_answer.lower():
                distractors.add(concept)
        
        # Use contextual phrases
        for phrase in analysis.contextual_phrases:
            if phrase.lower() != correct_answer.lower() and len(phrase.split()) <= 3:
                distractors.add(phrase)
        
        # Use keywords
        for keyword in analysis.keywords:
            if keyword.lower() != correct_answer.lower():
                distractors.add(keyword)
        
        return list(distractors)[:count * 2]

    def _generate_mbert_distractors(self, correct_answer: str, content: str,
                                   analysis: ContentAnalysis, language: str, count: int) -> List[str]:
        """
        Generate distractors using multilingual BERT semantic similarity.

        This method works across 104+ languages and provides high-quality
        semantic distractors based on contextual understanding.
        """
        if not self.mbert_model:
            return []

        distractors = set()

        try:
            # Get candidate terms from content analysis
            candidates = []
            candidates.extend(analysis.keywords[:10])
            candidates.extend(analysis.core_concepts[:5])
            candidates.extend(analysis.related_concepts[:5])

            # Add contextual phrases (shorter ones)
            for phrase in analysis.contextual_phrases:
                if len(phrase.split()) <= 3:
                    candidates.append(phrase)

            # Remove duplicates and the correct answer
            candidates = list(set(candidates))
            candidates = [c for c in candidates if c.lower() != correct_answer.lower()]

            if not candidates:
                return []

            # Generate embeddings
            correct_embedding = self.mbert_model.encode([correct_answer])
            candidate_embeddings = self.mbert_model.encode(candidates)

            # Calculate semantic similarities
            similarities = cosine_similarity(correct_embedding, candidate_embeddings)[0]

            # Select distractors with optimal similarity (not too similar, not too different)
            # We want medium similarity (0.3-0.7) for good educational distractors
            candidate_scores = list(zip(candidates, similarities))

            # Filter for optimal similarity range
            optimal_candidates = [
                (candidate, score) for candidate, score in candidate_scores
                if 0.2 <= score <= 0.8  # Semantic similarity sweet spot
            ]

            # Sort by similarity (descending) and take the best ones
            optimal_candidates.sort(key=lambda x: x[1], reverse=True)

            # Select diverse distractors
            selected_distractors = []
            for candidate, score in optimal_candidates:
                if len(selected_distractors) >= count * 2:
                    break

                # Avoid too similar distractors
                if not any(self._are_too_similar(candidate, existing)
                          for existing in selected_distractors):
                    selected_distractors.append(candidate)

            distractors.update(selected_distractors)

            logger.debug(f"Generated {len(selected_distractors)} mBERT distractors for language: {language}")

        except Exception as e:
            logger.error(f"mBERT distractor generation failed: {str(e)}")

        return list(distractors)

    def _are_too_similar(self, candidate1: str, candidate2: str) -> bool:
        """Check if two candidates are too similar to be good distractors."""
        # Simple similarity check
        words1 = set(candidate1.lower().split())
        words2 = set(candidate2.lower().split())

        if not words1 or not words2:
            return False

        # Jaccard similarity
        intersection = len(words1.intersection(words2))
        union = len(words1.union(words2))

        similarity = intersection / union if union > 0 else 0
        return similarity > 0.7  # Too similar if >70% word overlap

    def _generate_pattern_distractors(self, correct_answer: str, count: int) -> List[str]:
        """Generate distractors using linguistic patterns."""
        distractors = set()
        
        # Prefix-based distractors
        for pattern_type, prefixes in self.distractor_patterns.items():
            for prefix in prefixes:
                if pattern_type == 'opposite':
                    distractor = f"{prefix}{correct_answer}"
                elif pattern_type == 'similar':
                    distractor = f"{prefix}{correct_answer}"
                else:
                    distractor = f"{prefix} {correct_answer}"
                
                distractors.add(distractor)
        
        # Suffix-based distractors
        suffixes = ['tion', 'ment', 'ness', 'ity', 'ism', 'ology']
        base_word = re.sub(r'(tion|ment|ness|ity|ism|ology)$', '', correct_answer)
        
        for suffix in suffixes:
            if not correct_answer.endswith(suffix):
                distractors.add(f"{base_word}{suffix}")
        
        return list(distractors)[:count]
    
    def _score_distractors(self, distractors: List[str], correct_answer: str, 
                          analysis: ContentAnalysis) -> List[Tuple[str, float]]:
        """Score distractors based on educational quality."""
        scored = []
        
        for distractor in distractors:
            score = 0.0
            
            # Length similarity (prefer similar length)
            length_diff = abs(len(distractor) - len(correct_answer))
            length_score = max(0, 1.0 - length_diff / 20.0)
            score += length_score * 0.2
            
            # Domain relevance
            if analysis.domain in distractor.lower():
                score += 0.3
            
            # Avoid too obvious distractors
            if self.config.avoid_obvious:
                if distractor.lower() in correct_answer.lower() or correct_answer.lower() in distractor.lower():
                    score -= 0.5
            
            # Prefer distractors that appear in content context
            content_words = set(analysis.keywords + analysis.core_concepts)
            if any(word.lower() in distractor.lower() for word in content_words):
                score += 0.2
            
            # Avoid generic terms
            generic_terms = ['other', 'another', 'different', 'alternative', 'various']
            if any(term in distractor.lower() for term in generic_terms):
                score -= 0.3
            
            # Prefer real words/concepts
            if len(distractor.split()) <= 3 and distractor.replace(' ', '').isalpha():
                score += 0.1
            
            scored.append((distractor, score))
        
        # Sort by score (descending)
        return sorted(scored, key=lambda x: x[1], reverse=True)
    
    def _generate_fallback_distractors(self, correct_answer: str, 
                                     analysis: ContentAnalysis, count: int) -> List[str]:
        """Generate fallback distractors when other methods don't produce enough."""
        fallbacks = []
        
        # Generic academic terms
        generic_terms = [
            'concept', 'principle', 'theory', 'method', 'approach',
            'system', 'process', 'technique', 'strategy', 'framework'
        ]
        
        # Domain-specific generic terms
        domain_generics = {
            'technology': ['software', 'hardware', 'algorithm', 'protocol'],
            'medicine': ['treatment', 'diagnosis', 'therapy', 'condition'],
            'science': ['hypothesis', 'experiment', 'analysis', 'research'],
            'business': ['strategy', 'management', 'operation', 'planning']
        }
        
        # Add domain-specific terms
        if analysis.domain in domain_generics:
            fallbacks.extend(domain_generics[analysis.domain])
        
        # Add generic terms
        fallbacks.extend(generic_terms)
        
        # Filter out correct answer
        fallbacks = [f for f in fallbacks if f.lower() != correct_answer.lower()]
        
        # Add modified versions of correct answer
        if len(correct_answer.split()) == 1:
            fallbacks.extend([
                f"modified {correct_answer}",
                f"alternative {correct_answer}",
                f"related {correct_answer}"
            ])
        
        return fallbacks[:count]
