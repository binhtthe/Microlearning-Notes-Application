import os
import json
import numpy as np
from openai import OpenAI

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

def detect_language_from_atoms(atoms):
    """Detect main language from atoms (English vs Vietnamese)"""
    text = " ".join([a.get("title", "") + " " + a.get("content", "") for a in atoms])
    try:
        lang = detect(text)
        return "English" if lang.startswith("en") else "Vietnamese"
    except:
        return "Vietnamese"
def embed_atoms(atoms):
    texts = [f"{a['title']} {a['content']}" for a in atoms]
    response = client.embeddings.create(
        model="text-embedding-3-small",
        input=texts
    )
    return [embedding.embedding for embedding in response.data]

def cosine_similarity(a, b):
    a = np.array(a)
    b = np.array(b)
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

def group_atoms_by_similarity(atoms, embeddings, threshold=0.12):
    clusters = []
    used = set()

    for i, emb in enumerate(embeddings):
        if i in used:
            continue
        group = [i]
        used.add(i)
        for j in range(i + 1, len(embeddings)):
            if j in used:
                continue
            sim = cosine_similarity(emb, embeddings[j])
            if sim > (1 - threshold):
                group.append(j)
                used.add(j)
        clusters.append(group)

    grouped = [[atoms[i] for i in cluster] for cluster in clusters]
    return grouped

def collect_all_atom_ids(node):
    ids = set()
    if "atomIds" in node and isinstance(node["atomIds"], list):
        ids.update(node["atomIds"])
    for child in node.get("children", []):
        ids.update(collect_all_atom_ids(child))
    return ids

def patch_missing_atom_ids(node, available_ids):
    """Improved patching function that ensures all atoms are used"""
    if "atomIds" not in node or not isinstance(node["atomIds"], list) or not node["atomIds"]:
        # Take up to 3 available IDs for this node
        node["atomIds"] = list(available_ids)[:3]
        node.setdefault("meta", {})["patched"] = True
    
    # Recursively patch children
    for child in node.get("children", []):
        patch_missing_atom_ids(child, available_ids)

def force_include_missing_atoms(mindmap, missing_ids, all_atoms_dict):
    """Force include missing atoms by adding them to appropriate nodes"""
    if not missing_ids:
        return mindmap
    
    # Convert missing_ids to list for easier handling
    missing_list = list(missing_ids)
    
    # Find nodes that can accommodate more atoms (less than 3 atomIds)
    def find_nodes_with_space(node, path=""):
        nodes = []
        if "atomIds" in node and len(node["atomIds"]) < 3:
            nodes.append((node, path))
        for i, child in enumerate(node.get("children", [])):
            nodes.extend(find_nodes_with_space(child, f"{path}.children[{i}]"))
        return nodes
    
    available_nodes = find_nodes_with_space(mindmap)
    
    # Distribute missing atoms to available nodes
    atom_index = 0
    for node, _ in available_nodes:
        while atom_index < len(missing_list) and len(node["atomIds"]) < 3:
            node["atomIds"].append(missing_list[atom_index])
            atom_index += 1
        if atom_index >= len(missing_list):
            break
    
    # If still have missing atoms, create new nodes
    if atom_index < len(missing_list):
        remaining_atoms = missing_list[atom_index:]
        # Add remaining atoms to root node if possible
        if len(mindmap.get("atomIds", [])) < 3:
            mindmap["atomIds"].extend(remaining_atoms[:3-len(mindmap.get("atomIds", []))])
            remaining_atoms = remaining_atoms[3-len(mindmap.get("atomIds", [])):]
        
        # Create additional children if needed
        if remaining_atoms:
            for i in range(0, len(remaining_atoms), 3):
                chunk = remaining_atoms[i:i+3]
                if "children" not in mindmap:
                    mindmap["children"] = []
                mindmap["children"].append({
                    "title": f"Additional Content {i//3 + 1}",
                    "atomIds": chunk,
                    "children": [],
                    "meta": {"auto_generated": True}
                })
    
    return mindmap

