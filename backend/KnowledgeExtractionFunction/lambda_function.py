# AWS Lambda function for knowledge extraction using OpenAI API
# test
import json
import os
import openai
from openai import OpenAI, RateLimitError, APIError
import boto3
from datetime import datetime, timedelta
import uuid
import time
import random

def lambda_handler(event, context):
    """
    AWS Lambda handler for knowledge extraction
    """
    try:
        # Validate environment variables
        if not os.getenv('OPENAI_API_KEY'):
            return {
                'statusCode': 500,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'Success': False,
                    'Error': 'OpenAI API key not configured',
                    'Message': 'OPENAI_API_KEY environment variable is required'
                })
            }
        # Parse the request
        if 'body' in event:
            body = json.loads(event['body']) if isinstance(event['body'], str) else event['body']
        else:
            body = event
        
        # Validate required fields
        if 'content' not in body or 'userId' not in body:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                'Success': False,
                'Error': 'Missing required fields: content and userId',
                    'Message': 'Validation failed'
            })
            }
        
        # Extract and validate parameters
        content = body['content'].strip() if body['content'] else ''
        user_id = body['userId'].strip() if body['userId'] else ''
        note_id = body.get('noteId')
        chunk_size = body.get('chunkSize', 800)
        chunk_overlap = body.get('chunkOverlap', 100)
        
        # Additional validation
        if not content:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'Success': False,
                    'Error': 'Content cannot be empty',
                    'Message': 'Please provide valid text content to extract knowledge from'
                })
            }
        
        if len(content) < 50:
            return {
                'statusCode': 400,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                'body': json.dumps({
                    'Success': False,
                    'Error': 'Content too short',
                    'Message': 'Content must be at least 50 characters long for meaningful extraction'
                })
            }
        
        # Validate chunk parameters
        if chunk_size < 100 or chunk_size > 2000:
            chunk_size = 800  # Reset to default
        if chunk_overlap < 0 or chunk_overlap >= chunk_size:
            chunk_overlap = min(100, chunk_size // 8)  # Reset to safe default
        
        # Initialize the knowledge processor
        processor = KnowledgeProcessor()
        
        # Process the text
        result = processor.process_text(content, chunk_size, chunk_overlap)

        # If extraction was successful, prepare atom data (but don't save to DynamoDB yet)
        if result['success']:
            atoms = prepare_atoms_for_preview(result, user_id, note_id)
            result['extractedAtoms'] = atoms
        else:
            # Ensure we have an error message for failed extractions
            if 'error' not in result:
                result['error'] = 'Unknown extraction failure'
            if 'message' not in result:
                result['message'] = 'Failed to extract knowledge from the provided content'
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'Success': result['success'],
                'TotalConcepts': result.get('total_concepts', 0),
                'OriginalCount': result.get('original_count', 0),
                'MergedCount': result.get('merged_count', 0),
                'Concepts': result.get('concepts', []),
                'ExtractedAtoms': result.get('extractedAtoms', []),
                'Message': result.get('message', ''),
                'Warnings': result.get('warnings', []),
                'Error': result.get('error', '')
            })
        }
        
    except Exception as e:
        print(f"Error in lambda_handler: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'Success': False,
                'Error': str(e),
                'Message': 'Internal server error during knowledge extraction'
            })
        }


