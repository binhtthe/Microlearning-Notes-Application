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

print(f"✅ Lambda config loaded - Region: {AWS_REGION}, Table: {NOTES_TABLE}")