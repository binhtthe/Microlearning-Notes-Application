"""
Enhanced Content Analyzer for Complex Text Processing

This module implements Phase 4 of the enhancement plan:
- Processing long and complex content
- Multi-segment analysis for better concept extraction
- Enhanced relationship and attribute detection
- Content type classification and complexity scoring
"""

import re
import logging
from collections import Counter
from textwrap import wrap
from typing import Dict, List, Optional, Tuple
from .models import ContentAnalysis, STOP_WORDS, CONTENT_TYPE_PATTERNS
from .domain_inference import DomainInferenceEngine

logger = logging.getLogger(__name__)


class ContentAnalyzer:
    """
    Advanced content analysis engine for comprehensive text understanding.
    
    This analyzer can:
    1. Process long content by segmenting it intelligently
    2. Extract multiple levels of concepts and relationships
    3. Classify content types (definition, process, comparison, etc.)
    4. Provide complexity scoring for adaptive question generation
    """
    
    def __init__(self, domain_engine: Optional[DomainInferenceEngine] = None):
        self.domain_engine = domain_engine or DomainInferenceEngine()
        self.stop_words = STOP_WORDS
        self.max_segment_length = 200  # Characters per segment
        
        # Relationship patterns for enhanced extraction
        self.relationship_patterns = {
            'definition': [
                r'(\w+(?:\s+\w+)*)\s+(is|are|means|refers to|defined as)\s+([^.!?]+)',
                r'(\w+(?:\s+\w+)*)\s*:\s*([^.!?]+)',
                r'(the term|the word)\s+(\w+)\s+(means|refers to)\s+([^.!?]+)'
            ],
            'causation': [
                r'(\w+(?:\s+\w+)*)\s+(causes?|results? in|leads to)\s+([^.!?]+)',
                r'(\w+(?:\s+\w+)*)\s+(due to|because of)\s+([^.!?]+)',
                r'(when|if)\s+([^,]+),\s*([^.!?]+)'
            ],
            'process': [
                r'(\w+(?:\s+\w+)*)\s+(converts?|transforms?|changes?)\s+([^.!?]+)',
                r'(during|throughout)\s+([^,]+),\s*([^.!?]+)',
                r'(first|then|next|finally),?\s*([^.!?]+)'
            ],
            'comparison': [
                r'(\w+(?:\s+\w+)*)\s+(unlike|compared to|versus)\s+([^.!?]+)',
                r'(\w+(?:\s+\w+)*)\s+(while|whereas)\s+([^.!?]+)',
                r'(both|either)\s+([^.!?]+)\s+(and|or)\s+([^.!?]+)'
            ],
            'attribute': [
                r'(\w+(?:\s+\w+)*)\s+(has|have|contains?|includes?)\s+([^.!?]+)',
                r'(\w+(?:\s+\w+)*)\s+(with|having)\s+([^.!?]+)',
                r'(\w+(?:\s+\w+)*)\s+(\w+(?:\s+\w+)*)\s+(of|in)\s+([^.!?]+)'
            ]
        }
    
    def analyze_content(self, content: str) -> ContentAnalysis:
        """
        Perform comprehensive analysis of the given content.
        
        Args:
            content: The text content to analyze
            
        Returns:
            ContentAnalysis object with detailed analysis results
        """
        # Initialize analysis structure
        analysis = ContentAnalysis(
            keywords=[],
            core_concepts=[],
            related_concepts=[],
            relationships=[],
            attributes=[],
            contextual_phrases=[],
            domain='unknown',
            term_frequency={},
            content_type='general',
            complexity_score=0.0,
            segments=None
        )
        
        # Segment content if it's long
        segments = self._segment_content(content)
        if len(segments) > 1:
            analysis.segments = segments
        
        # Analyze each segment
        for segment in segments:
            self._analyze_segment(segment, analysis)
        
        # Infer domain
        domain_result = self.domain_engine.infer_domain(content)
        analysis.domain = domain_result.domain
        
        # Classify content type
        analysis.content_type = self._classify_content_type(content)
        
        # Calculate complexity score
        analysis.complexity_score = self._calculate_complexity_score(content, analysis)
        
        # Remove duplicates and clean up
        self._clean_analysis_results(analysis)
        
        return analysis
    
    def _segment_content(self, content: str) -> List[str]:
        """
        Intelligently segment long content for better analysis.
        
        Args:
            content: The text content to segment
            
        Returns:
            List of content segments
        """
        if len(content) <= self.max_segment_length:
            return [content]
        
        # Try to split by sentences first
        sentences = re.split(r'[.!?]+', content)
        segments = []
        current_segment = ""
        
        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue
                
            # If adding this sentence would exceed limit, start new segment
            if len(current_segment) + len(sentence) > self.max_segment_length and current_segment:
                segments.append(current_segment.strip())
                current_segment = sentence
            else:
                current_segment += (" " + sentence if current_segment else sentence)
        
        # Add the last segment
        if current_segment.strip():
            segments.append(current_segment.strip())
        
        # Fallback to character-based wrapping if sentence splitting didn't work well
        if not segments or len(segments) == 1 and len(content) > self.max_segment_length:
            segments = wrap(content, self.max_segment_length)
        
        return segments
    
    def _analyze_segment(self, segment: str, analysis: ContentAnalysis):
        """
        Analyze a single content segment and update the analysis object.
        
        Args:
            segment: The text segment to analyze
            analysis: The analysis object to update
        """
        segment_lower = segment.lower()
        
        # Extract keywords
        words = re.findall(r'\b[a-z]{4,}\b', segment_lower)
        meaningful_words = [w for w in words if w not in self.stop_words]
        analysis.keywords.extend(meaningful_words[:10])
        
        # Update term frequency
        for word in meaningful_words:
            analysis.term_frequency[word] = analysis.term_frequency.get(word, 0) + 1
        
        # Extract core concepts (key phrases)
        phrases = re.findall(r'\b(\w+(?:\s+\w+){1,3})\b', segment_lower)
        frequent_phrases = [p for p, c in Counter(phrases).most_common(7) if len(p.split()) > 1]
        analysis.core_concepts.extend(frequent_phrases[:5])
        
        # Extract relationships using patterns
        self._extract_relationships(segment, analysis)
        
        # Extract attributes
        self._extract_attributes(segment, analysis)
        
        # Extract contextual phrases
        self._extract_contextual_phrases(segment, analysis)
        
        # Generate related concepts
        self._generate_related_concepts(frequent_phrases[:3], analysis)
    
    def _extract_relationships(self, segment: str, analysis: ContentAnalysis):
        """Extract semantic relationships from the segment."""
        for rel_type, patterns in self.relationship_patterns.items():
            for pattern in patterns:
                matches = re.finditer(pattern, segment, re.IGNORECASE)
                for match in matches:
                    groups = match.groups()
                    if len(groups) >= 3:
                        relationship = {
                            'type': rel_type,
                            'subject': groups[0].strip() if groups[0] else '',
                            'verb': groups[1].strip() if groups[1] else '',
                            'object': groups[2].strip() if groups[2] else ''
                        }
                        # Only add if all parts are meaningful
                        if all(len(part) > 2 for part in [relationship['subject'], relationship['verb'], relationship['object']]):
                            analysis.relationships.append(relationship)
    
    def _extract_attributes(self, segment: str, analysis: ContentAnalysis):
        """Extract attributes and properties from the segment."""
        # Pattern for "X has Y" or "X with Y"
        attribute_patterns = [
            r'(\w+(?:\s+\w+)*)\s+(has|have|contains?|includes?)\s+([^.!?]+)',
            r'(\w+(?:\s+\w+)*)\s+(with|having)\s+([^.!?]+)',
            r'(\w+(?:\s+\w+)*)\s+(?:is|are)\s+(\w+(?:\s+\w+)*)'
        ]
        
        for pattern in attribute_patterns:
            matches = re.finditer(pattern, segment, re.IGNORECASE)
            for match in matches:
                groups = match.groups()
                if len(groups) >= 2:
                    attribute = {
                        'entity': groups[0].strip(),
                        'attribute': groups[-1].strip(),
                        'relation': groups[1].strip() if len(groups) > 2 else 'has'
                    }
                    if len(attribute['entity']) > 2 and len(attribute['attribute']) > 2:
                        analysis.attributes.append(attribute)
    
    def _extract_contextual_phrases(self, segment: str, analysis: ContentAnalysis):
        """Extract important contextual phrases."""
        # Look for phrases that provide context
        context_patterns = [
            r'\b(in the context of|in terms of|with respect to|regarding)\s+([^.!?]+)',
            r'\b(such as|for example|including|like)\s+([^.!?]+)',
            r'\b(known as|called|termed|referred to as)\s+([^.!?]+)'
        ]
        
        for pattern in context_patterns:
            matches = re.finditer(pattern, segment, re.IGNORECASE)
            for match in matches:
                phrase = match.group(2).strip()
                if len(phrase) > 3 and phrase not in analysis.contextual_phrases:
                    analysis.contextual_phrases.append(phrase)
    
    def _generate_related_concepts(self, core_concepts: List[str], analysis: ContentAnalysis):
        """Generate related concepts based on core concepts."""
        for concept in core_concepts:
            # Generate variations
            related = [
                f"related {concept}",
                f"alternative {concept}",
                f"{concept} approach",
                f"{concept} method"
            ]
            analysis.related_concepts.extend(related)
    
    def _classify_content_type(self, content: str) -> str:
        """
        Classify the type of content based on linguistic patterns.
        
        Args:
            content: The text content to classify
            
        Returns:
            Content type string
        """
        content_lower = content.lower()
        type_scores = {}
        
        for content_type, patterns in CONTENT_TYPE_PATTERNS.items():
            score = 0
            for pattern in patterns:
                matches = len(re.findall(pattern, content_lower))
                score += matches
            
            if score > 0:
                type_scores[content_type] = score
        
        if type_scores:
            return max(type_scores, key=type_scores.get)
        
        return 'general'
    
    def _calculate_complexity_score(self, content: str, analysis: ContentAnalysis) -> float:
        """
        Calculate a complexity score for the content.
        
        Args:
            content: The original content
            analysis: The analysis results
            
        Returns:
            Complexity score between 0.0 and 1.0
        """
        factors = {
            'length': min(1.0, len(content) / 1000),  # Longer content is more complex
            'vocabulary': min(1.0, len(set(analysis.keywords)) / 50),  # More unique words
            'concepts': min(1.0, len(analysis.core_concepts) / 10),  # More concepts
            'relationships': min(1.0, len(analysis.relationships) / 5),  # More relationships
            'sentence_length': min(1.0, (len(content.split()) / len(content.split('.'))) / 20)  # Longer sentences
        }
        
        # Weighted average
        weights = {
            'length': 0.2,
            'vocabulary': 0.3,
            'concepts': 0.2,
            'relationships': 0.2,
            'sentence_length': 0.1
        }
        
        complexity = sum(factors[factor] * weights[factor] for factor in factors)
        return min(1.0, complexity)
    
    def _clean_analysis_results(self, analysis: ContentAnalysis):
        """Remove duplicates and clean up analysis results."""
        # Remove duplicates while preserving order
        analysis.keywords = list(dict.fromkeys(analysis.keywords))
        analysis.core_concepts = list(dict.fromkeys(analysis.core_concepts))
        analysis.related_concepts = list(dict.fromkeys(analysis.related_concepts))
        analysis.contextual_phrases = list(dict.fromkeys(analysis.contextual_phrases))
        
        # Limit sizes to prevent overwhelming
        analysis.keywords = analysis.keywords[:15]
        analysis.core_concepts = analysis.core_concepts[:8]
        analysis.related_concepts = analysis.related_concepts[:10]
        analysis.contextual_phrases = analysis.contextual_phrases[:8]
        analysis.relationships = analysis.relationships[:10]
        analysis.attributes = analysis.attributes[:8]