class KnowledgeProcessor:
    def __init__(self):
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key:
            raise ValueError("OPENAI_API_KEY environment variable is required")
        self.client = OpenAI(api_key=api_key)
        
    def chunk_text(self, text, chunk_size=800, overlap=100):
        """Divide text into chunks with overlap and size validation"""
        if not text or not text.strip():
            return []
            
        words = text.split()
        
        # If text is smaller than chunk size, return as single chunk
        if len(words) <= chunk_size:
            return [text]
            
        chunks = []
        
        for i in range(0, len(words), chunk_size - overlap):
            chunk = ' '.join(words[i:i + chunk_size])
            chunks.append(chunk)
            
            if i + chunk_size >= len(words):
                break
        
        return chunks
    
    def extract_individual_concepts(self, text, max_retries=3):
        """Extract individual knowledge concepts without grouping"""
        prompt = f"""
        Please analyze the following text and extract individual knowledge concepts.
        Each concept should be a distinct, standalone piece of knowledge.
        
        Text: {text}
        
        Respond in JSON format:
        {{
            "concepts": [
                {{
                    "title": "concept name",
                    "summary": "detailed explanation of the concept",
                    "keywords": ["keyword1", "keyword2", "keyword3"],
                    "importance": "high|medium|low",
                    "difficulty": "easy|medium|hard"
                }}
            ]
        }}
        """
        
        for attempt in range(max_retries):
            try:
                response = self.client.chat.completions.create(
                    model="gpt-3.5-turbo",
                    messages=[{"role": "user", "content": prompt}],
                    temperature=0.3,
                    max_tokens=2000
                )
                
                result = response.choices[0].message.content
                return json.loads(result)
                
            except RateLimitError as e:
                print(f"Rate limit exceeded on attempt {attempt + 1}: {e}")
                if attempt < max_retries - 1:
                    wait_time = (2 ** attempt) + random.uniform(0, 1)
                    print(f"Waiting {wait_time:.2f} seconds before retry...")
                    time.sleep(wait_time)
                else:
                    print("Max retries exceeded for rate limiting")
                    return {"concepts": [], "error": "Rate limit exceeded"}
                    
            except APIError as e:
                print(f"OpenAI API Error on attempt {attempt + 1}: {e}")
                if attempt < max_retries - 1 and e.status_code >= 500:
                    wait_time = (2 ** attempt) + random.uniform(0, 1)
                    time.sleep(wait_time)
                else:
                    return {"concepts": [], "error": f"API Error: {str(e)}"}
                    
            except json.JSONDecodeError as e:
                print(f"JSON parsing error on attempt {attempt + 1}: {e}")
                if attempt < max_retries - 1:
                    time.sleep(1)
                else:
                    return {"concepts": [], "error": "Failed to parse AI response"}
                    
            except Exception as e:
                print(f"Unexpected error on attempt {attempt + 1}: {e}")
                if attempt < max_retries - 1:
                    time.sleep(1)
                else:
                    return {"concepts": [], "error": f"Unexpected error: {str(e)}"}
        
        return {"concepts": [], "error": "All retry attempts failed"}
    
    def calculate_concept_similarity(self, concept1, concept2):
        """Calculate similarity between two concepts based on keywords and content"""
        # Get keywords and titles
        keywords1 = set([kw.lower().strip() for kw in concept1.get('keywords', [])])
        keywords2 = set([kw.lower().strip() for kw in concept2.get('keywords', [])])
        
        title1_words = set(concept1.get('title', '').lower().split())
        title2_words = set(concept2.get('title', '').lower().split())
        
        # Calculate keyword overlap
        if len(keywords1) == 0 and len(keywords2) == 0:
            keyword_similarity = 0
        else:
            keyword_overlap = len(keywords1.intersection(keywords2))
            total_keywords = len(keywords1.union(keywords2))
            keyword_similarity = keyword_overlap / total_keywords if total_keywords > 0 else 0
        
        # Calculate title word overlap
        if len(title1_words) == 0 and len(title2_words) == 0:
            title_similarity = 0
        else:
            title_overlap = len(title1_words.intersection(title2_words))
            total_title_words = len(title1_words.union(title2_words))
            title_similarity = title_overlap / total_title_words if total_title_words > 0 else 0
        
        # Weighted combination (keywords are more important)
        similarity = (keyword_similarity * 0.7) + (title_similarity * 0.3)
        return similarity
    
    def merge_similar_concepts(self, concepts, similarity_threshold=0.4):
        """Merge concepts that have overlapping knowledge"""
        if len(concepts) <= 1:
            return concepts
        
        merged_concepts = []
        used_indices = set()
        
        for i, concept1 in enumerate(concepts):
            if i in used_indices:
                continue
                
            # Find similar concepts to merge with this one
            similar_concepts = [concept1]
            group_indices = {i}
            
            for j, concept2 in enumerate(concepts[i+1:], start=i+1):
                if j in used_indices:
                    continue
                    
                similarity = self.calculate_concept_similarity(concept1, concept2)
                if similarity >= similarity_threshold:
                    similar_concepts.append(concept2)
                    group_indices.add(j)
            
            # Mark all concepts in this group as used
            used_indices.update(group_indices)
            
            # Create merged concept
            if len(similar_concepts) > 1:
                merged_concept = self.create_merged_concept(similar_concepts)
                print(f"Merged {len(similar_concepts)} similar concepts into: {merged_concept['title']}")
            else:
                merged_concept = similar_concepts[0]
            
            merged_concepts.append(merged_concept)
        
        return merged_concepts
    
    def create_merged_concept(self, concepts):
        """Create a single representative concept from multiple similar concepts"""
        # Find the concept with highest importance or longest summary as base
        importance_order = {'high': 3, 'medium': 2, 'low': 1}
        
        base_concept = max(concepts, key=lambda c: (
            importance_order.get(c.get('importance', 'medium'), 2),
            len(c.get('summary', ''))
        ))
        
        # Merge all keywords
        all_keywords = set()
        for concept in concepts:
            all_keywords.update([kw.strip() for kw in concept.get('keywords', [])])
        
        # Combine summaries intelligently
        summaries = [c.get('summary', '') for c in concepts if c.get('summary', '').strip()]
        if len(summaries) > 1:
            # Take the longest summary as base and note that it covers multiple aspects
            main_summary = max(summaries, key=len)
            merged_summary = f"{main_summary} (This concept encompasses multiple related aspects.)"
        else:
            merged_summary = summaries[0] if summaries else base_concept.get('summary', '')
        
        # Create merged concept
        merged_concept = {
            'title': base_concept.get('title', ''),
            'summary': merged_summary,
            'keywords': list(all_keywords)[:10],  # Limit to 10 most relevant keywords
            'importance': base_concept.get('importance', 'medium'),
            'difficulty': base_concept.get('difficulty', 'medium'),
            'merged_from_count': len(concepts)
        }
        
        return merged_concept
    
    def process_text(self, text, chunk_size=800, chunk_overlap=100):
        """Process the complete pipeline for atom extraction and deduplication"""
        try:
            # Step 1: Chunk the text
            chunks = self.chunk_text(text, chunk_size, chunk_overlap)
            print(f"Text divided into {len(chunks)} chunks")
            
            # Step 2: Extract concepts from each chunk
            all_concepts = []
            processing_errors = []
            
            for i, chunk in enumerate(chunks):
                print(f"Processing chunk {i+1}/{len(chunks)}")
                result = self.extract_individual_concepts(chunk)
                
                # Check for errors in chunk processing
                if 'error' in result:
                    processing_errors.append(f"Chunk {i+1}: {result['error']}")
                    continue
                
                # Add concepts from this chunk
                concepts = result.get('concepts', [])
                all_concepts.extend(concepts)
                print(f"Extracted {len(concepts)} concepts from chunk {i+1}")
            
            print(f"Total extracted concepts before deduplication: {len(all_concepts)}")
            
            # Step 3: Merge overlapping/similar concepts
            if len(all_concepts) > 1:
                deduplicated_concepts = self.merge_similar_concepts(all_concepts, similarity_threshold=0.4)
                print(f"After deduplication: {len(deduplicated_concepts)} unique concepts")
            else:
                deduplicated_concepts = all_concepts
            
            # Prepare response
            response = {
                "success": True,
                "total_concepts": len(deduplicated_concepts),
                "concepts": deduplicated_concepts,
                "original_count": len(all_concepts),
                "merged_count": len(all_concepts) - len(deduplicated_concepts),
                "message": f"Successfully extracted and processed {len(deduplicated_concepts)} unique concepts from {len(chunks)} text chunks"
            }
            
            # Add processing errors/warnings if any
            if processing_errors:
                response["warnings"] = processing_errors
                response["message"] += f" (with {len(processing_errors)} processing warnings)"
            
            return response
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "message": "Failed to extract and process concepts from text"
            }

