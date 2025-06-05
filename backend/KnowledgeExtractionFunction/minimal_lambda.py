import json
import os
import uuid
from datetime import datetime, timedelta

def lambda_handler(event, context):
    try:
        print("Lambda started successfully")
        
        # Parse request
        body = json.loads(event['body']) if 'body' in event else event
        content = body.get('content', '')
        user_id = body.get('userId', '')
        
        print(f"Processing for user: {user_id}, content length: {len(content)}")
        
        # Import OpenAI here to avoid init issues
        from openai import OpenAI
        
        client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))
        
        prompt = f"""Analyze this text and extract key learning concepts. Return valid JSON only:
        {{"concepts": [{{"title": "concept name", "summary": "explanation", "keywords": ["word1", "word2"]}}]}}
        
        Text: {content}"""
        
        print("Calling OpenAI API...")
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
            max_tokens=1000
        )
        
        print("OpenAI response received")
        
        # Parse AI response
        ai_response = response.choices[0].message.content
        result = json.loads(ai_response)
        concepts = result.get('concepts', [])
        
        print(f"Extracted {len(concepts)} concepts")
        
        # Create atoms
        atoms = []
        for concept in concepts:
            atoms.append({
                'AtomId': str(uuid.uuid4()),
                'UserId': user_id,
                'Content': f"{concept.get('title', 'Concept')}: {concept.get('summary', '')}",
                'Type': 'concept',
                'ImportanceScore': 0.5,
                'DifficultyScore': 0.5,
                'Tags': concept.get('keywords', [])[:5],
                'CreatedAt': datetime.utcnow().isoformat()
            })
        
        return {
            'statusCode': 200,
            'body': json.dumps({
                'Success': True,
                'TotalConcepts': len(concepts),
                'OriginalCount': len(concepts),
                'MergedCount': 0,
                'Concepts': concepts,
                'ExtractedAtoms': atoms,
                'Message': f'Successfully extracted {len(concepts)} concepts'
            })
        }
        
    except Exception as e:
        print(f"Error: {str(e)}")
        return {
            'statusCode': 500,
            'body': json.dumps({
                'Success': False,
                'Error': str(e),
                'Message': 'Processing failed'
            })
        }