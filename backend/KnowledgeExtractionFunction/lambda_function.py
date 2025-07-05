import json
import os
import uuid
import requests
from datetime import datetime
import re

def split_text_into_chunks(text, chunk_size=800, chunk_overlap=100):
    """Split text into overlapping chunks"""
    if len(text) <= chunk_size:
        return [text]
    
    chunks = []
    start = 0
    
    while start < len(text):
        # Calculate end position
        end = start + chunk_size
        
        # If this is not the last chunk and we can find a good break point
        if end < len(text):
            # Try to break at sentence boundary (. ! ?)
            sentence_break = text.rfind('.', start, end)
            if sentence_break == -1:
                sentence_break = text.rfind('!', start, end)
            if sentence_break == -1:
                sentence_break = text.rfind('?', start, end)
            
            # If no sentence break, try paragraph break
            if sentence_break == -1:
                paragraph_break = text.rfind('\n\n', start, end)
                if paragraph_break != -1:
                    sentence_break = paragraph_break
            
            # If no good break point, try space
            if sentence_break == -1:
                space_break = text.rfind(' ', start, end)
                if space_break != -1:
                    sentence_break = space_break
            
            # Use the break point if found, otherwise use hard cut
            if sentence_break != -1 and sentence_break > start:
                end = sentence_break + 1
        
        # Extract chunk
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        
        # Calculate next start position with overlap
        if end >= len(text):
            break
        
        # Move start position accounting for overlap
        start = max(start + 1, end - chunk_overlap)
    
    return chunks

def extract_atoms_from_chunk(chunk, api_key, chunk_index=0, full_note_context=""):
    """Extract multiple atoms from a single chunk with context-aware importance/difficulty scoring"""
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

    # Enhanced prompt with full note context for better importance/difficulty assessment
    context_info = ""
    if full_note_context and len(full_note_context) > 100:
        # Provide a summary of the full note for context
        context_info = f"""
FULL NOTE CONTEXT (for importance/difficulty assessment):
{full_note_context[:1000]}{'...' if len(full_note_context) > 1000 else ''}

"""

    prompt = f"""{context_info}Analyze this text chunk and extract specific, atomic learning units. Each atom should be a single, focused concept that can be learned independently.

When assessing importance and difficulty, consider:
- IMPORTANCE: How crucial is this concept for understanding the overall topic/subject matter in the full note?
- DIFFICULTY: How challenging would this concept be for a student to understand and master?

Return JSON only:
{{"atoms": [{{"title": "Specific Topic", "content": "Complete explanation in 1-2 sentences", "keywords": ["key1", "key2"], "importance": 0.7, "difficulty": 0.6}}]}}

Guidelines:
- Extract 3-8 atoms per text chunk
- Each atom should be atomic (single concept)
- Include definitions, examples, processes, facts, relationships
- Importance: 1.0-5.0 (1.0=trivial detail, 3.0=moderate importance, 5.0=fundamental concept)
- Difficulty: 1.0-5.0 (1.0=very easy, 3.0=moderate difficulty, 5.0=very challenging)
- Base importance/difficulty on the FULL NOTE CONTEXT, not just this chunk

Text chunk to analyze:
{chunk}"""
    
    payload = {
        "model": "gpt-3.5-turbo",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.2,
        "max_tokens": 1200
    }
    
    try:
        response = requests.post(url, headers=headers, json=payload, timeout=30)
        
        if response.status_code != 200:
            print(f"OpenAI API error for chunk {chunk_index}: {response.status_code}")
            return create_fallback_atoms(chunk, chunk_index)
        
        api_response = response.json()
        ai_text = api_response['choices'][0]['message']['content']
        
        # Clean the response text
        ai_text = ai_text.strip()
        if ai_text.startswith('```json'):
            ai_text = ai_text[7:]
        if ai_text.endswith('```'):
            ai_text = ai_text[:-3]
        ai_text = ai_text.strip()
        
        print(f"Chunk {chunk_index} AI response: {ai_text[:150]}...")
        
        # Parse AI response
        try:
            result = json.loads(ai_text)
            atoms = result.get('atoms', [])
            
            if not atoms:
                print(f"No atoms found in chunk {chunk_index}, using fallback")
                return create_fallback_atoms(chunk, chunk_index)
                
            return atoms
            
        except json.JSONDecodeError as e:
            print(f"JSON parsing error for chunk {chunk_index}: {e}")
            return create_fallback_atoms(chunk, chunk_index)
            
    except Exception as e:
        print(f"Error processing chunk {chunk_index}: {e}")
        return create_fallback_atoms(chunk, chunk_index)

def create_fallback_atoms(chunk, chunk_index):
    """Create fallback atoms when AI extraction fails"""
    # Split by sentences and create atoms
    sentences = re.split(r'[.!?]+', chunk)
    sentences = [s.strip() for s in sentences if s.strip() and len(s.strip()) > 20]
    
    atoms = []
    for i, sentence in enumerate(sentences[:5]):  # Max 5 fallback atoms
        atoms.append({
            "title": f"Learning Point {chunk_index}-{i+1}",
            "content": sentence,
            "keywords": extract_keywords(sentence),
            "importance": 3.0,
            "difficulty": 3.0
        })
    
    return atoms

