#!/usr/bin/env python3
"""
Quick local test for the Lambda function without external dependencies
"""

import json
import sys
import os

# Add current directory to path to import lambda_function
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def test_lambda_locally():
    """Test the Lambda function locally with mock events"""
    
    try:
        from lambda_function import lambda_handler
        
        print("🧪 Testing Lambda function locally...")
        
        # Test cases for Hugging Face model integration
        test_cases = [
            {
                "name": "English Technical Content (Long)",
                "event": {
                    "body": json.dumps({
                        "content": "Machine learning algorithms are computational methods that enable systems to automatically learn and improve from experience without being explicitly programmed. These algorithms build mathematical models based on training data to make predictions or decisions. Deep learning, a subset of machine learning, uses artificial neural networks with multiple layers to model and understand complex patterns in data. This approach has revolutionized fields such as computer vision, natural language processing, and speech recognition.",
                        "contentType": "technical",
                        "language": "auto"
                    })
                }
            },
            {
                "name": "Vietnamese General Content",
                "event": {
                    "body": json.dumps({
                        "content": "Việt Nam là một quốc gia có nền văn hóa lâu đời và phong phú. Đất nước này nổi tiếng với những món ăn ngon, phong cảnh đẹp và con người thân thiện. Từ phố cổ Hội An đến vịnh Hạ Long, mỗi nơi đều có những nét đặc trưng riêng. Ẩm thực Việt Nam đa dạng với phở, bánh mì, bún chả và nhiều món ăn đặc sắc khác.",
                        "contentType": "general",
                        "language": "auto"
                    })
                }
            },
            {
                "name": "Short Content (Fallback Expected)",
                "event": {
                    "body": json.dumps({
                        "content": "Hello world test",
                        "contentType": "general",
                        "language": "auto"
                    })
                }
            },
            {
                "name": "Educational Content (Biology)",
                "event": {
                    "body": json.dumps({
                        "content": "Photosynthesis is the process by which plants convert light energy into chemical energy. During this process, plants absorb carbon dioxide from the air and water from the soil, using sunlight to convert these into glucose and oxygen. This fundamental biological process is essential for life on Earth as it produces the oxygen we breathe and forms the base of most food chains. The process occurs in two main stages: the light-dependent reactions and the Calvin cycle.",
                        "contentType": "educational",
                        "language": "en"
                    })
                }
            },
            {
                "name": "Business Content",
                "event": {
                    "body": json.dumps({
                        "content": "Digital transformation has become a critical priority for businesses across all industries. Companies are leveraging cloud computing, artificial intelligence, and data analytics to improve operational efficiency, enhance customer experiences, and drive innovation. This shift requires organizations to rethink their business models, invest in new technologies, and develop digital capabilities throughout their workforce.",
                        "contentType": "general",
                        "language": "en"
                    })
                }
            }
        ]
        
        results = []
        
        for test_case in test_cases:
            print(f"\n📝 Testing: {test_case['name']}")
            
            try:
                # Call Lambda handler
                response = lambda_handler(test_case["event"], {})
                
                # Parse response
                if response["statusCode"] == 200:
                    body = json.loads(response["body"])
                    title = body.get("title", "No title generated")
                    print(f"✅ Generated title: '{title}'")
                    print(f"⏱️  Processing time: {body.get('processingTimeMs', 0)}ms")
                    
                    results.append({
                        "test": test_case["name"],
                        "success": True,
                        "title": title
                    })
                else:
                    body = json.loads(response["body"])
                    error = body.get("error", "Unknown error")
                    print(f"❌ Error: {error}")
                    
                    results.append({
                        "test": test_case["name"],
                        "success": False,
                        "error": error
                    })
                    
            except Exception as e:
                print(f"❌ Exception: {str(e)}")
                results.append({
                    "test": test_case["name"],
                    "success": False,
                    "error": str(e)
                })
        
        # Summary
        print("\n📊 Test Summary:")
        successful_tests = sum(1 for r in results if r["success"])
        print(f"✅ Successful: {successful_tests}/{len(results)}")
        print(f"❌ Failed: {len(results) - successful_tests}/{len(results)}")
        
        return results
        
    except ImportError as e:
        print(f"❌ Import error: {str(e)}")
        print("Make sure lambda_function.py is in the same directory")
        return []
    except Exception as e:
        print(f"❌ Unexpected error: {str(e)}")
        return []

if __name__ == "__main__":
    test_lambda_locally()
