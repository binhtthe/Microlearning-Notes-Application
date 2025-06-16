@echo off
echo Setting Level 1 Question Generation API URL for ReviewSystemFunction...

REM Configuration
set FUNCTION_NAME=ReviewSystemFunction
set REGION=ap-southeast-1

REM Prompt for the HTTP API URL
echo.
echo After deploying the Python Level 1 Question Generation Function, you'll get an HTTP API Gateway URL.
echo It should look like: https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/level1/generate-question
echo.
set /p API_URL="Enter the Level 1 Question Generation HTTP API URL: "

if "%API_URL%"=="" (
    echo Error: API URL cannot be empty
    pause
    exit /b 1
)

echo.
echo Setting LEVEL1_QUESTION_GENERATION_API_URL environment variable...
aws lambda update-function-configuration --function-name %FUNCTION_NAME% --environment "Variables={LEVEL1_QUESTION_GENERATION_API_URL=%API_URL%}" --region %REGION%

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
echo LEVEL1_QUESTION_GENERATION_API_URL has been configured for %FUNCTION_NAME%
echo API URL: %API_URL%
echo.
echo The C# service can now call the Python Level 1 question generation function.
pause
