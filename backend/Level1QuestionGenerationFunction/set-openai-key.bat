@echo off
echo Setting OpenAI API Key for Level1QuestionGenerationFunction...

REM Configuration
set FUNCTION_NAME=Level1QuestionGenerationFunction
set REGION=ap-southeast-1

REM Get the OpenAI API key from the KnowledgeExtractionFunction (they can share the same key)
set OPENAI_API_KEY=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

echo.
echo Setting OPENAI_API_KEY environment variable for %FUNCTION_NAME%...
aws lambda update-function-configuration --function-name %FUNCTION_NAME% --environment "Variables={OPENAI_API_KEY=%OPENAI_API_KEY%}" --region %REGION%

if errorlevel 1 (
    echo Failed to set environment variable
    echo Make sure:
    echo 1. AWS CLI is configured with proper credentials
    echo 2. You have permissions to update Lambda functions
    echo 3. The function name is correct: %FUNCTION_NAME%
    echo 4. The function is deployed in region: %REGION%
    pause
    exit /b 1
)

echo.
echo Environment variable set successfully!
echo OPENAI_API_KEY has been configured for %FUNCTION_NAME%
echo.
echo The Lambda function should now be able to use OpenAI API.
echo You can test it by making requests to the API Gateway endpoint.
pause
