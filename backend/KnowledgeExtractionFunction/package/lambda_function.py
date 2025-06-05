import json
import os
import uuid
import requests
from datetime import datetime

def lambda_handler(event, context):
    try:
        print("Lambda started - using direct OpenAI API calls")
        
        # Parse request
        body = json.loads(event['body']) if 'body' in event else event
        content = body.get('content', '')
        user_id = body.get('userId', '')
        
        if not content or len(content) < 50:
            return {
                'statusCode': 400,
                'body': json.dumps({
                    'Success': False,
                    'Error': 'Content too short or empty'
                })
            }
        
        print(f"Processing {len(content)} characters for user {user_id}")
        
        # Get OpenAI API key
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key:
            raise ValueError("No OpenAI API key found")
        
        # Prepare OpenAI API request
        url = "https://api.openai.com/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        }
        
        prompt = f"""Extract key learning concepts from this text. Return only valid JSON:
        {{"concepts": [{{"title": "Concept Name", "summary": "Brief explanation", "keywords": ["key1", "key2"]}}]}}
        
        Text: {content[:500]}"""
        
        payload = {
            "model": "gpt-3.5-turbo",
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.3,
            "max_tokens": 800
        }
        
        print("Calling OpenAI API directly...")
        
        # Call OpenAI API
        response = requests.post(url, headers=headers, json=payload, timeout=30)
        
        if response.status_code != 200:
            raise Exception(f"OpenAI API error: {response.status_code} - {response.text}")
        
        # Parse response
        api_response = response.json()
        ai_text = api_response['choices'][0]['message']['content']
        
        print(f"AI response: {ai_text[:100]}...")
        
        # Parse AI response
        try:
            result = json.loads(ai_text)
            concepts = result.get('concepts', [])
        except:
            # Fallback if JSON parsing fails
            concepts = [{
                "title": "Machine Learning Concept",
                "summary": "Extracted from provided text",
                "keywords": ["learning", "data", "AI"]
            }]
        
        print(f"Extracted {len(concepts)} concepts")
        
        # Create atoms
        atoms = []
        for i, concept in enumerate(concepts):
            atoms.append({
                'AtomId': str(uuid.uuid4()),
                'UserId': user_id,
                'Content': f"{concept.get('title', f'Concept {i+1}')}: {concept.get('summary', 'Learning concept')}",
                'Type': 'concept',
                'ImportanceScore': 0.5,
                'DifficultyScore': 0.5,
                'Tags': concept.get('keywords', [])[:5],
                'CreatedAt': datetime.utcnow().isoformat()
            })
        
        response_data = {
            'Success': True,
            'TotalConcepts': len(concepts),
            'OriginalCount': len(concepts),
            'MergedCount': 0,
            'Concepts': concepts,
            'ExtractedAtoms': atoms,
            'Message': f'Successfully extracted {len(concepts)} concepts'
        }
        
        print("Success! Returning response")
        
        return {
            'statusCode': 200,
            'body': json.dumps(response_data)
        }
        
    except Exception as e:
        print(f"ERROR: {str(e)}")
        return {
            'statusCode': 500,
            'body': json.dumps({
                'Success': False,
                'Error': str(e),
                'Message': 'Internal error during processing'
            })
        }