# AWS Lambda function for knowledge extraction using OpenAI API
# test
import json
import os
import openai
from openai import OpenAI
import boto3
from datetime import datetime, timedelta
import uuid

def lambda_handler(event, context):
    """
    AWS Lambda handler for knowledge extraction
    """
    try:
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
                    'success': False,
                    'error': 'Missing required fields: content and userId'
                })
            }
        
        # Extract parameters
        content = body['content']
        user_id = body['userId']
        note_id = body.get('noteId')
        chunk_size = body.get('chunkSize', 800)
        chunk_overlap = body.get('chunkOverlap', 100)
        
        # Initialize the knowledge processor
        processor = KnowledgeProcessor()
        
        # Process the text
        result = processor.process_text(content, chunk_size, chunk_overlap)

        # If extraction was successful, prepare atom data (but don't save to DynamoDB yet)
        if result['success']:
            atoms = prepare_atoms_for_preview(result, user_id, note_id)
            result['extractedAtoms'] = atoms
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps(result)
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
                'success': False,
                'error': str(e),
                'message': 'Internal server error during knowledge extraction'
            })
        }


class KnowledgeProcessor:
    def __init__(self):
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key:
            raise ValueError("OPENAI_API_KEY environment variable is required")
        self.client = OpenAI(api_key=api_key)
        
    def chunk_text(self, text, chunk_size=800, overlap=100):
        """Divide text into chunks with overlap"""
        words = text.split()
        chunks = []
        
        for i in range(0, len(words), chunk_size - overlap):
            chunk = ' '.join(words[i:i + chunk_size])
            chunks.append(chunk)
            
            if i + chunk_size >= len(words):
                break
        
        return chunks
    
    def extract_and_group_knowledge(self, text):
        """Use OpenAI to extract and group knowledge in one call"""
        prompt = f"""
        Please analyze the following text and:
        1. Extract the main knowledge concepts
        2. Group related concepts together
        3. Name each group
        
        Text: {text}
        
        Respond in JSON format:
        {{
            "groups": {{
                "Group Name 1": [
                    {{
                        "title": "concept name",
                        "summary": "brief summary",
                        "keywords": ["keyword1", "keyword2"]
                    }}
                ],
                "Group Name 2": [
                    {{
                        "title": "another concept name",
                        "summary": "brief summary",
                        "keywords": ["keyword3", "keyword4"]
                    }}
                ]
            }}
        }}
        """
        
        try:
            response = self.client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3
            )
            
            result = response.choices[0].message.content
            return json.loads(result)
        except Exception as e:
            print(f"OpenAI API Error: {e}")
            return {"groups": {}}
    
    def process_text(self, text, chunk_size=800, chunk_overlap=100):
        """Process the complete pipeline"""
        try:
            # Step 1: Chunk the text
            chunks = self.chunk_text(text, chunk_size, chunk_overlap)
            print(f"Text divided into {len(chunks)} chunks")
            
            # Step 2: Process each chunk
            all_groups = {}
            total_concepts = 0
            
            for i, chunk in enumerate(chunks):
                print(f"Processing chunk {i+1}/{len(chunks)}")
                result = self.extract_and_group_knowledge(chunk)
                
                # Merge groups from chunk into total result
                for group_name, concepts in result.get('groups', {}).items():
                    # Add chunk number to group name to avoid conflicts
                    unique_group_name = f"{group_name} (Part {i+1})"
                    all_groups[unique_group_name] = concepts
                    total_concepts += len(concepts)
            
            print(f"Extracted {total_concepts} concepts")
            
            return {
                "success": True,
                "total_concepts": total_concepts,
                "total_groups": len(all_groups),
                "groups": all_groups,
                "message": f"Successfully extracted {total_concepts} concepts from {len(chunks)} text chunks"
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "message": "Failed to extract knowledge from text"
            }

def prepare_atoms_for_preview(extraction_result, user_id, note_id=None):
    """Prepare atom data for preview (without saving to DynamoDB)"""
    try:
        atoms = []

        for group_name, concepts in extraction_result.get('groups', {}).items():
            for concept in concepts:
                atom_id = str(uuid.uuid4())
                now = datetime.utcnow()

                # Create atom item (but don't save to DynamoDB)
                atom = {
                    'AtomId': atom_id,
                    'UserId': user_id,
                    'Content': f"{concept['title']}: {concept['summary']}",
                    'Type': 'concept',
                    'ImportanceScore': 0.5,
                    'DifficultyScore': 0.5,
                    'CurrentInterval': 1,
                    'EaseFactor': 2.5,
                    'ReviewCount': 0,
                    'NextReviewDate': (now.replace(hour=0, minute=0, second=0, microsecond=0) +
                                     timedelta(days=1)).isoformat(),
                    'Tags': concept['keywords'] + [group_name],
                    'CreatedAt': now.isoformat(),
                    'UpdatedAt': now.isoformat(),
                    # Add extraction metadata for preview
                    'OriginalTitle': concept['title'],
                    'OriginalSummary': concept['summary'],
                    'OriginalKeywords': concept['keywords'],
                    'GroupName': group_name
                }

                # Add NoteId if provided
                if note_id:
                    atom['NoteId'] = note_id

                # Add to preview list (NOT saved to DynamoDB)
                atoms.append(atom)

        return atoms

    except Exception as e:
        print(f"Error preparing atoms for preview: {str(e)}")
        return []
