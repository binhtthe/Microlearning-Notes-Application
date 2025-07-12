#!/usr/bin/env python3
"""
Test Level 3 Question Generation with Sample Answers
"""

import sys
import os
import json

# Set OpenAI API key for testing
os.environ['OPENAI_API_KEY'] = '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'

# Add the backend directory to Python path
sys.path.append(os.path.join(os.path.dirname(__file__), 'backend', 'Level3QuestionGenerationFunction'))

try:
    from lambda_function import generate_level3_question
    print("✅ Successfully imported Level 3 functions")
except ImportError as e:
    print(f"❌ Error importing Level 3 functions: {e}")
    sys.exit(1)

def test_question_with_sample_answers():
    """Test question generation with sample answers"""
    
    print("🚀 TESTING LEVEL 3 QUESTIONS WITH SAMPLE ANSWERS")
    print("="*70)
    
    # Test with photosynthesis example
    atom_content = "Photosynthesis is the process by which plants convert light energy into chemical energy in the form of glucose."
    
    context = """
    # Plant Biology: Energy Conversion Processes

    Plants are remarkable organisms that can create their own food through a complex biochemical process.

    Photosynthesis is the process by which plants convert light energy into chemical energy in the form of glucose.

    This process occurs primarily in the leaves of plants, specifically in specialized organelles called chloroplasts. 
    Chloroplasts contain a green pigment called chlorophyll, which captures light energy from the sun.

    The photosynthesis process can be summarized in two main stages:

    ## Light-Dependent Reactions (Photo part)
    - Occur in the thylakoid membranes of chloroplasts
    - Chlorophyll absorbs light energy
    - Water molecules are split, releasing oxygen as a byproduct
    - Energy is captured in molecules called ATP and NADPH

    ## Light-Independent Reactions (Calvin Cycle - Synthesis part)
    - Occur in the stroma of chloroplasts
    - Carbon dioxide from the air is "fixed" into organic molecules
    - ATP and NADPH from the light reactions provide energy
    - Glucose is produced as the final product

    The overall equation for photosynthesis is:
    6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂

    This process is crucial for life on Earth because:
    - It produces oxygen that most organisms need to breathe
    - It forms the base of most food chains
    - It removes carbon dioxide from the atmosphere
    - It converts solar energy into chemical energy that can be stored and used

    Examples of photosynthetic organisms include green plants, algae, and some bacteria like cyanobacteria.
    """
    
    print(f"📝 Testing with:")
    print(f"   Atom: {atom_content}")
    print(f"   Context length: {len(context)} characters")
    
    try:
        # Generate question with sample answers
        question = generate_level3_question(
            atom_content=atom_content,
            context=context,
            question_type="application",
            difficulty_level="intermediate",
            industry_focus="auto",
            include_real_world=True,
            multi_step=False
        )
        
        print(f"\n🎯 GENERATED QUESTION:")
        print(f"   Question Type: {question.get('question_type')}")
        print(f"   Estimated Time: {question.get('estimated_time_minutes')} minutes")
        
        print(f"\n📖 SCENARIO:")
        print(f"   {question.get('scenario')}")
        
        print(f"\n📋 TASK:")
        print(f"   {question.get('task')}")
        
        print(f"\n💡 HINTS:")
        hints = question.get('hints', [])
        for i, hint in enumerate(hints, 1):
            print(f"   {i}. {hint}")
        
        print(f"\n📊 EVALUATION CRITERIA:")
        criteria = question.get('evaluation_criteria', [])
        for criterion in criteria:
            print(f"   • {criterion.get('name')}: {criterion.get('description')}")
        
        # Display sample answers if available
        sample_answers = question.get('sample_answers', {})
        if sample_answers:
            print(f"\n🎓 SAMPLE ANSWERS WITH SCORES:")
            print("="*50)
            
            for level, answer_data in sample_answers.items():
                score = answer_data.get('score', 'N/A')
                response = answer_data.get('response', 'No response provided')
                strengths = answer_data.get('strengths', [])
                weaknesses = answer_data.get('weaknesses', [])
                score_breakdown = answer_data.get('score_breakdown', {})
                
                print(f"\n📝 {level.upper().replace('_', ' ')} (Score: {score}/4):")
                print(f"   Response: {response}")
                
                if strengths:
                    print(f"   ✅ Strengths: {', '.join(strengths)}")
                
                if weaknesses:
                    print(f"   ❌ Weaknesses: {', '.join(weaknesses)}")
                
                if score_breakdown:
                    print(f"   📊 Score Breakdown:")
                    for criterion, score_val in score_breakdown.items():
                        print(f"      • {criterion.replace('_', ' ').title()}: {score_val}/4")
        else:
            print(f"\n⚠️  No sample answers generated")
        
        return question
        
    except Exception as e:
        print(f"❌ Error generating question: {e}")
        return None

def analyze_sample_quality(question):
    """Analyze the quality of generated sample answers"""
    
    sample_answers = question.get('sample_answers', {})
    if not sample_answers:
        print("❌ No sample answers to analyze")
        return
    
    print(f"\n📊 SAMPLE ANSWER QUALITY ANALYSIS:")
    print("="*50)
    
    expected_levels = ['excellent_answer', 'good_answer', 'basic_answer', 'poor_answer']
    expected_scores = [4, 3, 2, 1]
    
    for i, level in enumerate(expected_levels):
        if level in sample_answers:
            answer_data = sample_answers[level]
            actual_score = answer_data.get('score')
            expected_score = expected_scores[i]
            
            print(f"✅ {level.replace('_', ' ').title()}: Score {actual_score}/4 {'✅' if actual_score == expected_score else '❌'}")
            
            # Check if response is realistic (not just description)
            response = answer_data.get('response', '')
            is_realistic = len(response) > 50 and not response.startswith('A ')
            print(f"   Realistic response: {'✅' if is_realistic else '❌'}")
            
            # Check score breakdown
            score_breakdown = answer_data.get('score_breakdown', {})
            has_breakdown = len(score_breakdown) >= 4
            print(f"   Complete score breakdown: {'✅' if has_breakdown else '❌'}")
        else:
            print(f"❌ Missing: {level.replace('_', ' ').title()}")

def main():
    """Run the sample answers test"""
    
    question = test_question_with_sample_answers()
    
    if question:
        analyze_sample_quality(question)
        
        print(f"\n{'='*70}")
        print("📝 SAMPLE ANSWERS FEATURE ASSESSMENT")
        print("="*70)
        print("✅ Benefits of sample answers:")
        print("   • Helps evaluators understand scoring criteria")
        print("   • Provides examples for students")
        print("   • Enables testing of evaluation systems")
        print("   • Demonstrates expected quality levels")
        print("   • Supports training and calibration")
        
        print(f"\n🎯 Next steps:")
        print("   1. Review sample answer quality and realism")
        print("   2. Adjust prompt if needed for better samples")
        print("   3. Integrate with evaluation system")
        print("   4. Use for evaluator training")

if __name__ == "__main__":
    main()
