# app/config.py - FIXED: Backward compatible version

import os
from dotenv import load_dotenv

# Load .env file nếu có (cho local testing)
if os.path.exists('.env'):
    load_dotenv()

# Lambda environment variables
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-1")
NOTES_TABLE = os.getenv("NOTES_TABLE", "Notes")

# Validate required env vars
if not OPENAI_API_KEY:
    raise ValueError("OPENAI_API_KEY environment variable is required")

# ✅ KEEP OLD FORMAT for backward compatibility
TIMEOUTS = {
    "openai_api": 8,
    "dynamodb": 5,
    "external_api": 5,
    "total_request": 20,
}

# ✅ ALSO PROVIDE SIMPLE VARIABLES
OPENAI_TIMEOUT = 8
DYNAMODB_TIMEOUT = 5
REQUEST_TIMEOUT = 20

# Centralized OpenAI client configuration
def create_openai_client():
    """Create OpenAI client with timeout"""
    from openai import OpenAI

    try:
        client = OpenAI(
            api_key=OPENAI_API_KEY,
            timeout=OPENAI_TIMEOUT
        )
        return client
    except Exception as e:
        print(f"⚠️ OpenAI client initialization error: {e}")
        raise

print(f"✅ Config loaded - OpenAI timeout: {OPENAI_TIMEOUT}s, DynamoDB: {DYNAMODB_TIMEOUT}s")