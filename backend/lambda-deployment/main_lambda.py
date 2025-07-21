# main_lambda.py
import json
import sys
import os

# Add dependencies to Python path
sys.path.insert(0, '/opt/python')
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'dependencies'))

from app.main import app
from mangum import Mangum

# Tạo Lambda handler từ FastAPI app
handler = Mangum(app, lifespan="off")

def lambda_handler(event, context):
    """
    AWS Lambda entry point
    """
    try:
        print(f"📥 Lambda received event: {json.dumps(event, default=str)}")
        
        # Xử lý qua Mangum adapter
        response = handler(event, context)
        
        print(f"📤 Lambda response: {json.dumps(response, default=str)}")
        return response
        
    except Exception as e:
        print(f"❌ Lambda error: {str(e)}")
        import traceback
        traceback.print_exc()
        
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': '*',
                'Access-Control-Allow-Methods': '*'
            },
            'body': json.dumps({
                'error': 'Internal server error',
                'message': str(e)
            })
        }