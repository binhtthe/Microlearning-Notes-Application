#!/usr/bin/env python3
"""
Setup script for testing the OpenAI question generation system.

This script helps set up the environment for testing by:
1. Checking dependencies
2. Verifying OpenAI API key
3. Installing required packages
4. Running basic connectivity tests
"""

import os
import sys
import subprocess
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def check_python_version():
    """Check if Python version is compatible."""
    logger.info("Checking Python version...")
    version = sys.version_info
    if version.major < 3 or (version.major == 3 and version.minor < 8):
        logger.error(f"Python 3.8+ required, found {version.major}.{version.minor}")
        return False
    logger.info(f"✓ Python {version.major}.{version.minor}.{version.micro} is compatible")
    return True


def install_dependencies():
    """Install required dependencies."""
    logger.info("Installing dependencies...")
    try:
        subprocess.check_call([sys.executable, '-m', 'pip', 'install', '-r', 'requirements.txt'])
        logger.info("✓ Dependencies installed successfully")
        return True
    except subprocess.CalledProcessError as e:
        logger.error(f"✗ Failed to install dependencies: {e}")
        return False


def check_openai_api_key():
    """Check if OpenAI API key is set."""
    logger.info("Checking OpenAI API key...")
    api_key = os.getenv('OPENAI_API_KEY')
    if not api_key:
        logger.error("✗ OPENAI_API_KEY environment variable not set")
        logger.info("Please set your OpenAI API key:")
        logger.info("  Windows: set OPENAI_API_KEY=your-api-key-here")
        logger.info("  Linux/Mac: export OPENAI_API_KEY=your-api-key-here")
        return False
    
    if len(api_key) < 20:
        logger.error("✗ OpenAI API key appears to be invalid (too short)")
        return False
    
    logger.info("✓ OpenAI API key is set")
    return True


def test_openai_connectivity():
    """Test basic OpenAI connectivity."""
    logger.info("Testing OpenAI connectivity...")
    try:
        from openai import OpenAI
        client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))
        
        # Simple test call
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[{"role": "user", "content": "Hello"}],
            max_tokens=5
        )
        
        logger.info("✓ OpenAI API connection successful")
        return True
        
    except Exception as e:
        logger.error(f"✗ OpenAI API connection failed: {str(e)}")
        return False


def test_imports():
    """Test that all required modules can be imported."""
    logger.info("Testing module imports...")
    try:
        from modules.openai_question_generator import OpenAIQuestionGenerator
        from modules.models import GeneratedQuestion, QuestionType
        logger.info("✓ All modules imported successfully")
        return True
    except ImportError as e:
        logger.error(f"✗ Import failed: {str(e)}")
        return False


def main():
    """Run all setup checks."""
    logger.info("Setting up OpenAI Question Generation Test Environment")
    logger.info("=" * 60)
    
    checks = [
        ("Python Version", check_python_version),
        ("Dependencies", install_dependencies),
        ("OpenAI API Key", check_openai_api_key),
        ("Module Imports", test_imports),
        ("OpenAI Connectivity", test_openai_connectivity)
    ]
    
    results = []
    for check_name, check_func in checks:
        logger.info(f"\n{check_name}:")
        try:
            result = check_func()
            results.append(result)
        except Exception as e:
            logger.error(f"✗ {check_name} failed with exception: {str(e)}")
            results.append(False)
    
    # Summary
    logger.info("\n" + "=" * 60)
    logger.info("SETUP SUMMARY")
    logger.info("=" * 60)
    
    passed = sum(results)
    total = len(results)
    
    for i, (check_name, _) in enumerate(checks):
        status = "✓ PASS" if results[i] else "✗ FAIL"
        logger.info(f"{check_name}: {status}")
    
    logger.info(f"\nOverall: {passed}/{total} checks passed")
    
    if passed == total:
        logger.info("\n🎉 Environment setup complete! You can now run the tests.")
        logger.info("Run: python test_openai_generation.py")
    else:
        logger.error("\n❌ Environment setup incomplete. Please fix the issues above.")
        return False
    
    return True


if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