def create_optimized_atom_list(atoms, max_content_length=300):
    """Create optimized atom list for prompt to avoid token limit issues"""
    atom_lines = []
    for i, atom in enumerate(atoms):
        # Truncate content if too long, but preserve meaning
        content = atom.get("content", "")
        if len(content) > max_content_length:
            # Try to find a good breaking point
            words = content.split()
            if len(words) > 50:  # If more than 50 words
                # Take first 50 words and add ellipsis
                truncated = " ".join(words[:50]) + "..."
            else:
                # Just truncate at character limit
                truncated = content[:max_content_length] + "..."
        else:
            truncated = content
            
        atom_lines.append(
            f'{i+1}. ID: {atom["id"]} | Title: "{atom.get("title", "")}" | Content: "{truncated}"'
        )
    return "\n".join(atom_lines)

def create_adaptive_prompt(atoms, atom_text, cluster_summary, root_id, all_ids):
    """Create adaptive prompt based on note length and complexity"""
    atom_count = len(atoms)
    
    # Analyze content complexity
    avg_content_length = sum(len(a.get("content", "")) for a in atoms) / atom_count
    has_long_content = any(len(a.get("content", "")) > 500 for a in atoms)
    
    # More conservative thresholds to avoid cognitive overload
    if atom_count <= 8 and avg_content_length < 150:
        # Very simple note - use basic prompt
        print(f"[DEBUG] Using SIMPLE prompt: {atom_count} atoms, avg length: {avg_content_length:.0f}")
        return create_simple_prompt(atoms, atom_text, cluster_summary, root_id, all_ids)
    elif atom_count > 20 or has_long_content or avg_content_length > 400:
        # Complex note - use optimized complex prompt
        print(f"[DEBUG] Using COMPLEX prompt: {atom_count} atoms, avg length: {avg_content_length:.0f}, long content: {has_long_content}")
        return create_complex_prompt(atoms, atom_text, cluster_summary, root_id, all_ids)
    else:
        # Medium note - use balanced prompt
        print(f"[DEBUG] Using BALANCED prompt: {atom_count} atoms, avg length: {avg_content_length:.0f}")
        return create_balanced_prompt(atoms, atom_text, cluster_summary, root_id, all_ids)

def create_simple_prompt(atoms, atom_text, cluster_summary, root_id, all_ids):
    """Simple prompt for short notes"""
    return f"""
Create a hierarchical mindmap from {len(atoms)} atoms. Return ONLY valid JSON.

REQUIREMENTS:
- Root node MUST use atom ID: "{root_id}"
- Each node must have: "title", "atomIds" (1-3 IDs), "children"
- Use ALL {len(atoms)} atom IDs exactly once
- Create 3-5 main branches from root
- Titles MUST follow the same language used in the atoms (do not translate).

ATOM LIST:
{atom_text}

CLUSTER HINTS:
{cluster_summary}

JSON FORMAT:
{{
  "title": "Main Topic",
  "atomIds": ["{root_id}"],
  "children": [
    {{
      "title": "Branch 1",
      "atomIds": ["id1", "id2"],
      "children": []
    }}
  ]
}}

CRITICAL: Include ALL {len(atoms)} atom IDs in the mindmap structure.

⚠️ IMPORTANT: Return STRICT VALID JSON ONLY. No preamble, no explanation, no markdown, no code block. Output must be a pure JSON object.
"""

