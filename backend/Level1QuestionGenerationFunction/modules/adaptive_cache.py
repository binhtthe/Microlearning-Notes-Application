"""
Adaptive Learning Cache with DynamoDB Integration

This module implements Phase 5 of the enhancement plan:
- DynamoDB-based persistent caching for domain inference
- Learning from processed content to improve accuracy
- Performance optimization through intelligent caching
- Analytics and insights for system improvement
"""

import json
import time
import hashlib
import logging
from typing import Dict, List, Optional, Any, Tuple
from .models import DomainInferenceResult, ContentAnalysis

logger = logging.getLogger(__name__)

# Try to import boto3 for DynamoDB (optional dependency)
try:
    import boto3
    from botocore.exceptions import ClientError, NoCredentialsError
    DYNAMODB_AVAILABLE = True
except ImportError:
    DYNAMODB_AVAILABLE = False
    logger.warning("boto3 not available. Using in-memory cache only.")


class AdaptiveCache:
    """
    Adaptive learning cache system with DynamoDB persistence.
    
    This cache system:
    1. Stores domain inference results for fast retrieval
    2. Learns from successful inferences to improve accuracy
    3. Provides analytics on content processing patterns
    4. Optimizes performance through intelligent caching strategies
    """
    
    def __init__(self, table_name: str = 'Level1QuestionGeneration-DomainCache'):
        self.table_name = table_name
        self.local_cache = {}  # In-memory cache for session
        self.max_local_cache_size = 1000
        
        # Initialize DynamoDB connection
        self.dynamodb = None
        self.table = None
        
        if DYNAMODB_AVAILABLE:
            try:
                self.dynamodb = boto3.resource('dynamodb')
                self.table = self.dynamodb.Table(table_name)
                self._ensure_table_exists()
            except (NoCredentialsError, ClientError) as e:
                logger.warning(f"DynamoDB initialization failed: {str(e)}. Using local cache only.")
                self.dynamodb = None
                self.table = None
        
        # Cache statistics
        self.stats = {
            'hits': 0,
            'misses': 0,
            'dynamodb_hits': 0,
            'local_hits': 0,
            'writes': 0,
            'errors': 0
        }
    
    def get_domain_inference(self, content: str) -> Optional[DomainInferenceResult]:
        """
        Retrieve cached domain inference result for content.
        
        Args:
            content: The content text to look up
            
        Returns:
            DomainInferenceResult if found in cache, None otherwise
        """
        content_hash = self._hash_content(content)
        
        # Check local cache first
        if content_hash in self.local_cache:
            self.stats['hits'] += 1
            self.stats['local_hits'] += 1
            cached_data = self.local_cache[content_hash]
            return self._deserialize_domain_result(cached_data)
        
        # Check DynamoDB cache
        if self.table:
            try:
                response = self.table.get_item(
                    Key={'content_hash': content_hash}
                )
                
                if 'Item' in response:
                    self.stats['hits'] += 1
                    self.stats['dynamodb_hits'] += 1
                    
                    item = response['Item']
                    result = self._deserialize_domain_result(item)
                    
                    # Update local cache
                    self._update_local_cache(content_hash, item)
                    
                    return result
                    
            except ClientError as e:
                logger.error(f"DynamoDB get_item failed: {str(e)}")
                self.stats['errors'] += 1
        
        self.stats['misses'] += 1
        return None
    
    def store_domain_inference(self, content: str, result: DomainInferenceResult):
        """
        Store domain inference result in cache.
        
        Args:
            content: The content text
            result: The domain inference result to store
        """
        content_hash = self._hash_content(content)
        
        # Prepare cache data
        cache_data = {
            'content_hash': content_hash,
            'domain': result.domain,
            'confidence': result.confidence,
            'source': result.source,
            'related_domains': result.related_domains,
            'entity_id': result.entity_id,
            'timestamp': int(time.time()),
            'content_length': len(content),
            'content_preview': content[:100]  # Store preview for debugging
        }
        
        # Update local cache
        self._update_local_cache(content_hash, cache_data)
        
        # Store in DynamoDB
        if self.table:
            try:
                self.table.put_item(Item=cache_data)
                self.stats['writes'] += 1
                logger.debug(f"Stored domain inference for content hash: {content_hash}")
                
            except ClientError as e:
                logger.error(f"DynamoDB put_item failed: {str(e)}")
                self.stats['errors'] += 1
    
    def get_content_analysis(self, content: str) -> Optional[Dict[str, Any]]:
        """
        Retrieve cached content analysis result.
        
        Args:
            content: The content text to look up
            
        Returns:
            Content analysis data if found, None otherwise
        """
        content_hash = self._hash_content(content)
        cache_key = f"analysis_{content_hash}"
        
        # Check local cache
        if cache_key in self.local_cache:
            self.stats['local_hits'] += 1
            return self.local_cache[cache_key]
        
        # Check DynamoDB
        if self.table:
            try:
                response = self.table.get_item(
                    Key={'content_hash': cache_key}
                )
                
                if 'Item' in response:
                    self.stats['dynamodb_hits'] += 1
                    analysis_data = response['Item'].get('analysis_data')
                    
                    if analysis_data:
                        # Parse JSON data
                        parsed_data = json.loads(analysis_data)
                        self._update_local_cache(cache_key, parsed_data)
                        return parsed_data
                        
            except (ClientError, json.JSONDecodeError) as e:
                logger.error(f"Failed to retrieve content analysis: {str(e)}")
                self.stats['errors'] += 1
        
        return None
    
    def store_content_analysis(self, content: str, analysis: ContentAnalysis):
        """
        Store content analysis result in cache.
        
        Args:
            content: The content text
            analysis: The content analysis result to store
        """
        content_hash = self._hash_content(content)
        cache_key = f"analysis_{content_hash}"
        
        # Serialize analysis data
        analysis_data = {
            'keywords': analysis.keywords,
            'core_concepts': analysis.core_concepts,
            'related_concepts': analysis.related_concepts,
            'relationships': analysis.relationships,
            'attributes': analysis.attributes,
            'contextual_phrases': analysis.contextual_phrases,
            'domain': analysis.domain,
            'term_frequency': analysis.term_frequency,
            'content_type': analysis.content_type,
            'complexity_score': analysis.complexity_score
        }
        
        # Update local cache
        self._update_local_cache(cache_key, analysis_data)
        
        # Store in DynamoDB
        if self.table:
            try:
                cache_item = {
                    'content_hash': cache_key,
                    'analysis_data': json.dumps(analysis_data),
                    'timestamp': int(time.time()),
                    'content_length': len(content)
                }
                
                self.table.put_item(Item=cache_item)
                self.stats['writes'] += 1
                
            except (ClientError, json.JSONEncodeError) as e:
                logger.error(f"Failed to store content analysis: {str(e)}")
                self.stats['errors'] += 1
    
    def learn_from_feedback(self, content: str, correct_domain: str, confidence: float):
        """
        Learn from user feedback or validation to improve future inferences.
        
        Args:
            content: The content that was analyzed
            correct_domain: The correct domain for this content
            confidence: Confidence in this correction (0.0 to 1.0)
        """
        content_hash = self._hash_content(content)
        
        # Create learning entry
        learning_data = {
            'content_hash': f"learning_{content_hash}",
            'correct_domain': correct_domain,
            'confidence': confidence,
            'timestamp': int(time.time()),
            'content_preview': content[:100],
            'learning_source': 'feedback'
        }
        
        # Store learning data
        if self.table:
            try:
                self.table.put_item(Item=learning_data)
                logger.info(f"Stored learning feedback for domain: {correct_domain}")
                
            except ClientError as e:
                logger.error(f"Failed to store learning data: {str(e)}")
    
    def get_domain_statistics(self) -> Dict[str, Any]:
        """
        Get statistics about domain inference patterns.
        
        Returns:
            Dictionary with domain statistics
        """
        stats = {
            'cache_stats': self.stats.copy(),
            'local_cache_size': len(self.local_cache),
            'cache_hit_rate': 0.0
        }
        
        # Calculate hit rate
        total_requests = self.stats['hits'] + self.stats['misses']
        if total_requests > 0:
            stats['cache_hit_rate'] = self.stats['hits'] / total_requests
        
        # Get domain distribution from DynamoDB
        if self.table:
            try:
                # Scan for domain distribution (limit for performance)
                response = self.table.scan(
                    ProjectionExpression='domain',
                    Limit=1000
                )
                
                domain_counts = {}
                for item in response.get('Items', []):
                    domain = item.get('domain', 'unknown')
                    domain_counts[domain] = domain_counts.get(domain, 0) + 1
                
                stats['domain_distribution'] = domain_counts
                
            except ClientError as e:
                logger.error(f"Failed to get domain statistics: {str(e)}")
                stats['domain_distribution'] = {}
        
        return stats
    
    def clear_cache(self, older_than_days: int = 30):
        """
        Clear old cache entries to manage storage.
        
        Args:
            older_than_days: Remove entries older than this many days
        """
        cutoff_timestamp = int(time.time()) - (older_than_days * 24 * 60 * 60)
        
        # Clear local cache
        self.local_cache.clear()
        
        # Clear old DynamoDB entries
        if self.table:
            try:
                # Scan for old entries
                response = self.table.scan(
                    FilterExpression='#ts < :cutoff',
                    ExpressionAttributeNames={'#ts': 'timestamp'},
                    ExpressionAttributeValues={':cutoff': cutoff_timestamp},
                    ProjectionExpression='content_hash'
                )
                
                # Delete old entries
                with self.table.batch_writer() as batch:
                    for item in response.get('Items', []):
                        batch.delete_item(Key={'content_hash': item['content_hash']})
                
                logger.info(f"Cleared {len(response.get('Items', []))} old cache entries")
                
            except ClientError as e:
                logger.error(f"Failed to clear old cache entries: {str(e)}")
    
    def _hash_content(self, content: str) -> str:
        """Generate a hash for content to use as cache key."""
        return hashlib.md5(content.encode('utf-8')).hexdigest()
    
    def _deserialize_domain_result(self, cached_data: Dict[str, Any]) -> DomainInferenceResult:
        """Convert cached data back to DomainInferenceResult."""
        return DomainInferenceResult(
            domain=cached_data.get('domain', 'unknown'),
            confidence=float(cached_data.get('confidence', 0.0)),
            source=cached_data.get('source', 'cache'),
            related_domains=cached_data.get('related_domains', []),
            entity_id=cached_data.get('entity_id')
        )
    
    def _update_local_cache(self, key: str, data: Dict[str, Any]):
        """Update local cache with size management."""
        # Remove oldest entries if cache is full
        if len(self.local_cache) >= self.max_local_cache_size:
            # Simple FIFO eviction
            oldest_keys = list(self.local_cache.keys())[:100]
            for old_key in oldest_keys:
                del self.local_cache[old_key]
        
        self.local_cache[key] = data
    
    def _ensure_table_exists(self):
        """Ensure the DynamoDB table exists (for development/testing)."""
        if not self.table:
            return
        
        try:
            # Try to describe the table
            self.table.load()
            logger.info(f"DynamoDB table {self.table_name} is available")
            
        except ClientError as e:
            if e.response['Error']['Code'] == 'ResourceNotFoundException':
                logger.warning(f"DynamoDB table {self.table_name} not found. "
                             "Please create it manually or through infrastructure.")
            else:
                logger.error(f"Error checking DynamoDB table: {str(e)}")
                self.table = None
