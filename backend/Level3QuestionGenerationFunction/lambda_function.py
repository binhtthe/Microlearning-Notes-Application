import json
import logging
import random
from datetime import datetime
from typing import Dict, Any, List

# Set up logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

def lambda_handler(event, context):
    """
    AWS Lambda handler for Level 3 question generation
    """
    try:
        logger.info(f"Level 3 Question Generation Lambda triggered with event: {json.dumps(event)}")
        
        # Parse the request
        if isinstance(event, str):
            request_data = json.loads(event)
        else:
            request_data = event
        
        # Extract parameters
        atom_content = request_data.get('atom_content', '')
        context_data = request_data.get('context', '')
        question_type = request_data.get('question_type', 'application')
        difficulty_level = request_data.get('difficulty_level', 'intermediate')
        industry_focus = request_data.get('industry_focus', 'auto')
        include_real_world = request_data.get('include_real_world', True)
        multi_step = request_data.get('multi_step', False)
        
        logger.info(f"Generating Level 3 question for atom: {atom_content[:50]}...")
        
        # Generate the question
        question_data = generate_level3_question(
            atom_content=atom_content,
            context=context_data,
            question_type=question_type,
            difficulty_level=difficulty_level,
            industry_focus=industry_focus,
            include_real_world=include_real_world,
            multi_step=multi_step
        )
        
        logger.info(f"Successfully generated Level 3 question: {question_data['question_type']}")
        
        return {
            'statusCode': 200,
            'body': json.dumps(question_data),
            'headers': {
                'Content-Type': 'application/json'
            }
        }
        
    except Exception as e:
        logger.error(f"Error in Level 3 question generation: {str(e)}")
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': str(e),
                'message': 'Failed to generate Level 3 question'
            }),
            'headers': {
                'Content-Type': 'application/json'
            }
        }

def generate_level3_question(
    atom_content: str,
    context: str,
    question_type: str,
    difficulty_level: str,
    industry_focus: str,
    include_real_world: bool,
    multi_step: bool
) -> Dict[str, Any]:
    """
    Generate a Level 3 application question based on content and context.
    No templates - creates intelligent questions directly from the material.
    """
    
    logger.info(f"Generating Level 3 application question for: {atom_content[:100]}...")
    logger.info(f"Context length: {len(context)} characters")
    
    # Analyze the content and context to understand what we're working with
    content_analysis = analyze_content_and_context(atom_content, context)
    
    # Generate an intelligent, contextual question
    question_data = create_intelligent_question(atom_content, context, content_analysis)
    
    logger.info(f"Generated question type: {question_data['question_type']}")

    return question_data

def analyze_content_and_context(atom_content: str, context: str) -> Dict[str, Any]:
    """
    Analyze the atom content and surrounding context to understand the domain,
    complexity, and potential applications.
    """
    
    # Extract key information
    content_lower = atom_content.lower()
    context_lower = context.lower()
    combined_text = f"{atom_content} {context}".lower()
    
    # Determine domain
    domain = "general"
    if any(word in combined_text for word in ["species", "evolution", "organism", "biological", "genetic", "ecosystem", "cell", "molecular"]):
        domain = "biology"
    elif any(word in combined_text for word in ["algorithm", "software", "data", "system", "programming", "computer", "technology"]):
        domain = "technology"
    elif any(word in combined_text for word in ["business", "management", "strategy", "market", "organization", "finance"]):
        domain = "business"
    elif any(word in combined_text for word in ["physics", "chemistry", "mathematics", "scientific", "research", "experiment"]):
        domain = "science"
    
    # Determine if it's a process, concept, principle, or fact
    content_type = "concept"
    if "process" in content_lower or "method" in content_lower or "procedure" in content_lower:
        content_type = "process"
    elif "principle" in content_lower or "law" in content_lower or "rule" in content_lower:
        content_type = "principle"
    elif any(word in content_lower for word in ["when", "where", "what", "who", "which"]):
        content_type = "fact"
    
    # Extract key concepts and terms
    words = atom_content.split()
    key_terms = [word.strip('.,!?;:') for word in words if len(word) > 4 and word.isalpha()]
    
    # Determine complexity based on content length and vocabulary
    complexity = "intermediate"
    if len(atom_content) > 200 or len(key_terms) > 10:
        complexity = "advanced"
    elif len(atom_content) < 100 or len(key_terms) < 5:
        complexity = "basic"
    
    return {
        "domain": domain,
        "content_type": content_type,
        "key_terms": key_terms[:5],  # Top 5 key terms
        "complexity": complexity,
        "context_available": len(context) > len(atom_content) * 2,
        "word_count": len(words),
        "has_examples": "example" in context_lower or "for instance" in context_lower,
        "has_applications": "application" in context_lower or "used" in context_lower or "apply" in context_lower
    }