def create_balanced_prompt(atoms, atom_text, cluster_summary, root_id, all_ids):
    """Balanced prompt for medium notes"""
    return f"""
📌 Create a hierarchical mindmap from {len(atoms)} atoms with good structure and semantic connections.

✅ REQUIREMENTS:
- Root node MUST use atom ID: "{root_id}"
- Each node: "title", "atomIds" (1-3 IDs), "children"
- Use ALL {len(atoms)} atom IDs exactly once
- Create 3-6 main branches with 2-3 levels depth
- Titles MUST follow the same language used in the atoms (do not translate).

🎯 QUALITY GOALS:
- Group related concepts together
- Create logical hierarchy (general → specific)
- Ensure each branch tells a coherent story
- Balance depth and breadth

ATOM LIST:
{atom_text}

CLUSTER HINTS:
{cluster_summary}

JSON FORMAT:
{{
  "title": "Main Topic",
  "atomIds": ["{root_id}"],
  "children": [
    {{
      "title": "Branch 1",
      "atomIds": ["id1", "id2"],
      "children": []
    }}
  ]
}}

⚠️ CRITICAL: Include ALL {len(atoms)} atom IDs exactly once.

⚠️ IMPORTANT: Return STRICT VALID JSON ONLY. No preamble, no explanation, no markdown, no code block. Output must be a pure JSON object.
"""

def create_complex_prompt(atoms, atom_text, cluster_summary, root_id, all_ids):
    """Optimized complex prompt for long/complex notes - concise but comprehensive"""
    return f"""
📌 Create a hierarchical mindmap from {len(atoms)} atoms. Return ONLY valid JSON.

✅ CORE REQUIREMENTS:
- Root node MUST use atom ID: "{root_id}"
- Each node: "title", "atomIds" (1-3 IDs), "children"
- Use ALL {len(atoms)} atom IDs exactly once
- Create 4-5 levels depth with 3-6 main branches
- Titles MUST follow the same language used in the atoms (do not translate).

🏗️ HIERARCHICAL STRUCTURE STRATEGY:

**Level 1 (Root):** Central theme/topic
**Level 2 (Main Branches):** 3-6 major conceptual domains
**Level 3 (Sub-domains):** Categories within each domain
**Level 4 (Specific Concepts):** Detailed concepts or principles
**Level 5 (Examples/Details):** Concrete examples, applications, facts

**1. CONCEPTUAL HIERARCHY:**
- General → Specific (abstract → concrete)
- Overview → Details → Examples
- Theory → Application → Practice

**2. SEMANTIC GROUPING:**
- Group by shared themes, concepts, or functions
- Avoid mixing unrelated topics in same branch
- Ensure each branch tells a coherent story

**3. RELATIONSHIP MAPPING:**
- Causal relationships (cause → effect)
- Process relationships (step 1 → step 2 → step 3)
- Classification relationships (category → subcategory → instance)
- Spatial relationships (region → sub-region → location)
- Temporal relationships (period → era → event)

**4. SEMANTIC COHERENCE RULES:**
- Related concepts must be grouped together
- Avoid semantic mismatches (e.g., "Văn học dân gian" under "Đa dạng sinh học")
- Ensure logical flow from abstract to concrete
- Maintain domain consistency within branches


📦 SEMANTIC CLUSTERS (use as hints):
{cluster_summary}

🧠 ATOMS TO ORGANIZE:
{atom_text}

📋 JSON FORMAT:
{{
  "title": "Main Topic",
  "atomIds": ["{root_id}"],
  "children": [
    {{
      "title": "Branch 1",
      "atomIds": ["id1", "id2"],
      "children": []
    }}
  ]
}}

⚠️ CRITICAL: Include ALL {len(atoms)} atom IDs exactly once.
⚠️ IMPORTANT: Return STRICT VALID JSON ONLY. No preamble, no explanation, no markdown, no code block.
"""

