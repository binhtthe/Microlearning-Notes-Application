#!/usr/bin/env python3
"""
Debug script to identify and fix the Internal Server Error in Level3EvaluationFunction
"""

import json
import os
import sys
import traceback
from datetime import datetime

# Set OpenAI API key for testing
os.environ['OPENAI_API_KEY'] = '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'

# Import the lambda function
try:
    from lambda_function import lambda_handler
    print("✅ Successfully imported lambda_handler")
except ImportError as e:
    print(f"❌ Failed to import lambda_handler: {e}")
    sys.exit(1)

def create_production_like_event():
    """Create an event that matches the production request format"""
    return {
        'body': json.dumps({
            'questionData': {
                'scenario': 'You are an energy systems engineer tasked with designing a large-scale energy storage solution for a renewable energy grid.',
                'primaryQuestion': 'Design a comprehensive lithium-ion energy storage system for a 100MW solar farm. Consider technical specifications, safety measures, grid integration, and economic factors.',
                'task': 'Design a comprehensive lithium-ion energy storage system for a 100MW solar farm. Consider technical specifications, safety measures, grid integration, and economic factors.',
                'hints': [
                    'Consider battery chemistry and cell configuration',
                    'Think about thermal management systems',
                    'Address grid synchronization requirements',
                    'Evaluate economic viability and ROI'
                ],
                'difficultyLevel': 'intermediate',
                'expectedAnswer': 'A comprehensive design should include battery specifications, power conversion systems, thermal management, safety systems, and grid integration components.',
                'keyConcepts': [
                    'lithium-ion batteries',
                    'energy storage',
                    'grid integration',
                    'power conversion',
                    'thermal management',
                    'safety systems'
                ]
            },
            'userResponse': '''For a 100MW solar farm energy storage system, I would design a comprehensive lithium-ion battery system with the following components:

**Battery System Design:**
- Battery Chemistry: LiFePO4 (Lithium Iron Phosphate) for safety and longevity
- System Capacity: 400MWh (4-hour discharge duration)
- Configuration: Modular design with 20MW/80MWh containers
- Cell Configuration: 3.2V cells in series-parallel arrangement

**Power Conversion System:**
- Bidirectional inverters rated at 100MW total capacity
- Grid-tie inverters with 98.5% efficiency
- Power factor correction capabilities
- Harmonic filtering to meet grid codes

**Thermal Management:**
- Liquid cooling system with glycol-based coolant
- Temperature monitoring at cell and module level
- HVAC systems for container climate control
- Target operating temperature: 15-35°C

**Safety Systems:**
- Fire suppression system (clean agent or water mist)
- Gas detection for thermal runaway
- Emergency shutdown systems
- Arc fault detection and protection

**Grid Integration:**
- Step-up transformers (480V to 34.5kV)
- Grid synchronization equipment
- SCADA system for remote monitoring
- Compliance with IEEE 1547 standards

**Economic Considerations:**
- Estimated CAPEX: $400-500/kWh
- 20-year system life with 80% capacity retention
- Revenue streams: energy arbitrage, frequency regulation, capacity payments
- Projected ROI: 8-12% depending on market conditions

**Control System:**
- Advanced battery management system (BMS)
- Energy management system (EMS) for optimization
- Predictive maintenance algorithms
- Integration with solar farm SCADA''',
            'atomContent': 'Energy storage systems are critical components of modern renewable energy infrastructure. They enable grid stability, load balancing, and maximize the utilization of intermittent renewable sources like solar and wind power.',
            'context': 'This is a Level 3 technical evaluation focusing on comprehensive system design and engineering analysis.'
        })
    }