def extract_keywords(text):
    """Simple keyword extraction"""
    # Remove common words and extract meaningful terms
    words = re.findall(r'\b[A-Za-z]{3,}\b', text.lower())
    common_words = {'the', 'and', 'that', 'with', 'for', 'are', 'can', 'this', 'from', 'they', 'will', 'been', 'have', 'were', 'said', 'each', 'which', 'their', 'time', 'into', 'such', 'more', 'than', 'only', 'some', 'what', 'when', 'where', 'how', 'why', 'who', 'but', 'not', 'all', 'any', 'may', 'use', 'now', 'way', 'could', 'should', 'would', 'made', 'like', 'new', 'also', 'most', 'many', 'much', 'good', 'well', 'see', 'get', 'make', 'take', 'know', 'think', 'come', 'work', 'need', 'want', 'help', 'give', 'tell', 'show', 'find', 'look', 'ask', 'turn', 'put', 'try', 'keep', 'let', 'might', 'must', 'shall', 'being', 'become', 'between', 'through', 'during', 'before', 'after', 'above', 'below', 'down', 'over', 'under', 'again', 'further', 'then', 'once'}
    
    keywords = [word for word in words if word not in common_words and len(word) > 3]
    return keywords[:5]  # Return top 5 keywords

def lambda_handler(event, context):
    try:
        print("Lambda started - using chunking and enhanced atom extraction")
        
        # Parse request
        body = json.loads(event['body']) if 'body' in event else event
        content = body.get('content', '')
        user_id = body.get('userId', '')
        note_id = body.get('noteId', f'note-{uuid.uuid4()}')
        chunk_size = body.get('chunkSize', 800)
        chunk_overlap = body.get('chunkOverlap', 100)
        
        if not content or len(content) < 50:
            return {
                'statusCode': 400,
                'body': json.dumps({
                    'Success': False,
                    'Error': 'Content too short or empty (minimum 50 characters)'
                })
            }
        
        print(f"Processing {len(content)} characters for user {user_id}")
        print(f"Using chunk size: {chunk_size}, overlap: {chunk_overlap}")
        
        # Get OpenAI API key
        api_key = os.getenv('OPENAI_API_KEY')
        if not api_key:
            raise ValueError("No OpenAI API key found")
        
        # Split content into chunks
        chunks = split_text_into_chunks(content, chunk_size, chunk_overlap)
        print(f"Split content into {len(chunks)} chunks")
        
        # Extract atoms from each chunk with full note context
        all_atoms = []
        for i, chunk in enumerate(chunks):
            print(f"Processing chunk {i+1}/{len(chunks)} ({len(chunk)} chars)")
            chunk_atoms = extract_atoms_from_chunk(chunk, api_key, i, content)
            all_atoms.extend(chunk_atoms)
        
        print(f"Extracted {len(all_atoms)} total atoms from {len(chunks)} chunks")
        
        # Convert to API format
        formatted_atoms = []
        for i, atom in enumerate(all_atoms):
            title = atom.get('title', f'Atom {i+1}')
            content = atom.get('content', 'Learning concept')
            
            formatted_atoms.append({
                'AtomId': str(uuid.uuid4()),
                'UserId': user_id,
                'NoteId': note_id,
                'Title': title,  # Separate title field
                'Content': content,  # Content without title
                'Type': 'concept',
                'ImportanceScore': max(1.0, min(5.0, float(atom.get('importance', 3.0)))),
                'DifficultyScore': max(1.0, min(5.0, float(atom.get('difficulty', 3.0)))),
                'Tags': atom.get('keywords', [])[:5],
                'CreatedAt': datetime.utcnow().isoformat()
            })
        
        # Create concepts summary for compatibility
        concepts = []
        for atom in all_atoms:
            concepts.append({
                "title": atom.get('title', 'Learning Concept'),
                "summary": atom.get('content', 'Extracted learning concept'),
                "keywords": atom.get('keywords', [])
            })
        
        response_data = {
            'Success': True,
            'TotalConcepts': len(formatted_atoms),
            'OriginalCount': len(formatted_atoms),
            'MergedCount': 0,
            'ChunksProcessed': len(chunks),
            'Concepts': concepts,
            'ExtractedAtoms': formatted_atoms,
            'Message': f'Successfully extracted {len(formatted_atoms)} atoms from {len(chunks)} chunks'
        }
        
        print("Success! Returning response")
        
        return {
            'statusCode': 200,
            'body': json.dumps(response_data)
        }
        
    except Exception as e:
        print(f"ERROR: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            'statusCode': 500,
            'body': json.dumps({
                'Success': False,
                'Error': str(e),
                'Message': 'Internal error during processing'
            })
        }