def select_root_node(atoms):
    """Intelligently select the best root node from atoms"""
    if not atoms:
        return None
    
    # If only one atom, use it as root
    if len(atoms) == 1:
        return atoms[0]["id"]
    
    # Calculate centrality scores for each atom
    centrality_scores = []
    
    for i, atom in enumerate(atoms):
        score = 0
        
        # Score based on title keywords that suggest overview/topic
        title = atom.get("title", "").lower()
        overview_keywords = [
            "tổng quan", "giới thiệu", "overview", "introduction", 
            "chung", "general", "tổng", "summary", "tóm tắt",
            "việt nam", "vietnam", "đất nước", "country", "nation"
        ]
        
        for keyword in overview_keywords:
            if keyword in title:
                score += 10
                break
        
        # Score based on content length (shorter content often = overview)
        content_length = len(atom.get("content", ""))
        if content_length < 100:
            score += 5
        elif content_length < 200:
            score += 3
        elif content_length > 500:
            score -= 2
        
        # Score based on position (first atoms often = overview)
        position_score = max(0, 10 - i)  # First atom gets 10, second gets 9, etc.
        score += position_score
        
        # Score based on semantic similarity to other atoms
        atom_text = f"{atom.get('title', '')} {atom.get('content', '')}"
        similarity_score = 0
        
        for j, other_atom in enumerate(atoms):
            if i != j:
                other_text = f"{other_atom.get('title', '')} {other_atom.get('content', '')}"
                # Simple word overlap similarity
                atom_words = set(atom_text.lower().split())
                other_words = set(other_text.lower().split())
                overlap = len(atom_words.intersection(other_words))
                similarity_score += overlap
        
        score += similarity_score * 0.1
        centrality_scores.append((score, i, atom["id"]))
    
    # Sort by score (highest first) and return the best candidate
    centrality_scores.sort(reverse=True)
    best_atom_index = centrality_scores[0][1]
    
    print(f"[DEBUG] Root node selection:")
    print(f"   - Selected: {atoms[best_atom_index]['title']} (ID: {atoms[best_atom_index]['id']})")
    print(f"   - Score: {centrality_scores[0][0]}")
    if len(centrality_scores) > 1:
        print(f"   - Runner-up: {atoms[centrality_scores[1][1]]['title']} (Score: {centrality_scores[1][0]})")
    
    return atoms[best_atom_index]["id"]

