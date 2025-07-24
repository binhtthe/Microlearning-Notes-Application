# app/config.py - MINIMAL VERSION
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

# ✅ SIMPLE: Just timeout, no circuit breaker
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

print(f"✅ Simple config loaded - OpenAI timeout: {OPENAI_TIMEOUT}s")