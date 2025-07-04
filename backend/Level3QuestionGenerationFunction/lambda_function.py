import json
import logging
import os
import random
from typing import Dict, List, Any, Optional
from datetime import datetime

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

def lambda_handler(event, context):
    """
    AWS Lambda handler for Level 3 question generation
    Generates application-level questions using RAG context and dynamic templates
    """
    try:
        logger.info(f"Level 3 Question Generation - Processing request")
        
        # Parse the request
        if isinstance(event, str):
            request_data = json.loads(event)
        else:
            request_data = event
            
        # Extract required parameters
        atom_content = request_data.get('atom_content', '')
        context = request_data.get('context', '')
        question_type = request_data.get('question_type', 'scenario')
        difficulty_level = request_data.get('difficulty_level', 'intermediate')
        industry_focus = request_data.get('industry_focus', 'general')
        include_real_world = request_data.get('include_real_world', True)
        multi_step = request_data.get('multi_step', False)
        
        logger.info(f"Generating {question_type} question for atom: {atom_content[:50]}...")
        
        # Generate the question based on type
        question_data = generate_level3_question(
            atom_content=atom_content,
            context=context,
            question_type=question_type,
            difficulty_level=difficulty_level,
            industry_focus=industry_focus,
            include_real_world=include_real_world,
            multi_step=multi_step
        )
        
        logger.info(f"Successfully generated Level 3 question of type: {question_type}")
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization'
            },
            'body': json.dumps(question_data)
        }
        
    except Exception as e:
        logger.error(f"Error in Level 3 question generation: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'error': 'Internal server error',
                'message': str(e)
            })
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
    Generate a Level 3 application question based on the provided parameters
    """
    
    # Get question template based on type
    template = get_question_template(question_type, difficulty_level, industry_focus)
    
    # Generate scenario and task
    scenario = generate_scenario(atom_content, context, question_type, industry_focus, include_real_world)
    task = generate_task(atom_content, question_type, multi_step)
    constraints = generate_constraints(question_type, difficulty_level)
    expected_output = generate_expected_output(question_type)
    
    # Generate evaluation criteria
    evaluation_criteria = generate_evaluation_criteria(question_type, difficulty_level)
    
    # Generate hints
    hints = generate_hints(atom_content, question_type)
    
    # Calculate estimated time
    estimated_time = calculate_estimated_time(question_type, difficulty_level, multi_step)
    
    # Generate sample answer outline
    sample_outline = generate_sample_outline(question_type)
    
    return {
        'question_type': question_type,
        'scenario': scenario,
        'task': task,
        'constraints': constraints,
        'expected_output': expected_output,
        'evaluation_criteria': evaluation_criteria,
        'difficulty_level': difficulty_level,
        'estimated_time_minutes': estimated_time,
        'hints': hints,
        'sample_answer_outline': sample_outline,
        'metadata': {
            'generation_method': 'template_based',
            'industry_focus': industry_focus,
            'include_real_world': include_real_world,
            'multi_step': multi_step,
            'generation_timestamp': datetime.utcnow().isoformat() + 'Z'
        }
    }

def get_question_template(question_type: str, difficulty_level: str, industry_focus: str) -> Dict[str, Any]:
    """Get question template based on type and parameters"""
    
    templates = {
        'scenario': {
            'base': "You are working as a {role} for a {industry} company. A {stakeholder} approaches you with a challenge related to {concept}.",
            'roles': ['consultant', 'analyst', 'specialist', 'advisor', 'expert'],
            'stakeholders': ['client', 'team member', 'manager', 'customer', 'colleague']
        },
        'problem_solving': {
            'base': "A {organization} is facing a complex problem that requires applying {concept} principles to find an effective solution.",
            'organizations': ['team', 'company', 'organization', 'department', 'project group']
        },
        'design': {
            'base': "You need to design a {system_type} that incorporates {concept} to meet specific requirements and constraints.",
            'system_types': ['system', 'process', 'framework', 'solution', 'approach']
        },
        'analysis': {
            'base': "You are asked to analyze a {situation_type} involving {concept} and provide insights and recommendations.",
            'situation_types': ['situation', 'case study', 'business scenario', 'technical challenge', 'market condition']
        }
    }
    
    return templates.get(question_type, templates['scenario'])

def generate_scenario(atom_content: str, context: str, question_type: str, industry_focus: str, include_real_world: bool) -> str:
    """Generate a realistic scenario for the question"""
    
    template = get_question_template(question_type, '', industry_focus)
    
    # Industry-specific contexts
    industry_contexts = {
        'tech': ['software development', 'data analysis', 'system architecture', 'cybersecurity'],
        'business': ['strategic planning', 'market analysis', 'operations management', 'customer relations'],
        'science': ['research methodology', 'data interpretation', 'experimental design', 'hypothesis testing'],
        'general': ['project management', 'problem solving', 'decision making', 'process improvement']
    }
    
    industry_context = random.choice(industry_contexts.get(industry_focus, industry_contexts['general']))
    
    if question_type == 'scenario':
        role = random.choice(template['roles'])
        stakeholder = random.choice(template['stakeholders'])
        return f"You are working as a {role} specializing in {industry_context}. A {stakeholder} approaches you with a challenge that requires applying your knowledge of '{atom_content}' to develop an effective solution."
    
    elif question_type == 'problem_solving':
        organization = random.choice(template['organizations'])
        return f"A {organization} working in {industry_context} is facing a complex problem that requires applying '{atom_content}' principles to find an effective solution."
    
    elif question_type == 'design':
        system_type = random.choice(template['system_types'])
        return f"You need to design a {system_type} for {industry_context} that incorporates '{atom_content}' to meet specific requirements and constraints."
    
    elif question_type == 'analysis':
        situation_type = random.choice(template['situation_types'])
        return f"You are asked to analyze a {situation_type} in {industry_context} involving '{atom_content}' and provide insights and recommendations."
    
    else:
        return f"Apply your knowledge of '{atom_content}' to solve a real-world challenge in {industry_context}."

def generate_task(atom_content: str, question_type: str, multi_step: bool) -> str:
    """Generate the specific task for the question"""
    
    task_templates = {
        'scenario': "Analyze the situation and provide a comprehensive solution that demonstrates your understanding of {concept}.",
        'problem_solving': "Design a step-by-step solution to address this problem effectively using {concept}.",
        'design': "Create a detailed design that incorporates {concept} and addresses all requirements.",
        'analysis': "Conduct a thorough analysis and present your findings with actionable recommendations."
    }
    
    base_task = task_templates.get(question_type, task_templates['scenario'])
    task = base_task.format(concept=atom_content)
    
    if multi_step:
        task += " Break down your approach into clear, sequential steps with rationale for each step."
    
    return task

def generate_constraints(question_type: str, difficulty_level: str) -> List[str]:
    """Generate realistic constraints for the question"""
    
    base_constraints = [
        "Consider budget and resource limitations",
        "Ensure the solution is practical and implementable",
        "Address potential risks and mitigation strategies"
    ]
    
    difficulty_constraints = {
        'beginner': ["Keep the solution simple and straightforward"],
        'intermediate': ["Balance multiple competing priorities", "Consider stakeholder perspectives"],
        'advanced': ["Account for complex interdependencies", "Optimize for long-term sustainability", "Consider regulatory and compliance requirements"]
    }
    
    constraints = base_constraints.copy()
    constraints.extend(difficulty_constraints.get(difficulty_level, difficulty_constraints['intermediate']))
    
    return constraints[:4]  # Limit to 4 constraints

def generate_expected_output(question_type: str) -> str:
    """Generate expected output description"""
    
    outputs = {
        'scenario': "A detailed analysis and solution proposal (minimum 150 words)",
        'problem_solving': "A structured problem-solving approach with clear implementation steps",
        'design': "A comprehensive design document with rationale and implementation considerations",
        'analysis': "A thorough analysis report with findings and actionable recommendations"
    }
    
    return outputs.get(question_type, outputs['scenario'])

def generate_evaluation_criteria(question_type: str, difficulty_level: str) -> List[Dict[str, Any]]:
    """Generate evaluation criteria for the question"""
    
    base_criteria = [
        {
            'name': 'Conceptual Understanding',
            'description': 'Demonstrates clear understanding of the core concept',
            'weight': 0.25,
            'max_score': 4,
            'required': True
        },
        {
            'name': 'Practical Application',
            'description': 'Effectively applies the concept to the given scenario',
            'weight': 0.30,
            'max_score': 4,
            'required': True
        }
    ]
    
    type_specific_criteria = {
        'problem_solving': {
            'name': 'Problem Analysis',
            'description': 'Identifies and analyzes the problem systematically',
            'weight': 0.20,
            'max_score': 4,
            'required': False
        },
        'design': {
            'name': 'Design Quality',
            'description': 'Creates well-structured and feasible design',
            'weight': 0.25,
            'max_score': 4,
            'required': False
        },
        'analysis': {
            'name': 'Analytical Depth',
            'description': 'Provides thorough and insightful analysis',
            'weight': 0.25,
            'max_score': 4,
            'required': False
        }
    }
    
    criteria = base_criteria.copy()
    if question_type in type_specific_criteria:
        criteria.append(type_specific_criteria[question_type])
    
    return criteria

def generate_hints(atom_content: str, question_type: str) -> List[str]:
    """Generate helpful hints for the question"""
    
    general_hints = [
        "Think about real-world applications and use cases",
        "Consider multiple stakeholders and their perspectives",
        "Break down complex problems into manageable components"
    ]
    
    type_hints = {
        'scenario': ["Focus on practical implementation steps", "Consider potential challenges and solutions"],
        'problem_solving': ["Start by clearly defining the problem", "Consider alternative approaches"],
        'design': ["Think about user needs and requirements", "Consider system architecture and components"],
        'analysis': ["Gather relevant information systematically", "Look for patterns and relationships"]
    }
    
    hints = general_hints.copy()
    hints.extend(type_hints.get(question_type, []))
    
    return hints[:3]  # Limit to 3 hints

def calculate_estimated_time(question_type: str, difficulty_level: str, multi_step: bool) -> int:
    """Calculate estimated time for completing the question"""
    
    base_times = {
        'scenario': 15,
        'problem_solving': 20,
        'design': 25,
        'analysis': 18
    }
    
    difficulty_multipliers = {
        'beginner': 0.8,
        'intermediate': 1.0,
        'advanced': 1.3
    }
    
    base_time = base_times.get(question_type, 15)
    multiplier = difficulty_multipliers.get(difficulty_level, 1.0)
    
    if multi_step:
        multiplier *= 1.2
    
    return int(base_time * multiplier)

def generate_sample_outline(question_type: str) -> str:
    """Generate a sample answer outline"""
    
    outlines = {
        'scenario': "1. Situation analysis 2. Solution approach 3. Implementation plan 4. Risk assessment",
        'problem_solving': "1. Problem definition 2. Root cause analysis 3. Solution options 4. Implementation strategy",
        'design': "1. Requirements analysis 2. Design approach 3. Architecture overview 4. Implementation considerations",
        'analysis': "1. Situation overview 2. Analysis methodology 3. Key findings 4. Recommendations"
    }
    
    return outlines.get(question_type, outlines['scenario'])
