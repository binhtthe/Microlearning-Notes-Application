import os
import json
import numpy as np
from openai import OpenAI

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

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

def patch_missing_atom_ids(node):
    if "atomIds" not in node or not isinstance(node["atomIds"], list) or not node["atomIds"]:
        fallback_ids = []
        def collect_from_children(n):
            for child in n.get("children", []):
                if "atomIds" in child and isinstance(child["atomIds"], list):
                    fallback_ids.extend(child["atomIds"])
                collect_from_children(child)
        collect_from_children(node)
        node["atomIds"] = fallback_ids[:3]
        node.setdefault("meta", {})["patched"] = True
    for child in node.get("children", []):
        patch_missing_atom_ids(child)

def generate_mindmap(atoms):
    if not atoms:
        raise ValueError("No atoms provided")

    root_id = atoms[0]["id"]
    all_ids = [a["id"] for a in atoms]

    atom_lines = []
    for atom in atoms:
        atom_lines.append(
            f'(ID: {atom["id"]}) Title: "{atom.get("title", "")}" Content: "{atom.get("content", "")}"'
        )
    atom_text = "\n".join(atom_lines)

    # Semantic clustering to assist GPT
    embeddings = embed_atoms(atoms)
    grouped_clusters = group_atoms_by_similarity(atoms, embeddings)
    cluster_summary_lines = []
    for idx, cluster in enumerate(grouped_clusters):
        ids = [a["id"] for a in cluster]
        cluster_summary_lines.append(f'Cluster {idx + 1}: {ids}')
    cluster_summary = "\n".join(cluster_summary_lines)

    prompt = f"""
📌 You are given a list of atoms extracted from an academic note. Each atom represents a concise fact, idea, or concept.

Your task is to organize these atoms into a **hierarchical mindmap**, represented as a STRICT VALID JSON object.

---

✅ MINDMAP STRUCTURE REQUIREMENTS:

- The root node must have:
  - "title": a unique, meaningful summary of the whole topic
  - "atomIds": ["{root_id}"] — the first atom in the list MUST be used as root
  - "children": 3–6 major branches

- Each node must have:
  - "title": short, clear, in the same language as the atoms
  - "atomIds": a list of 1–3 atom IDs (❗no empty or missing atomIds)
  - "children": sub-nodes (can be empty)

---

🌐 LANGUAGE RULES:

- All titles must be in the same language as the atoms (usually Vietnamese)
- DO NOT invent or translate to English unless those terms appear **exactly** in the original atoms

---

📦 You are also provided with **semantic clusters** of atom IDs (below). These clusters are grouped based on content similarity — use them as **hints** to structure your mindmap meaningfully.

- A cluster does NOT have to map 1-to-1 to a branch, but it should inspire how you organize concepts.

{cluster_summary}

---

🎯 ENHANCED MINDMAP GENERATION STRATEGY:

**1. HIERARCHICAL DEPTH OPTIMIZATION:**
- Create a MINIMUM of 4-5 levels of depth when possible
- Each level should represent a different conceptual layer:
  - Level 1: Root (overarching theme)
  - Level 2: Major conceptual domains (3-5 branches)
  - Level 3: Sub-domains or categories within each domain
  - Level 4: Specific concepts or principles
  - Level 5: Concrete examples, applications, or detailed facts

**2. SEMANTIC CONNECTION BUILDING:**
- Group atoms based on MULTIPLE criteria simultaneously:
  - Conceptual similarity (shared ideas or themes)
  - Functional relationships (cause-effect, process-steps)
  - Hierarchical relationships (general-specific, abstract-concrete)
  - Temporal or sequential relationships
  - Spatial or structural relationships

**3. CROSS-LAYER CONNECTIONS:**
- Create nodes that bridge different conceptual layers
- Use intermediate nodes to show how concepts flow between levels
- Ensure each level builds upon and connects to the previous level
- Create "bridge" nodes that show relationships between seemingly unrelated concepts

**4. COGNITIVE LOAD OPTIMIZATION:**
- Each node should contain 1-3 atomIds maximum for clarity
- Balance depth with breadth - don't create too many branches at any level
- Use meaningful, specific titles that clearly differentiate concepts
- Avoid generic titles like "Overview", "Introduction", "General"

**5. CONCEPTUAL COHERENCE:**
- Each branch should tell a coherent "story" or represent a clear theme
- Related concepts should be grouped together even if they appear in different parts of the original content
- Create logical progression from abstract to concrete, general to specific

**6. RELATIONSHIP MAPPING:**
- Identify and group atoms that have:
  - Causal relationships (cause → effect)
  - Process relationships (step 1 → step 2 → step 3)
  - Classification relationships (category → subcategory → instance)
  - Comparison relationships (similar vs different)
  - Application relationships (principle → application → example)

⚠️ WARNING:
- Every atomId must appear **exactly once**
- No atom should be skipped or repeated
- All nodes must have at least one valid atomId. This includes all grouping or intermediate nodes.

---
📊 You are provided with a total of {len(all_ids)} atoms.
You MUST use each atomId exactly once and list them under `atomIds` fields only.


### 🧠 LIST OF ATOMS:
{atom_text}

### 📋 REQUIRED JSON FORMAT:
{{
  "title": "...",
  "atomIds": ["..."],
  "children": [ ... ]
}}

- JSON object with:
  - title
  - atomIds
  - children

After generating the tree, include a top-level key:
"__debug_used_ids": [flat list of all used atomIds]

Return ONLY valid JSON (no markdown, no explanation, no code block).
"""

    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": "You are a mindmap-generating engine."},
            {"role": "user", "content": prompt},
        ],
        temperature=0.3,
    )

    reply = response.choices[0].message.content
    print("[DEBUG] GPT reply:", reply)

    try:
        mindmap = json.loads(reply)
    except Exception as e:
        raise ValueError(f"[FATAL] Invalid JSON from GPT: {e}\n{reply}")

    # Patch missing atomIds
    patch_missing_atom_ids(mindmap)

    used_ids = collect_all_atom_ids(mindmap)
    missing = set(all_ids) - used_ids
    extra = used_ids - set(all_ids)
    if missing or extra:
        raise ValueError(f"[FATAL] Mismatch atomIds:\nMissing: {missing}\nExtra: {extra}")

    mindmap["__debug_used_ids"] = list(used_ids)
    return mindmap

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

        mindmap = generate_mindmap(atoms)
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