def prepare_atoms_for_preview(extraction_result, user_id, note_id=None):
    """Prepare atom data for preview (without saving to DynamoDB)"""
    try:
        atoms = []
        
        # Process the deduplicated concepts directly
        for concept in extraction_result.get('concepts', []):
            atom_id = str(uuid.uuid4())
            now = datetime.utcnow()
            
            # Map importance and difficulty to scores
            importance_map = {'high': 0.8, 'medium': 0.5, 'low': 0.3}
            difficulty_map = {'hard': 0.8, 'medium': 0.5, 'easy': 0.2}
            
            importance_score = importance_map.get(concept.get('importance', 'medium'), 0.5)
            difficulty_score = difficulty_map.get(concept.get('difficulty', 'medium'), 0.5)
            
            # Create atom content
            content = f"{concept['title']}: {concept['summary']}"
            
            # Prepare tags (keywords + metadata)
            tags = list(concept.get('keywords', []))
            if concept.get('merged_from_count', 1) > 1:
                tags.append(f"merged-from-{concept['merged_from_count']}-concepts")
            tags.append(concept.get('importance', 'medium') + '-importance')
            tags.append(concept.get('difficulty', 'medium') + '-difficulty')
            
            # Create atom item
            atom = {
                'AtomId': atom_id,
                'UserId': user_id,
                'Content': content,
                'Type': 'concept',
                'ImportanceScore': importance_score,
                'DifficultyScore': difficulty_score,
                'CurrentInterval': 1,
                'EaseFactor': 2.5,
                'ReviewCount': 0,
                'NextReviewDate': (now.replace(hour=0, minute=0, second=0, microsecond=0) +
                                 timedelta(days=1)).isoformat(),
                'Tags': tags[:15],  # Limit tags to avoid oversized records
                'CreatedAt': now.isoformat(),
                'UpdatedAt': now.isoformat(),
                # Add extraction metadata for preview
                'OriginalTitle': concept['title'],
                'OriginalSummary': concept['summary'],
                'OriginalKeywords': concept['keywords'],
                'OriginalImportance': concept.get('importance', 'medium'),
                'OriginalDifficulty': concept.get('difficulty', 'medium')
            }
            
            # Add metadata for merged concepts
            if concept.get('merged_from_count', 1) > 1:
                atom['MergedFromCount'] = concept['merged_from_count']
            
            # Add NoteId if provided
            if note_id:
                atom['NoteId'] = note_id
            
            atoms.append(atom)
        
        return atoms
        
    except Exception as e:
        print(f"Error preparing atoms for preview: {str(e)}")
        return []
