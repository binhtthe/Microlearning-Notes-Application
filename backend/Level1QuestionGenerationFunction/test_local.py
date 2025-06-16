#!/usr/bin/env python3
"""
Local test script for the Level 1 Question Generation Lambda function.
"""

import json
from lambda_function import lambda_handler

def test_question_generation():
    """Test the Lambda function locally."""
    
    # Test cases with diverse professional content
    test_cases = [
        {
            "name": "Safety management concept",
            "event": {
                "atomId": "test-1",
                "content": "Risk assessment is a systematic process used to identify, analyze, and evaluate potential hazards in the workplace. It involves examining what could cause harm and deciding on adequate control measures.",
                "level": 1,
                "lastQuestionType": None
            }
        },
        {
            "name": "Project management framework",
            "event": {
                "atomId": "test-2",
                "content": "The `SMART criteria` are used in project management to set effective goals. SMART stands for Specific, Measurable, Achievable, Relevant, and Time-bound objectives.",
                "level": 1,
                "lastQuestionType": "multiple_choice"
            }
        },
        {
            "name": "Communication skill",
            "event": {
                "atomId": "test-3",
                "content": "Active listening involves fully concentrating on what the speaker is saying, understanding their message, and responding thoughtfully. It includes maintaining eye contact and asking clarifying questions.",
                "level": 1,
                "lastQuestionType": "true_false"
            }
        },
        {
            "name": "Finance concept",
            "event": {
                "atomId": "test-4",
                "content": "Financial leverage refers to the use of borrowed capital to increase the potential return on investment. Companies use debt financing to amplify their purchasing power and expand operations.",
                "level": 1,
                "lastQuestionType": "fill_in_blank"
            }
        },
        {
            "name": "Healthcare approach",
            "event": {
                "atomId": "test-5",
                "content": "Patient-centered care focuses on providing healthcare that is respectful of and responsive to individual patient preferences, needs, and values. It ensures that patient values guide all clinical decisions.",
                "level": 1,
                "lastQuestionType": "flashcard"
            }
        },
        {
            "name": "Research methodology",
            "event": {
                "atomId": "test-6",
                "content": "The scientific method is a systematic approach to research that involves observation, hypothesis formation, experimentation, and analysis. It ensures reliable and valid results through controlled testing.",
                "level": 1,
                "lastQuestionType": None
            }
        }
    ]
    
    print("Testing Level 1 Question Generation Lambda Function")
    print("=" * 60)
    
    for i, test_case in enumerate(test_cases, 1):
        print(f"\nTest Case {i}: {test_case['name']}")
        print(f"Content: {test_case['event']['content']}")
        print(f"Last Question Type: {test_case['event']['lastQuestionType']}")
        print("-" * 40)
        
        # Call the Lambda handler
        try:
            response = lambda_handler(test_case['event'], None)
            
            print(f"Status Code: {response['statusCode']}")
            
            if response['statusCode'] == 200:
                body = json.loads(response['body'])
                print(f"Generated Question Type: {body['question_type']}")
                print(f"Question Text: {body['text']}")
                print(f"Correct Answer: {body['correct_answer']}")
                
                if body.get('options'):
                    print(f"Options: {body['options']}")
                if body.get('front') and body.get('back'):
                    print(f"Flashcard - Front: {body['front']}")
                    print(f"Flashcard - Back: {body['back']}")
                if body.get('hint'):
                    print(f"Hint: {body['hint']}")
                if body.get('guidance'):
                    print(f"Guidance: {body['guidance']}")
            else:
                error_body = json.loads(response['body'])
                print(f"Error: {error_body.get('error', 'Unknown error')}")
                
        except Exception as e:
            print(f"Exception occurred: {e}")
        
        print("\n" + "=" * 60)

def test_http_api_format():
    """Test with HTTP API event format."""

    http_api_event = {
        "version": "2.0",
        "routeKey": "POST /generate-level1-question",
        "rawPath": "/generate-level1-question",
        "rawQueryString": "",
        "headers": {
            "content-type": "application/json"
        },
        "requestContext": {
            "http": {
                "method": "POST",
                "path": "/generate-level1-question"
            }
        },
        "body": json.dumps({
            "atomId": "api-test-1",
            "content": "Emotional intelligence refers to the ability to recognize, understand, and manage our own emotions while effectively recognizing and responding to others' emotions. It includes self-awareness, self-regulation, empathy, and social skills.",
            "level": 1,
            "lastQuestionType": "fill_in_blank"
        }),
        "isBase64Encoded": False
    }

    print("\nTesting HTTP API Event Format")
    print("=" * 40)

    try:
        response = lambda_handler(http_api_event, None)
        print(f"Status Code: {response['statusCode']}")

        if response['statusCode'] == 200:
            body = json.loads(response['body'])
            print(f"Generated Question: {json.dumps(body, indent=2)}")
        else:
            print(f"Error Response: {response['body']}")

    except Exception as e:
        print(f"Exception occurred: {e}")

def test_error_cases():
    """Test error handling."""
    
    error_cases = [
        {
            "name": "Missing atomId",
            "event": {
                "content": "Some content",
                "level": 1
            }
        },
        {
            "name": "Missing content",
            "event": {
                "atomId": "test-error-1",
                "level": 1
            }
        },
        {
            "name": "Invalid level",
            "event": {
                "atomId": "test-error-2",
                "content": "Some content",
                "level": 5
            }
        }
    ]
    
    print("\nTesting Error Cases")
    print("=" * 30)
    
    for error_case in error_cases:
        print(f"\nTest: {error_case['name']}")
        
        try:
            response = lambda_handler(error_case['event'], None)
            print(f"Status Code: {response['statusCode']}")
            
            if response['statusCode'] != 200:
                error_body = json.loads(response['body'])
                print(f"Error Message: {error_body.get('error', 'Unknown error')}")
            else:
                print("Unexpected success!")
                
        except Exception as e:
            print(f"Exception occurred: {e}")

if __name__ == "__main__":
    test_question_generation()
    test_http_api_format()
    test_error_cases()