def debug_lambda_execution():
    """Debug the lambda function execution step by step"""
    print("\n🔍 DEBUGGING LEVEL3EVALUATIONFUNCTION INTERNAL SERVER ERROR")
    print("="*80)
    
    # Create production-like event
    event = create_production_like_event()
    print(f"📝 Created test event with {len(json.dumps(event))} characters")
    
    # Test basic event parsing
    try:
        print("\n1️⃣ Testing Event Parsing...")
        request_data = json.loads(event['body'])
        question_data = request_data.get('questionData', {})
        user_response = request_data.get('userResponse', '')
        
        print(f"   ✅ Event parsed successfully")
        print(f"   📊 User response length: {len(user_response)} characters")
        print(f"   🎯 Difficulty level: {question_data.get('difficultyLevel', 'N/A')}")
        print(f"   🔑 Key concepts: {len(question_data.get('keyConcepts', []))} items")
        
    except Exception as e:
        print(f"   ❌ Event parsing failed: {str(e)}")
        return False
    
    # Test OpenAI API key
    try:
        print("\n2️⃣ Testing OpenAI API Key...")
        api_key = os.environ.get('OPENAI_API_KEY')
        if api_key:
            print(f"   ✅ OpenAI API key present (length: {len(api_key)})")
        else:
            print(f"   ❌ OpenAI API key missing")
            return False
    except Exception as e:
        print(f"   ❌ API key check failed: {str(e)}")
        return False
    
    # Test imports and dependencies
    try:
        print("\n3️⃣ Testing Dependencies...")
        import openai
        from openai import OpenAI
        print(f"   ✅ OpenAI library imported successfully")
        print(f"   📦 OpenAI version: {openai.__version__}")
    except Exception as e:
        print(f"   ❌ OpenAI import failed: {str(e)}")
        return False
    
    # Test lambda function execution with detailed error tracking
    try:
        print("\n4️⃣ Testing Lambda Function Execution...")
        print(f"   🚀 Calling lambda_handler...")
        
        # Execute with detailed error tracking
        result = lambda_handler(event, {})
        
        print(f"   📊 Status Code: {result.get('statusCode')}")
        
        if result.get('statusCode') == 200:
            print(f"   ✅ Lambda executed successfully")
            body = json.loads(result['body'])
            print(f"   📈 Score: {body.get('score', 'N/A')}")
            print(f"   ✔️  Pass: {body.get('isCorrect', 'N/A')}")
            print(f"   💬 Feedback length: {len(body.get('feedback', ''))}")
            print(f"   📝 Detailed feedback length: {len(body.get('detailedFeedback', ''))}")
            return True
        else:
            print(f"   ❌ Lambda returned error status: {result.get('statusCode')}")
            if result.get('body'):
                error_body = json.loads(result['body'])
                print(f"   🚨 Error: {error_body.get('error', 'Unknown')}")
                print(f"   📄 Message: {error_body.get('message', 'No message')}")
            return False
            
    except Exception as e:
        print(f"   ❌ Lambda execution failed with exception:")
        print(f"   🚨 Error Type: {type(e).__name__}")
        print(f"   📄 Error Message: {str(e)}")
        print(f"   📍 Traceback:")
        traceback.print_exc()
        return False

def test_openai_direct():
    """Test OpenAI API directly to isolate issues"""
    print("\n5️⃣ Testing OpenAI API Directly...")
    
    try:
        from openai import OpenAI
        client = OpenAI(api_key=os.environ.get('OPENAI_API_KEY'))
        
        # Simple test call
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a helpful assistant. Respond with valid JSON."},
                {"role": "user", "content": "Return a simple JSON object with 'test': 'success' and 'score': 85"}
            ],
            temperature=0.3,
            max_tokens=100,
            response_format={"type": "json_object"}
        )
        
        result_text = response.choices[0].message.content
        result = json.loads(result_text)
        
        print(f"   ✅ OpenAI API call successful")
        print(f"   📊 Response: {result}")
        return True
        
    except Exception as e:
        print(f"   ❌ OpenAI API call failed:")
        print(f"   🚨 Error: {str(e)}")
        traceback.print_exc()
        return False

def main():
    print("🔍 LEVEL3EVALUATIONFUNCTION INTERNAL SERVER ERROR DEBUGGER")
    print("="*80)
    print(f"🕐 Started at: {datetime.now().isoformat()}")
    
    try:
        # Run debugging steps
        parsing_ok = debug_lambda_execution()
        
        if not parsing_ok:
            print("\n🔧 Testing OpenAI API directly...")
            openai_ok = test_openai_direct()
            
            if not openai_ok:
                print("\n❌ DIAGNOSIS: OpenAI API integration issue")
                print("🔧 RECOMMENDED FIXES:")
                print("   1. Check OpenAI API key validity")
                print("   2. Verify OpenAI library version compatibility")
                print("   3. Check network connectivity from Lambda environment")
                print("   4. Review OpenAI API rate limits and quotas")
            else:
                print("\n❌ DIAGNOSIS: Lambda function logic issue")
                print("🔧 RECOMMENDED FIXES:")
                print("   1. Review request parsing logic")
                print("   2. Check for missing required fields")
                print("   3. Verify JSON serialization")
                print("   4. Add more detailed error logging")
        else:
            print("\n✅ DIAGNOSIS: Lambda function working correctly")
            print("🎉 The issue may be environment-specific or intermittent")
            
    except Exception as e:
        print(f"\n❌ CRITICAL ERROR in debugger: {str(e)}")
        traceback.print_exc()
    
    finally:
        # Clean up
        if 'OPENAI_API_KEY' in os.environ:
            del os.environ['OPENAI_API_KEY']
            print(f"\n🧹 Cleanup completed")

if __name__ == "__main__":
    main()