def generate_mindmap_with_retry(atoms, max_retries=2):
    """Generate mindmap with retry mechanism for complex prompts"""
    # Intelligently select root node
    root_id = select_root_node(atoms)
    all_ids = [a["id"] for a in atoms]
    all_atoms_dict = {a["id"]: a for a in atoms}

    # Create optimized atom list
    atom_text = create_optimized_atom_list(atoms)

    # Semantic clustering to assist GPT
    embeddings = embed_atoms(atoms)
    grouped_clusters = group_atoms_by_similarity(atoms, embeddings)
    cluster_summary_lines = []
    for idx, cluster in enumerate(grouped_clusters):
        ids = [a["id"] for a in cluster]
        cluster_summary_lines.append(f'Cluster {idx + 1}: {ids}')
    cluster_summary = "\n".join(cluster_summary_lines)

    # Create adaptive prompt based on note characteristics
    prompt = create_adaptive_prompt(atoms, atom_text, cluster_summary, root_id, all_ids)

    for attempt in range(max_retries + 1):
        try:
            print(f"[DEBUG] Attempt {attempt + 1}/{max_retries + 1}")
            
            # Adjust temperature based on attempt
            if attempt == 0:
                temperature = 0.2
            elif attempt == 1:
                temperature = 0.1
            else:
                temperature = 0.05  # Very low temperature for final attempt
            
            response = client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[
                    {"role": "system", "content": "You are a mindmap generator. Always use ALL provided atom IDs exactly once."},
                    {"role": "user", "content": prompt},
                ],
                temperature=temperature,
            )

            reply = response.choices[0].message.content
            print(f"[DEBUG] GPT reply length: {len(reply)} characters")

            try:
                # Try direct JSON parsing first
                mindmap = json.loads(reply)
            except json.JSONDecodeError:
                # If direct parsing fails, try to extract JSON using regex (like original code)
                print("[DEBUG] Direct JSON parsing failed, trying regex extraction...")
                import re
                match = re.search(r'(\{.*\})', reply, re.DOTALL)
                if not match:
                    raise ValueError(f"[FATAL] Cannot extract JSON from response: {reply}")
                json_str = match.group(1).strip()
                try:
                    mindmap = json.loads(json_str)
                    print("[DEBUG] Successfully extracted JSON using regex")
                except json.JSONDecodeError as e:
                    raise ValueError(f"[FATAL] Invalid JSON after regex extraction: {e}\nExtracted: {json_str}\nOriginal: {reply}")
            except Exception as e:
                raise ValueError(f"[FATAL] Unexpected error parsing JSON: {e}\n{reply}")

            # Validate and fix atom usage
            used_ids = collect_all_atom_ids(mindmap)
            missing = set(all_ids) - used_ids
            extra = used_ids - set(all_ids)
            
            print(f"[DEBUG] Attempt {attempt + 1} - Used IDs: {len(used_ids)}")
            print(f"[DEBUG] Attempt {attempt + 1} - Missing IDs: {len(missing)}")
            print(f"[DEBUG] Attempt {attempt + 1} - Extra IDs: {len(extra)}")
            
            # If there are missing atoms, try to force include them
            if missing:
                print(f"[DEBUG] Attempt {attempt + 1} - Attempting to force include {len(missing)} missing atoms")
                mindmap = force_include_missing_atoms(mindmap, missing, all_atoms_dict)
                
                # Re-validate after fixing
                used_ids = collect_all_atom_ids(mindmap)
                missing = set(all_ids) - used_ids
                extra = used_ids - set(all_ids)
                
                print(f"[DEBUG] After fixing - Used IDs: {len(used_ids)}")
                print(f"[DEBUG] After fixing - Missing IDs: {len(missing)}")
                print(f"[DEBUG] After fixing - Extra IDs: {len(extra)}")
            
            if not missing and not extra:
                print(f"[DEBUG] Success on attempt {attempt + 1}")
                mindmap["__debug_used_ids"] = list(used_ids)
                return mindmap
            else:
                print(f"[DEBUG] Attempt {attempt + 1} failed - still have mismatch")
                if attempt < max_retries:
                    print(f"[DEBUG] Retrying with lower temperature...")
                    continue
                else:
                    raise ValueError(f"[FATAL] All attempts failed. Final mismatch:\nMissing: {missing}\nExtra: {extra}")
                    
        except Exception as e:
            print(f"[DEBUG] Attempt {attempt + 1} failed with error: {e}")
            if attempt < max_retries:
                print(f"[DEBUG] Retrying...")
                continue
            else:
                raise e

def generate_mindmap(atoms):
    """Main function to generate mindmap with enhanced error handling"""
    if not atoms:
        raise ValueError("No atoms provided")

    print(f"[DEBUG] Starting mindmap generation for {len(atoms)} atoms")
    
    try:
        return generate_mindmap_with_retry(atoms)
    except Exception as e:
        print(f"[FATAL] Mindmap generation failed: {e}")
        raise e

def lambda_handler(event, context):
    print("[DEBUG] Raw event:")
    print(json.dumps(event, indent=2, ensure_ascii=False))

    try:
        # Robust extraction of body and atoms
        if isinstance(event, str):
            event = json.loads(event)

        if "body" in event:
            body = event["body"]
            if isinstance(body, str):
                body = json.loads(body)
        else:
            body = event

        atoms = body.get("atoms", [])

        if not atoms:
            return {
                "statusCode": 400,
                "body": json.dumps({"error": "Missing 'atoms' in input"})
            }

        print(f"[DEBUG] Processing {len(atoms)} atoms")
        mindmap = generate_mindmap(atoms)
        
        # Final validation
        used_ids = collect_all_atom_ids(mindmap)
        all_ids = [a["id"] for a in atoms]
        if len(used_ids) != len(all_ids):
            print(f"[WARNING] Final validation: Used {len(used_ids)} vs Expected {len(all_ids)}")
        
        return {
            "statusCode": 200,
            "body": json.dumps({"mindmap": mindmap, "atomCount": len(atoms)}, ensure_ascii=False),
            "headers": {"Content-Type": "application/json"}
        }

    except Exception as e:
        print(f"[FATAL] Lambda failed: {e}")
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }

