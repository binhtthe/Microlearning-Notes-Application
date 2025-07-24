# app/config.py - STEP 2: Add Timeouts & Circuit Breakers

import os
from dotenv import load_dotenv
import time

# Load .env file nếu có (cho local testing)
if os.path.exists('.env'):
    load_dotenv()

# Lambda environment variables
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-1")
NOTES_TABLE = os.getenv("NOTES_TABLE", "Notes")

# ✅ NEW: Timeout configurations
TIMEOUTS = {
    "openai_api": 8,        # OpenAI API calls (embedding, chat)
    "dynamodb": 3,          # DynamoDB operations
    "external_api": 5,      # Any external API calls
    "total_request": 25,    # Total request timeout
}

# ✅ NEW: Circuit breaker configurations
CIRCUIT_BREAKER = {
    "failure_threshold": 3,     # Fail 3 times → open circuit
    "recovery_timeout": 30,     # Wait 30s before retry
    "success_threshold": 2,     # 2 successes → close circuit
}

# Validate required env vars
if not OPENAI_API_KEY:
    raise ValueError("OPENAI_API_KEY environment variable is required")

# ✅ NEW: Circuit Breaker Class
class CircuitBreaker:
    def __init__(self, name: str, failure_threshold: int = 3, recovery_timeout: int = 30):
        self.name = name
        self.failure_threshold = failure_threshold
        self.recovery_timeout = recovery_timeout
        self.failure_count = 0
        self.last_failure_time = 0
        self.state = "closed"  # closed, open, half-open
        
    def call(self, func, *args, **kwargs):
        """Execute function with circuit breaker protection"""
        
        # Check if circuit is open
        if self.state == "open":
            if time.time() - self.last_failure_time < self.recovery_timeout:
                raise Exception(f"Circuit breaker {self.name} is OPEN")
            else:
                self.state = "half-open"
                print(f"🔄 Circuit breaker {self.name} -> HALF-OPEN")
        
        try:
            result = func(*args, **kwargs)
            
            # Success - reset circuit
            if self.state == "half-open":
                self.state = "closed"
                self.failure_count = 0
                print(f"✅ Circuit breaker {self.name} -> CLOSED")
            
            return result
            
        except Exception as e:
            self.failure_count += 1
            self.last_failure_time = time.time()
            
            # Open circuit if threshold reached
            if self.failure_count >= self.failure_threshold:
                self.state = "open"
                print(f"🚨 Circuit breaker {self.name} -> OPEN (failures: {self.failure_count})")
            
            raise e

# ✅ NEW: Global circuit breakers
_circuit_breakers = {}

def get_circuit_breaker(name: str) -> CircuitBreaker:
    """Get or create circuit breaker for service"""
    if name not in _circuit_breakers:
        _circuit_breakers[name] = CircuitBreaker(
            name=name,
            failure_threshold=CIRCUIT_BREAKER["failure_threshold"],
            recovery_timeout=CIRCUIT_BREAKER["recovery_timeout"]
        )
    return _circuit_breakers[name]

# ✅ UPDATED: OpenAI client with timeout
def create_openai_client():
    """Create OpenAI client with timeout configuration"""
    from openai import OpenAI

    try:
        client = OpenAI(
            api_key=OPENAI_API_KEY,
            timeout=TIMEOUTS["openai_api"]  # ✅ ADD TIMEOUT
        )
        return client
    except Exception as e:
        print(f"❌ OpenAI client initialization error: {e}")
        raise

print(f"✅ Config loaded with timeouts - OpenAI: {TIMEOUTS['openai_api']}s, DynamoDB: {TIMEOUTS['dynamodb']}s")