#!/usr/bin/env python3
"""
Test Level 3 Question Quality
Let's test and improve question generation together
"""

import sys
import os
import json

# Set OpenAI API key for testing (remove spaces)
os.environ['OPENAI_API_KEY'] = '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'

# Add the backend directory to Python path
sys.path.append(os.path.join(os.path.dirname(__file__), 'backend', 'Level3QuestionGenerationFunction'))

try:
    from lambda_function import generate_level3_question
    print("✅ Successfully imported Level 3 functions")
except ImportError as e:
    print(f"❌ Error importing Level 3 functions: {e}")
    sys.exit(1)

def test_case_1_photosynthesis():
    """Test Case 1: Biology - Photosynthesis"""
    print("\n" + "="*60)
    print("🧪 TEST CASE 1: BIOLOGY - PHOTOSYNTHESIS")
    print("="*60)
    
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
    
    print(f"📝 Atom Content:")
    print(f"   {atom_content}")
    print(f"\n📚 Context Length: {len(context)} characters")
    print(f"   Contains examples: {'✅' if 'example' in context.lower() else '❌'}")
    print(f"   Contains process details: {'✅' if 'process' in context.lower() else '❌'}")
    
    # Generate the question
    try:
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
        print(f"   Domain: {question.get('metadata', {}).get('domain')}")
        print(f"   Complexity: {question.get('difficulty_level')}")
        
        print(f"\n📖 SCENARIO:")
        print(f"   {question.get('scenario', 'No scenario generated')}")
        
        print(f"\n📋 TASK:")
        print(f"   {question.get('task', 'No task generated')}")
        
        print(f"\n💡 HINTS:")
        hints = question.get('hints', [])
        for i, hint in enumerate(hints, 1):
            print(f"   {i}. {hint}")
        
        print(f"\n📊 EVALUATION CRITERIA:")
        criteria = question.get('evaluation_criteria', [])
        for criterion in criteria:
            print(f"   • {criterion.get('name', 'Unknown')}: {criterion.get('description', 'No description')}")
        
        print(f"\n⏱️  Estimated Time: {question.get('estimated_time_minutes', 0)} minutes")
        
        return question
        
    except Exception as e:
        print(f"❌ Error generating question: {e}")
        return None

def test_case_2_machine_learning():
    """Test Case 2: Technology - Machine Learning"""
    print("\n" + "="*60)
    print("🧪 TEST CASE 2: TECHNOLOGY - MACHINE LEARNING")
    print("="*60)
    
    atom_content = "Machine learning algorithms learn patterns from data without being explicitly programmed for each specific task."
    
    context = """
    # Artificial Intelligence: Machine Learning Fundamentals

    Artificial Intelligence has revolutionized how computers can solve complex problems. One of the most powerful 
    approaches within AI is machine learning.

    Machine learning algorithms learn patterns from data without being explicitly programmed for each specific task.

    This represents a fundamental shift from traditional programming, where developers write explicit instructions 
    for every possible scenario. Instead, machine learning systems improve their performance through experience.

    ## Types of Machine Learning

    ### Supervised Learning
    - Algorithms learn from labeled training data
    - Examples: email spam detection, image recognition, medical diagnosis
    - Common algorithms: Decision Trees, Random Forest, Support Vector Machines, Neural Networks

    ### Unsupervised Learning  
    - Algorithms find hidden patterns in data without labels
    - Examples: customer segmentation, anomaly detection, data compression
    - Common algorithms: K-means clustering, Principal Component Analysis, Association Rules

    ### Reinforcement Learning
    - Algorithms learn through trial and error with rewards and penalties
    - Examples: game playing (AlphaGo), autonomous vehicles, recommendation systems
    - The system learns optimal actions through interaction with an environment

    ## Real-World Applications

    Machine learning is used in:
    - **Healthcare**: Diagnosing diseases from medical images, drug discovery
    - **Finance**: Fraud detection, algorithmic trading, credit scoring
    - **Technology**: Search engines, voice assistants, language translation
    - **Transportation**: Self-driving cars, route optimization
    - **Entertainment**: Movie recommendations, content personalization

    ## Key Advantages
    - Can handle complex patterns that are difficult to program manually
    - Improves performance as more data becomes available
    - Can adapt to new situations and data
    - Scales to process massive datasets

    The power of machine learning lies in its ability to discover insights and make predictions 
    from data that would be impossible for humans to process manually.
    """
    
    print(f"📝 Atom Content:")
    print(f"   {atom_content}")
    print(f"\n📚 Context Length: {len(context)} characters")
    print(f"   Contains examples: {'✅' if 'example' in context.lower() else '❌'}")
    print(f"   Contains applications: {'✅' if 'application' in context.lower() else '❌'}")
    
    # Generate the question
    try:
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
        print(f"   Domain: {question.get('metadata', {}).get('domain')}")
        print(f"   Complexity: {question.get('difficulty_level')}")
        
        print(f"\n📖 SCENARIO:")
        print(f"   {question.get('scenario', 'No scenario generated')}")
        
        print(f"\n📋 TASK:")
        print(f"   {question.get('task', 'No task generated')}")
        
        print(f"\n💡 HINTS:")
        hints = question.get('hints', [])
        for i, hint in enumerate(hints, 1):
            print(f"   {i}. {hint}")
        
        print(f"\n📊 EVALUATION CRITERIA:")
        criteria = question.get('evaluation_criteria', [])
        for criterion in criteria:
            print(f"   • {criterion.get('name', 'Unknown')}: {criterion.get('description', 'No description')}")
        
        return question
        
    except Exception as e:
        print(f"❌ Error generating question: {e}")
        return None

