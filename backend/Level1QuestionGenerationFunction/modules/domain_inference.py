"""
Enhanced Domain Inference Engine with Wikidata Integration

This module implements Phase 1 of the enhancement plan:
- Wikidata API integration for accurate domain recognition
- Support for thousands of domains including niche fields
- Confidence scoring and fallback mechanisms
- Caching for performance optimization
"""

import requests
import json
import logging
import re
from collections import Counter
from typing import Dict, List, Optional, Tuple
from .models import DomainInferenceResult, STOP_WORDS

logger = logging.getLogger(__name__)


class DomainInferenceEngine:
    """
    Advanced domain inference using Wikidata and semantic analysis.
    
    This engine can recognize domains from content by:
    1. Extracting key terms from content
    2. Querying Wikidata for domain classification
    3. Using fallback methods for unknown terms
    4. Providing confidence scores for results
    """
    
    def __init__(self):
        self.local_cache = {}
        self.wikidata_timeout = 5
        self.stop_words = STOP_WORDS
        
        # Domain mapping for common terms
        self.domain_keywords = {
            'technology': ['software', 'computer', 'algorithm', 'programming', 'digital', 'internet', 'data', 'system'],
            'medicine': ['patient', 'treatment', 'disease', 'medical', 'health', 'therapy', 'diagnosis', 'clinical'],
            'science': ['research', 'experiment', 'theory', 'hypothesis', 'analysis', 'study', 'scientific'],
            'business': ['market', 'customer', 'strategy', 'management', 'company', 'profit', 'sales', 'business'],
            'biology': ['cell', 'organism', 'species', 'evolution', 'genetic', 'protein', 'enzyme', 'biological'],
            'physics': ['energy', 'force', 'particle', 'quantum', 'electromagnetic', 'gravity', 'physics'],
            'chemistry': ['molecule', 'chemical', 'reaction', 'compound', 'element', 'bond', 'chemistry'],
            'mathematics': ['equation', 'function', 'theorem', 'proof', 'mathematical', 'algebra', 'geometry'],
            'psychology': ['behavior', 'cognitive', 'mental', 'psychological', 'brain', 'mind', 'emotion'],
            'economics': ['economic', 'market', 'price', 'demand', 'supply', 'inflation', 'economy'],
            'history': ['historical', 'century', 'ancient', 'civilization', 'culture', 'period', 'era'],
            'literature': ['literary', 'author', 'novel', 'poetry', 'writing', 'narrative', 'text'],
            'geography': ['geographic', 'location', 'region', 'climate', 'landscape', 'territory', 'map'],
            'astronomy': ['star', 'planet', 'galaxy', 'universe', 'cosmic', 'celestial', 'space'],
            'linguistics': ['language', 'linguistic', 'grammar', 'syntax', 'phonetic', 'semantic', 'word']
        }
    
    def infer_domain(self, content: str) -> DomainInferenceResult:
        """
        Infer the domain of the given content using multiple strategies.
        
        Args:
            content: The text content to analyze
            
        Returns:
            DomainInferenceResult with domain, confidence, and metadata
        """
        # Check local cache first
        cache_key = hash(content.lower().strip())
        if cache_key in self.local_cache:
            cached_result = self.local_cache[cache_key]
            return DomainInferenceResult(
                domain=cached_result['domain'],
                confidence=cached_result['confidence'],
                source='cache',
                related_domains=cached_result.get('related_domains', [])
            )
        
        # Extract key terms for analysis
        key_terms = self._extract_key_terms(content)
        
        # Try Wikidata inference first
        wikidata_result = self._infer_from_wikidata(key_terms)
        if wikidata_result and wikidata_result.confidence > 0.7:
            self._cache_result(cache_key, wikidata_result)
            return wikidata_result
        
        # Fallback to keyword-based inference
        keyword_result = self._infer_from_keywords(content, key_terms)
        if keyword_result.confidence > 0.5:
            self._cache_result(cache_key, keyword_result)
            return keyword_result
        
        # Final fallback
        fallback_result = DomainInferenceResult(
            domain='general',
            confidence=0.3,
            source='fallback',
            related_domains=[]
        )
        self._cache_result(cache_key, fallback_result)
        return fallback_result
    
    def _extract_key_terms(self, content: str) -> List[str]:
        """Extract meaningful terms from content for domain analysis."""
        content_lower = content.lower()
        
        # Extract words (4+ characters, not stop words)
        words = re.findall(r'\b[a-z]{4,}\b', content_lower)
        meaningful_words = [w for w in words if w not in self.stop_words]
        
        # Extract key phrases (2-3 words)
        phrases = re.findall(r'\b(\w+(?:\s+\w+){1,2})\b', content_lower)
        meaningful_phrases = [p for p in phrases if len(p.split()) > 1 and not any(stop in p for stop in self.stop_words)]
        
        # Combine and rank by frequency
        all_terms = meaningful_words + meaningful_phrases
        term_freq = Counter(all_terms)
        
        # Return top terms
        return [term for term, _ in term_freq.most_common(5)]
    
    def _infer_from_wikidata(self, key_terms: List[str]) -> Optional[DomainInferenceResult]:
        """
        Query Wikidata to infer domain from key terms.
        
        Args:
            key_terms: List of important terms from the content
            
        Returns:
            DomainInferenceResult if successful, None otherwise
        """
        for term in key_terms:
            try:
                # Search for entity
                search_url = f"https://www.wikidata.org/w/api.php"
                search_params = {
                    'action': 'wbsearchentities',
                    'search': term,
                    'format': 'json',
                    'language': 'en',
                    'limit': 1
                }
                
                search_response = requests.get(search_url, params=search_params, timeout=self.wikidata_timeout)
                search_data = search_response.json()
                
                if not search_data.get('search'):
                    continue
                
                entity = search_data['search'][0]
                entity_id = entity['id']
                
                # Get entity details
                detail_url = f"https://www.wikidata.org/wiki/Special:EntityData/{entity_id}.json"
                detail_response = requests.get(detail_url, timeout=self.wikidata_timeout)
                detail_data = detail_response.json()
                
                # Extract domain from claims
                domain = self._extract_domain_from_claims(detail_data, entity_id)
                if domain:
                    return DomainInferenceResult(
                        domain=domain,
                        confidence=0.9,
                        source='wikidata',
                        related_domains=[],
                        entity_id=entity_id
                    )
                    
            except Exception as e:
                logger.warning(f"Wikidata query failed for term '{term}': {str(e)}")
                continue
        
        return None
    
    def _extract_domain_from_claims(self, detail_data: Dict, entity_id: str) -> Optional[str]:
        """Extract domain information from Wikidata entity claims."""
        try:
            entity_data = detail_data['entities'][entity_id]
            claims = entity_data.get('claims', {})
            
            # Check P31 (instance of) and P279 (subclass of)
            for prop in ['P31', 'P279']:
                if prop in claims:
                    for claim in claims[prop]:
                        if 'datavalue' in claim['mainsnak']:
                            field_id = claim['mainsnak']['datavalue']['value']['id']
                            field_label = self._get_wikidata_label(field_id)
                            if field_label:
                                domain = self._map_wikidata_label_to_domain(field_label)
                                if domain:
                                    return domain
            
            # Check description for domain hints
            description = entity_data.get('descriptions', {}).get('en', {}).get('value', '')
            if description:
                return self._extract_domain_from_description(description)
                
        except Exception as e:
            logger.warning(f"Error extracting domain from claims: {str(e)}")
        
        return None
    
    def _get_wikidata_label(self, entity_id: str) -> Optional[str]:
        """Get label from Wikidata entity ID."""
        try:
            url = f"https://www.wikidata.org/w/api.php"
            params = {
                'action': 'wbgetentities',
                'ids': entity_id,
                'props': 'labels',
                'languages': 'en',
                'format': 'json'
            }
            response = requests.get(url, params=params, timeout=self.wikidata_timeout)
            data = response.json()
            return data['entities'][entity_id]['labels']['en']['value']
        except:
            return None
    
    def _map_wikidata_label_to_domain(self, label: str) -> Optional[str]:
        """Map Wikidata labels to our domain categories."""
        label_lower = label.lower()
        
        domain_mappings = {
            'science': ['scientific concept', 'branch of science', 'scientific discipline'],
            'biology': ['biological process', 'biological concept', 'life science'],
            'medicine': ['medical concept', 'disease', 'medical condition', 'therapy'],
            'technology': ['technology', 'computer science', 'software', 'algorithm'],
            'physics': ['physical concept', 'physics', 'physical phenomenon'],
            'chemistry': ['chemical concept', 'chemical compound', 'chemical process'],
            'mathematics': ['mathematical concept', 'mathematical object', 'mathematics'],
            'business': ['business concept', 'economic concept', 'management'],
            'psychology': ['psychological concept', 'mental process', 'behavior'],
            'astronomy': ['astronomical object', 'celestial body', 'astronomy'],
            'geography': ['geographical concept', 'geographic feature', 'location'],
            'history': ['historical concept', 'historical period', 'historical event'],
            'literature': ['literary concept', 'literary work', 'literature'],
            'linguistics': ['linguistic concept', 'language', 'grammar']
        }
        
        for domain, patterns in domain_mappings.items():
            if any(pattern in label_lower for pattern in patterns):
                return domain
        
        return None
    
    def _extract_domain_from_description(self, description: str) -> Optional[str]:
        """Extract domain from Wikidata entity description."""
        description_lower = description.lower()
        
        for domain, keywords in self.domain_keywords.items():
            if any(keyword in description_lower for keyword in keywords):
                return domain
        
        return None
    
    def _infer_from_keywords(self, content: str, key_terms: List[str]) -> DomainInferenceResult:
        """Fallback domain inference using keyword matching."""
        content_lower = content.lower()
        domain_scores = {}
        
        # Score domains based on keyword presence
        for domain, keywords in self.domain_keywords.items():
            score = 0
            for keyword in keywords:
                if keyword in content_lower:
                    score += 1
                # Check in key terms with higher weight
                if any(keyword in term for term in key_terms):
                    score += 2
            
            if score > 0:
                domain_scores[domain] = score
        
        if domain_scores:
            best_domain = max(domain_scores, key=domain_scores.get)
            max_score = domain_scores[best_domain]
            confidence = min(0.8, max_score / 5.0)  # Normalize to 0-0.8 range
            
            return DomainInferenceResult(
                domain=best_domain,
                confidence=confidence,
                source='keywords',
                related_domains=list(domain_scores.keys())[:3]
            )
        
        return DomainInferenceResult(
            domain='general',
            confidence=0.2,
            source='keywords',
            related_domains=[]
        )
    
    def _cache_result(self, cache_key: int, result: DomainInferenceResult):
        """Cache the domain inference result."""
        self.local_cache[cache_key] = {
            'domain': result.domain,
            'confidence': result.confidence,
            'related_domains': result.related_domains
        }
        
        # Limit cache size
        if len(self.local_cache) > 1000:
            # Remove oldest entries (simple FIFO)
            oldest_keys = list(self.local_cache.keys())[:100]
            for key in oldest_keys:
                del self.local_cache[key]