def create_intelligent_question(atom_content: str, context: str, analysis: Dict[str, Any]) -> Dict[str, Any]:
    """
    Create an intelligent, contextual Level 3 application question without templates.
    """
    
    domain = analysis["domain"]
    content_type = analysis["content_type"]
    key_terms = analysis["key_terms"]
    
    # Generate scenario based on domain and content
    if domain == "biology":
        scenario = create_biology_scenario(atom_content, context, analysis)
    elif domain == "technology":
        scenario = create_technology_scenario(atom_content, context, analysis)
    elif domain == "science":
        scenario = create_science_scenario(atom_content, context, analysis)
    else:
        scenario = create_general_scenario(atom_content, context, analysis)
    
    # Generate task that requires application of the concept
    task = create_application_task(atom_content, context, analysis)
    
    # Generate contextual hints
    hints = create_contextual_hints(atom_content, context, analysis)
    
    # Generate evaluation criteria
    evaluation_criteria = create_evaluation_criteria(analysis)
    
    return {
        'question_type': 'application',
        'scenario': scenario,
        'task': task,
        'constraints': [
            "Base your response on the specific concept provided",
            "Use concrete examples to illustrate your points",
            "Explain your reasoning clearly",
            "Consider real-world implications"
        ],
        'expected_output': f"A detailed response (minimum 150 words) demonstrating practical application of the concept",
        'evaluation_criteria': evaluation_criteria,
        'difficulty_level': analysis["complexity"],
        'estimated_time_minutes': 10 if analysis["complexity"] == "basic" else 15 if analysis["complexity"] == "intermediate" else 20,
        'hints': hints,
        'sample_answer_outline': f"1. Explain the concept 2. Describe the application 3. Provide specific examples 4. Discuss implications",
        'metadata': {
            'generation_method': 'intelligent_content_based',
            'domain': domain,
            'content_type': content_type,
            'key_terms': key_terms,
            'generation_timestamp': datetime.utcnow().isoformat() + 'Z'
        }
    }

def create_biology_scenario(atom_content: str, context: str, analysis: Dict[str, Any]) -> str:
    """Create a biology-specific scenario for the concept."""
    
    # Extract the main concept from atom content
    concept = atom_content.strip()
    
    # Create a realistic biological scenario
    if "evolution" in concept.lower():
        return f"You are a field biologist studying species in different environments. You've observed that {concept.lower()}. You need to explain this phenomenon to a research team and predict what might happen in a new environment you're about to study."
    elif "species" in concept.lower() or "organism" in concept.lower():
        return f"As a conservation biologist, you're working with a team to protect biodiversity. You've encountered a situation where {concept.lower()}. Your task is to apply this understanding to develop a conservation strategy."
    else:
        return f"You are a researcher investigating biological phenomena. Your current study involves understanding how {concept.lower()}. You need to explain this concept and its implications to both scientific colleagues and the general public."

def create_science_scenario(atom_content: str, context: str, analysis: Dict[str, Any]) -> str:
    """Create a general science scenario for the concept."""
    
    concept = atom_content.strip()
    return f"As a science educator and researcher, you're preparing to explain how {concept.lower()} to a diverse audience including students, fellow researchers, and policymakers. You need to demonstrate both theoretical understanding and practical applications."

def create_technology_scenario(atom_content: str, context: str, analysis: Dict[str, Any]) -> str:
    """Create a technology-specific scenario for the concept."""
    
    concept = atom_content.strip()
    return f"You are a technology consultant working with a team to solve a complex problem. Your solution needs to incorporate the principle that {concept.lower()}. You must explain how this concept applies to your technological solution."

def create_general_scenario(atom_content: str, context: str, analysis: Dict[str, Any]) -> str:
    """Create a general scenario for any concept."""
    
    concept = atom_content.strip()
    return f"You are an expert consultant who needs to apply the principle that {concept.lower()} to solve a real-world challenge. Your client needs both a clear explanation of the concept and a practical demonstration of how it applies to their situation."

def create_application_task(atom_content: str, context: str, analysis: Dict[str, Any]) -> str:
    """Create a task that requires practical application of the concept."""
    
    domain = analysis["domain"]
    concept = atom_content.strip()
    
    if domain == "biology":
        return f"Explain how '{concept}' works in practice and provide three specific examples from different biological contexts. Then, predict how this principle might apply to a new situation and explain your reasoning."
    elif domain == "science":
        return f"Demonstrate your understanding of '{concept}' by: (1) explaining the underlying mechanism, (2) providing real-world examples, (3) predicting outcomes in a new scenario, and (4) discussing the broader implications."
    else:
        return f"Apply the concept '{concept}' to solve a practical problem by: (1) explaining how the concept works, (2) identifying where it applies, (3) providing specific examples, and (4) discussing potential challenges and solutions."

def create_contextual_hints(atom_content: str, context: str, analysis: Dict[str, Any]) -> List[str]:
    """Create hints based on the actual content and context."""
    
    hints = []
    domain = analysis["domain"]
    key_terms = analysis["key_terms"]
    
    # Add domain-specific hints
    if domain == "biology":
        hints.append("Think about how this concept applies across different species and environments")
        hints.append("Consider both the mechanisms and the evolutionary advantages")
    elif domain == "science":
        hints.append("Consider both the theoretical principles and observable evidence")
        hints.append("Think about how this concept connects to other scientific principles")
    else:
        hints.append("Consider both the underlying principles and practical applications")
        hints.append("Think about real-world examples you might have encountered")
    
    # Add content-specific hints
    if key_terms:
        hints.append(f"Pay special attention to key terms like: {', '.join(key_terms[:3])}")
    
    if analysis["has_examples"]:
        hints.append("Use the examples from the context to support your explanation")
    
    return hints

def create_evaluation_criteria(analysis: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Create evaluation criteria based on content analysis."""
    
    criteria = [
        {
            "name": "Conceptual Understanding",
            "description": "Demonstrates clear understanding of the core concept",
            "weight": 0.3,
            "max_score": 4,
            "required": True
        },
        {
            "name": "Practical Application",
            "description": "Effectively applies the concept to real-world scenarios",
            "weight": 0.3,
            "max_score": 4,
            "required": True
        },
        {
            "name": "Examples and Evidence",
            "description": "Provides relevant, specific examples to support explanations",
            "weight": 0.2,
            "max_score": 4,
            "required": True
        },
        {
            "name": "Reasoning and Analysis",
            "description": "Shows clear logical reasoning and analytical thinking",
            "weight": 0.2,
            "max_score": 4,
            "required": True
        }
    ]
    
    return criteria

# Old template-based functions removed - now using intelligent content-driven approach
# All question generation is now handled by the intelligent functions above
