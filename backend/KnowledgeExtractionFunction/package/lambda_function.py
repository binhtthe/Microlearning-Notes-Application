import json
import os
from openai import OpenAI
from datetime import datetime, timedelta
import uuid

def lambda_handler(event, context):
    try:
        # Parse request
        body = json.loads(event['body']) if 'body' in event else event
        
        # Validate
        if 'content' not in body or 'userId' not in body:
            return {
                'statusCode': 400,
                'body': json.dumps({'Success': False, 'Error': 'Missing fields'})
            }
        
        content = body['content']
        user_id = body['userId']
        
        if len(content) < 50:
            return {
                'statusCode': 400,
                'body': json.dumps({'Success': False, 'Error': 'Content too short'})
            }
        
        # Process with OpenAI
        client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))
        
        prompt = f"""Extract key concepts from this text. Return JSON:
        {{"concepts": [{{"title": "concept", "summary": "explanation", "keywords": ["word1"]}}]}}
        
        Text: {content}"""
        
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3
        )
        
        result = json.loads(response.choices[0].message.content)
        concepts = result.get('concepts', [])
        
        # Create atoms
        atoms = []
        for concept in concepts:
            atoms.append({
                'AtomId': str(uuid.uuid4()),
                'UserId': user_id,
                'Content': f"{concept['title']}: {concept['summary']}",
                'ImportanceScore': 0.5,
                'DifficultyScore': 0.5,
                'Tags': concept.get('keywords', [])
            })
        
        return {
            'statusCode': 200,
            'body': json.dumps({
                'Success': True,
                'TotalConcepts': len(concepts),
                'ExtractedAtoms': atoms,
                'Message': f'Extracted {len(concepts)} concepts'
            })
        }
        
    except Exception as e:
        return {
            'statusCode': 500,
            'body': json.dumps({'Success': False, 'Error': str(e)})
        }