def test_case_3_economics():
    """Test Case 3: Economics - Supply and Demand"""
    print("\n" + "="*60)
    print("🧪 TEST CASE 3: ECONOMICS - SUPPLY AND DEMAND")
    print("="*60)
    
    atom_content = "The law of supply and demand states that the price of a good is determined by the relationship between its availability and consumer desire for it."
    
    context = """
    # Economics Fundamentals: Market Mechanisms

    Markets are complex systems where buyers and sellers interact to exchange goods and services. 
    The fundamental force that drives these interactions is the relationship between supply and demand.

    The law of supply and demand states that the price of a good is determined by the relationship between its availability and consumer desire for it.

    ## Supply
    Supply refers to the quantity of a product or service that producers are willing and able to offer at various prices.
    - **Law of Supply**: As price increases, quantity supplied generally increases
    - **Supply Curve**: Typically slopes upward (higher price = more supply)
    - **Factors affecting supply**: Production costs, technology, number of sellers, government regulations

    ## Demand  
    Demand refers to the quantity of a product or service that consumers are willing and able to purchase at various prices.
    - **Law of Demand**: As price increases, quantity demanded generally decreases
    - **Demand Curve**: Typically slopes downward (higher price = less demand)
    - **Factors affecting demand**: Consumer income, preferences, population, price of substitutes

    ## Market Equilibrium
    The point where supply and demand curves intersect determines:
    - **Equilibrium Price**: The price at which quantity supplied equals quantity demanded
    - **Equilibrium Quantity**: The amount of goods sold at equilibrium price

    ## Real-World Examples

    ### Housing Market
    - High demand + Low supply = Rising house prices
    - Economic recession = Decreased demand = Lower prices

    ### Concert Tickets
    - Popular artist + Limited venue capacity = High prices
    - Less popular artist + Large venue = Lower prices

    ### Gasoline Prices
    - Supply disruptions (refinery issues) = Higher prices
    - Decreased driving (pandemic) = Lower demand = Lower prices

    ### Technology Products
    - New iPhone release = High demand + Limited initial supply = Premium pricing
    - Older models = Decreased demand = Price reductions

    Understanding supply and demand helps explain price fluctuations in everything from stocks 
    to groceries to labor markets.
    """
    
    print(f"📝 Atom Content:")
    print(f"   {atom_content}")
    print(f"\n📚 Context Length: {len(context)} characters")
    print(f"   Contains examples: {'✅' if 'example' in context.lower() else '❌'}")
    print(f"   Contains real-world cases: {'✅' if 'real-world' in context.lower() else '❌'}")
    
    # Generate the question
    try:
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
        print(f"   Domain: {question.get('metadata', {}).get('domain')}")
        print(f"   Complexity: {question.get('difficulty_level')}")
        
        print(f"\n📖 SCENARIO:")
        print(f"   {question.get('scenario', 'No scenario generated')}")
        
        print(f"\n📋 TASK:")
        print(f"   {question.get('task', 'No task generated')}")
        
        print(f"\n💡 HINTS:")
        hints = question.get('hints', [])
        for i, hint in enumerate(hints, 1):
            print(f"   {i}. {hint}")
        
        return question
        
    except Exception as e:
        print(f"❌ Error generating question: {e}")
        return None

def main():
    """Run all test cases"""
    print("🚀 LEVEL 3 QUESTION QUALITY TESTING")
    print("Let's test and improve question generation together!")
    print("="*60)
    
    # Test Case 1: Biology
    q1 = test_case_1_photosynthesis()
    
    # Test Case 2: Technology  
    q2 = test_case_2_machine_learning()
    
    # Test Case 3: Economics
    q3 = test_case_3_economics()
    
    print("\n" + "="*60)
    print("📊 TESTING COMPLETE - READY FOR REVIEW")
    print("="*60)
    print("Please review the generated questions above and let me know:")
    print("1. What aspects work well?")
    print("2. What needs improvement?")
    print("3. How should we adjust the prompts/logic?")
    print("4. Are the scenarios realistic and engaging?")
    print("5. Are the tasks appropriate for Level 3 (application level)?")

if __name__ == "__main__":
    main()
