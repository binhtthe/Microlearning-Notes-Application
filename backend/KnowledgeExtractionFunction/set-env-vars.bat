@echo off
echo Setting up environment variables for KnowledgeExtractionFunction
echo.

if "%1"=="" (
    echo Error: OpenAI API Key is required
    echo Usage: set-env-vars.bat "your-openai-api-key-here"
    echo.
    echo To get your OpenAI API key:
    echo 1. Go to https://platform.openai.com/api-keys
    echo 2. Sign in to your OpenAI account
    echo 3. Click "Create new secret key"
    echo 4. Copy the key and use it with this script
    pause
    exit /b 1
)

set OPENAI_API_KEY=%1
set FUNCTION_NAME=KnowledgeExtractionFunction
set REGION=ap-southeast-1

echo Checking AWS CLI...
aws --version >nul 2>&1
if errorlevel 1 (
    echo Error: AWS CLI is not installed or not in PATH
    echo Please install AWS CLI and configure it with your credentials
    echo Download from: https://aws.amazon.com/cli/
    pause
    exit /b 1
)

echo Setting OPENAI_API_KEY environment variable...
aws lambda update-function-configuration --function-name %FUNCTION_NAME% --environment "Variables={OPENAI_API_KEY=%OPENAI_API_KEY%}" --region %REGION%

if errorlevel 1 (
    echo Failed to set environment variable
    echo Make sure:
    echo 1. AWS CLI is configured with proper credentials
    echo 2. You have permissions to update Lambda functions
    echo 3. The function name is correct: %FUNCTION_NAME%
    pause
    exit /b 1
)

echo.
echo Environment variable set successfully!
echo OPENAI_API_KEY has been configured for %FUNCTION_NAME%
echo.
echo You can now test the function through Postman or AWS Console
pause
