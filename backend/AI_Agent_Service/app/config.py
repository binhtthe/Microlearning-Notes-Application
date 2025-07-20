# app/config.py - Lambda-compatible config
import os
from dotenv import load_dotenv

# Load .env file nếu có (cho local testing)
if os.path.exists('.env'):
    load_dotenv()

# test
# Lambda environment variables
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-1")
NOTES_TABLE = os.getenv("NOTES_TABLE", "Notes")

# Validate required env vars
if not OPENAI_API_KEY:
    raise ValueError("OPENAI_API_KEY environment variable is required")

# Centralized OpenAI client configuration
def create_openai_client():
    """Create OpenAI client with Lambda-compatible configuration"""
    from openai import OpenAI

    try:
        # Try with minimal configuration first
        client = OpenAI(
            api_key=OPENAI_API_KEY,
            timeout=30.0
        )
        return client
    except Exception as e:
        print(f"⚠️ OpenAI client initialization error: {e}")
        # Fallback with even more minimal config
        try:
            client = OpenAI(api_key=OPENAI_API_KEY)
            return client
        except Exception as e2:
            print(f"❌ OpenAI client fallback failed: {e2}")
            raise

print(f"✅ Lambda config loaded - Region: {AWS_REGION}, Table: {NOTES_TABLE}")