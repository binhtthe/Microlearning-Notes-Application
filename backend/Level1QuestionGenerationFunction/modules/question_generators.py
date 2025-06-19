"""
Diversified Question Generation Engine

This module implements Phase 2 of the enhancement plan:
- New question types: Why, How, Compare, Open-Ended, Code, Scenario
- Enhanced question patterns to reduce template dependency
- Domain-specific question generation strategies
- Keyword-focused question creation for better learning outcomes
"""

import random
import re
import logging
from typing import Dict, List, Optional, Tuple
from .models import (
    QuestionType, GeneratedQuestion, ContentAnalysis, 
    QuestionGenerationConfig, DOMAIN_QUESTION_PATTERNS
)

logger = logging.getLogger(__name__)


class QuestionGeneratorEngine:
    """
    Advanced question generation engine with diverse strategies.
    
    This engine generates questions using:
    1. Domain-specific patterns for better relevance
    2. Content analysis for keyword-focused questions
    3. Multiple question types including advanced formats
    4. Reduced template dependency for more natural questions
    """
    
    def __init__(self, config: Optional[QuestionGenerationConfig] = None):
        self.config = config or QuestionGenerationConfig()
        
        # Question type generators mapping
        self.generators = {
            QuestionType.MULTIPLE_CHOICE: self._generate_multiple_choice,
            QuestionType.TRUE_FALSE: self._generate_true_false,
            QuestionType.FILL_IN_BLANK: self._generate_fill_in_blank,
            QuestionType.FLASHCARD: self._generate_flashcard,
            QuestionType.MATCHING: self._generate_matching,
            QuestionType.OPEN_ENDED: self._generate_open_ended,
            QuestionType.CODE: self._generate_code,
            QuestionType.SCENARIO: self._generate_scenario
        }
        
        # Enhanced question patterns by type
        self.question_patterns = {
            'why': [
                "Why is {concept} important in {context}?",
                "Why does {concept} occur in {domain}?",
                "What makes {concept} significant for {purpose}?",
                "Why is {concept} considered {attribute}?"
            ],
            'how': [
                "How does {concept} work in {context}?",
                "How is {concept} achieved through {method}?",
                "How does {concept} affect {outcome}?",
                "How can {concept} be applied to {situation}?"
            ],
            'what': [
                "What characterizes {concept} in {context}?",
                "What defines {concept} as {attribute}?",
                "What role does {concept} play in {process}?",
                "What happens when {concept} is {action}?"
            ],
            'which': [
                "Which factor influences {concept} most?",
                "Which approach is used for {process}?",
                "Which characteristic defines {concept}?",
                "Which method enables {outcome}?"
            ],
            'compare': [
                "How does {concept1} differ from {concept2}?",
                "What distinguishes {concept1} from {concept2}?",
                "In what way is {concept1} similar to {concept2}?",
                "Which is more effective: {concept1} or {concept2}?"
            ]
        }
    
    def generate_question(self, atom_id: str, content: str, analysis: ContentAnalysis, 
                         question_type: Optional[QuestionType] = None,
                         last_question_type: Optional[str] = None) -> GeneratedQuestion:
        """
        Generate a question based on content analysis and specified type.
        
        Args:
            atom_id: Unique identifier for the atom
            content: Original content text
            analysis: Content analysis results
            question_type: Specific question type to generate
            last_question_type: Previous question type to avoid repetition
            
        Returns:
            GeneratedQuestion object
        """
        # Determine question type if not specified
        if not question_type:
            question_type = self._select_question_type(analysis, last_question_type)
        
        # Generate question using appropriate generator
        generator_func = self.generators.get(question_type, self._generate_multiple_choice)
        
        try:
            question = generator_func(atom_id, content, analysis)
            question.domain = analysis.domain
            question.keywords = analysis.keywords[:5]
            return question
        except Exception as e:
            logger.error(f"Error generating {question_type.value} question: {str(e)}")
            # Fallback to multiple choice
            return self._generate_multiple_choice(atom_id, content, analysis)
    
    def _select_question_type(self, analysis: ContentAnalysis, 
                             last_question_type: Optional[str] = None) -> QuestionType:
        """Select appropriate question type based on content analysis."""
        available_types = [
            QuestionType.MULTIPLE_CHOICE,
            QuestionType.TRUE_FALSE,
            QuestionType.FILL_IN_BLANK,
            QuestionType.FLASHCARD,
            QuestionType.MATCHING
        ]
        
        # Add advanced types based on content characteristics
        if analysis.complexity_score > 0.6:
            available_types.append(QuestionType.OPEN_ENDED)
        
        if 'code' in analysis.domain or 'programming' in analysis.domain:
            available_types.append(QuestionType.CODE)
        
        if analysis.domain in ['business', 'management', 'psychology']:
            available_types.append(QuestionType.SCENARIO)
        
        # Filter out last question type if specified
        if last_question_type:
            available_types = [qt for qt in available_types if qt.value != last_question_type]
        
        # Apply preferences from config
        if self.config.preferred_types:
            preferred = [QuestionType(t) for t in self.config.preferred_types 
                        if t in [qt.value for qt in available_types]]
            if preferred:
                available_types = preferred
        
        return random.choice(available_types)
    
    def _generate_multiple_choice(self, atom_id: str, content: str, 
                                 analysis: ContentAnalysis) -> GeneratedQuestion:
        """Generate a multiple choice question using enhanced patterns."""
        question_text, correct_answer = self._create_contextual_question(
            content, analysis, QuestionType.MULTIPLE_CHOICE.value
        )
        
        if not question_text:
            # Fallback using core concepts
            if analysis.core_concepts:
                concept = analysis.core_concepts[0]
                question_text = f"What is the main characteristic of {concept}?"
                correct_answer = self._extract_characteristic(content, concept)
            else:
                question_text = "What is the main concept discussed in this content?"
                correct_answer = analysis.keywords[0] if analysis.keywords else "concept"
        
        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.MULTIPLE_CHOICE.value,
            text=question_text,
            correct_answer=correct_answer,
            hint="Focus on the key relationships and terms in the content.",
            guidance="Choose the correct option from the list below."
        )
    
    def _generate_true_false(self, atom_id: str, content: str, 
                            analysis: ContentAnalysis) -> GeneratedQuestion:
        """Generate a true/false question."""
        question_text, correct_answer = self._create_contextual_question(
            content, analysis, QuestionType.TRUE_FALSE.value
        )
        
        if not question_text:
            # Create statement from relationships
            if analysis.relationships:
                rel = random.choice(analysis.relationships)
                question_text = f"{rel['subject']} {rel['verb']} {rel['object']}."
                correct_answer = "true"
            else:
                # Create from core concepts
                if analysis.core_concepts:
                    concept = analysis.core_concepts[0]
                    question_text = f"The content primarily discusses {concept}."
                    correct_answer = "true"
                else:
                    question_text = "This content contains factual information."
                    correct_answer = "true"
        
        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.TRUE_FALSE.value,
            text=question_text,
            correct_answer=correct_answer,
            hint="Consider the main facts presented in the content.",
            guidance="Select True or False based on the content."
        )
    
    def _generate_fill_in_blank(self, atom_id: str, content: str, 
                               analysis: ContentAnalysis) -> GeneratedQuestion:
        """Generate a fill-in-the-blank question."""
        question_text, correct_answer = self._create_contextual_question(
            content, analysis, QuestionType.FILL_IN_BLANK.value
        )
        
        if not question_text:
            # Create from relationships
            if analysis.relationships:
                rel = random.choice(analysis.relationships)
                question_text = f"{rel['subject']} {rel['verb']} ______."
                correct_answer = rel['object']
            else:
                # Create from core concepts
                if analysis.core_concepts:
                    concept = analysis.core_concepts[0]
                    question_text = f"The content describes ______ as a key concept."
                    correct_answer = concept
                else:
                    question_text = "The main topic discussed is ______."
                    correct_answer = analysis.keywords[0] if analysis.keywords else "concept"
        
        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.FILL_IN_BLANK.value,
            text=question_text,
            correct_answer=correct_answer,
            hint="Focus on key terms in the content.",
            guidance="Fill in the blank with the correct term."
        )
    
    def _generate_flashcard(self, atom_id: str, content: str, 
                           analysis: ContentAnalysis) -> GeneratedQuestion:
        """Generate a flashcard question."""
        if analysis.core_concepts:
            front = analysis.core_concepts[0]
            back = self._extract_definition(content, front)
        elif analysis.keywords:
            front = analysis.keywords[0]
            back = self._extract_context(content, front)
        else:
            front = "Main Concept"
            back = content[:100] + "..." if len(content) > 100 else content
        
        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.FLASHCARD.value,
            text=f"Define: {front}",
            correct_answer=back,
            front=front,
            back=back,
            hint="Think about the key definition or explanation.",
            guidance="Recall the definition or explanation for this term."
        )
    
    def _generate_matching(self, atom_id: str, content: str, 
                          analysis: ContentAnalysis) -> GeneratedQuestion:
        """Generate a matching question."""
        pairs = []
        
        # Create pairs from relationships
        for rel in analysis.relationships[:3]:
            if rel['subject'] and rel['object']:
                pairs.append({
                    "term": rel['subject'],
                    "description": rel['object']
                })
        
        # Add pairs from attributes
        for attr in analysis.attributes[:2]:
            if attr['entity'] and attr['attribute']:
                pairs.append({
                    "term": attr['entity'],
                    "description": attr['attribute']
                })
        
        # Ensure we have at least 2 pairs
        if len(pairs) < 2 and analysis.core_concepts:
            for concept in analysis.core_concepts[:3]:
                definition = self._extract_definition(content, concept)
                pairs.append({
                    "term": concept,
                    "description": definition
                })
        
        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.MATCHING.value,
            text="Match the terms with their correct descriptions:",
            correct_answer="All pairs matched correctly",
            pairs=pairs[:4],  # Limit to 4 pairs
            hint="Look for relationships and definitions in the content.",
            guidance="Match each term with its corresponding description."
        )
    
    def _generate_open_ended(self, atom_id: str, content: str, 
                            analysis: ContentAnalysis) -> GeneratedQuestion:
        """Generate an open-ended question."""
        if analysis.core_concepts:
            concept = analysis.core_concepts[0]
            question_patterns = [
                f"Explain the significance of {concept} in the given context.",
                f"Describe how {concept} relates to the main topic.",
                f"What are the key aspects of {concept} mentioned in the content?",
                f"How would you summarize the importance of {concept}?"
            ]
            question_text = random.choice(question_patterns)
        else:
            question_text = "Explain the main concept discussed in this content."
        
        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.OPEN_ENDED.value,
            text=question_text,
            correct_answer="A comprehensive explanation based on the content.",
            hint="Focus on key ideas and relationships.",
            guidance="Provide a brief but complete explanation."
        )
    
    def _generate_code(self, atom_id: str, content: str, 
                      analysis: ContentAnalysis) -> GeneratedQuestion:
        """Generate a code-based question."""
        content_lower = content.lower()
        
        if "python" in content_lower:
            question_text = "Write a Python function to solve the problem described in the content."
            correct_answer = "def solution(): # Implementation based on content"
        elif "javascript" in content_lower:
            question_text = "Write a JavaScript function based on the content description."
            correct_answer = "function solution() { // Implementation based on content }"
        elif "algorithm" in content_lower:
            question_text = "Describe the algorithm mentioned in the content using pseudocode."
            correct_answer = "// Pseudocode based on content description"
        else:
            # Fallback to multiple choice
            return self._generate_multiple_choice(atom_id, content, analysis)
        
        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.CODE.value,
            text=question_text,
            correct_answer=correct_answer,
            hint="Use the concepts and logic described in the content.",
            guidance="Write clean, working code that addresses the content."
        )
    
    def _generate_scenario(self, atom_id: str, content: str, 
                          analysis: ContentAnalysis) -> GeneratedQuestion:
        """Generate a scenario-based question."""
        if analysis.core_concepts:
            concept = analysis.core_concepts[0]
            scenario_patterns = [
                f"Imagine you need to apply {concept} in a real-world situation. How would you approach it?",
                f"You are tasked with implementing {concept} in your organization. What steps would you take?",
                f"A colleague asks you to explain {concept} with a practical example. What would you say?",
                f"How would you use {concept} to solve a problem in your field?"
            ]
            question_text = random.choice(scenario_patterns)
        else:
            question_text = "Describe how you would apply the concepts from this content in a practical situation."
        
        return GeneratedQuestion(
            atom_id=atom_id,
            level=1,
            question_type=QuestionType.SCENARIO.value,
            text=question_text,
            correct_answer="A practical application based on the content principles.",
            hint="Think about real-world applications.",
            guidance="Describe your approach with specific steps."
        )
    
    def _create_contextual_question(self, content: str, analysis: ContentAnalysis,
                                   question_type: str) -> Tuple[str, str]:
        """Create contextual questions using enhanced patterns."""
        # Use domain-specific patterns if available
        domain_patterns = DOMAIN_QUESTION_PATTERNS.get(analysis.domain,
                                                      DOMAIN_QUESTION_PATTERNS['general'])

        # Try to create question from relationships
        if analysis.relationships:
            rel = random.choice(analysis.relationships)
            if question_type == 'multiple_choice':
                pattern = random.choice(domain_patterns)
                question = pattern.format(
                    concept=rel['subject'],
                    context=analysis.domain,
                    domain=analysis.domain,
                    process=rel['verb'],
                    purpose=rel['object']
                )
                return question, rel['object']
            elif question_type == 'true_false':
                # Create a true statement from the relationship
                question = f"{rel['subject']} {rel['verb']} {rel['object']}."
                return question, "true"

        # Try to create from core concepts
        if analysis.core_concepts:
            concept = analysis.core_concepts[0]
            if question_type == 'multiple_choice':
                pattern = random.choice(domain_patterns)
                question = pattern.format(
                    concept=concept,
                    context=analysis.domain,
                    domain=analysis.domain,
                    process="implementation",
                    purpose="understanding"
                )
                answer = self._extract_characteristic(content, concept)
                return question, answer
            elif question_type == 'true_false':
                # Create a true statement about the concept
                question = f"The content discusses {concept} as a key concept."
                return question, "true"

        return "", ""
    
    def _extract_characteristic(self, content: str, concept: str) -> str:
        """Extract a characteristic or description for a concept."""
        # Look for descriptive words near the concept
        content_words = content.lower().split()
        concept_lower = concept.lower()
        
        for i, word in enumerate(content_words):
            if concept_lower in word:
                # Look for descriptive words nearby
                start = max(0, i - 3)
                end = min(len(content_words), i + 4)
                nearby_words = content_words[start:end]
                
                descriptive = [w for w in nearby_words if len(w) > 3 and 
                             w not in ['the', 'and', 'for', 'with', 'that', 'this']]
                if descriptive and descriptive[0] != concept_lower:
                    return descriptive[0]
        
        return concept
    
    def _extract_definition(self, content: str, term: str) -> str:
        """Extract definition or description for a term."""
        # Look for definition patterns
        patterns = [
            rf'{re.escape(term)}\s+(?:is|are|means|refers to)\s+([^.!?]+)',
            rf'{re.escape(term)}\s*:\s*([^.!?]+)',
            rf'(?:the term|the word)\s+{re.escape(term)}\s+(?:means|refers to)\s+([^.!?]+)'
        ]
        
        for pattern in patterns:
            match = re.search(pattern, content, re.IGNORECASE)
            if match:
                return match.group(1).strip()
        
        # Fallback: return context around the term
        return self._extract_context(content, term)
    
    def _extract_context(self, content: str, term: str) -> str:
        """Extract context around a term."""
        sentences = re.split(r'[.!?]+', content)
        for sentence in sentences:
            if term.lower() in sentence.lower():
                return sentence.strip()
        
        return f"Related to {term}"
