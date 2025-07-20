# lambda_handler.py
# Tạo file này tại: AI_AGENT_SERVICE/lambda_handler.py

import json
import os
from typing import Dict, Any
from mangum import Mangum

# Import FastAPI app từ thư mục app
from app.main import app

# Tạo Mangum adapter cho HTTP API v2
lambda_handler = Mangum(
    app, 
    lifespan="off",
    api_gateway_base_path="/"
)
# deploy 19 - fixed OpenAI client initialization with centralized config
def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    AWS Lambda handler function cho HTTP API v2
    """
    try:
        print(f"🚀 Lambda invoked")
        print(f"🔗 Method: {event.get('requestContext', {}).get('http', {}).get('method', 'unknown')}")
        print(f"🛤️  Path: {event.get('requestContext', {}).get('http', {}).get('path', 'unknown')}")
        
        # Xử lý CORS preflight
        if event.get('requestContext', {}).get('http', {}).get('method') == 'OPTIONS':
            return {
                "statusCode": 200,
                "headers": {
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Headers": "Content-Type,Authorization",
                    "Access-Control-Allow-Methods": "GET,POST,OPTIONS"
                },
                "body": ""
            }
        
        # Xử lý request bằng Mangum
        response = lambda_handler(event, context)
        
        # Đảm bảo CORS headers
        if "headers" not in response:
            response["headers"] = {}
        
        response["headers"].update({
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type,Authorization"
        })
        
        print(f"✅ Response status: {response.get('statusCode', 'unknown')}")
        return response
        
    except Exception as e:
        print(f"❌ Lambda error: {str(e)}")
        return {
            "statusCode": 500,
            "headers": {
                "Access-Control-Allow-Origin": "*",
                "Content-Type": "application/json"
            },
            "body": json.dumps({
                "error": "Internal server error",
                "message": str(e)
            })
        }