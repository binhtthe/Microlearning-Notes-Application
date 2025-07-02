@echo off
echo ========================================
echo Level 3 RAG-Based System Deployment
echo ========================================
echo.
echo This script will deploy both Level 3 functions:
echo 1. Level3QuestionGenerationFunction (RAG-based questions)
echo 2. Level3EvaluationFunction (Response evaluation)
echo.

REM Check if SAM CLI is installed
sam --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: SAM CLI is not installed!
    echo Please install it first: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-install.html
    pause
    exit /b 1
)

echo SAM CLI found. Proceeding with deployment...
echo.

REM Deploy Level3QuestionGenerationFunction
echo ========================================
echo Step 1: Deploying Level3QuestionGenerationFunction
echo ========================================
cd backend\Level3QuestionGenerationFunction

echo Building Level3QuestionGenerationFunction...
sam build
if errorlevel 1 (
    echo ERROR: Build failed for Level3QuestionGenerationFunction!
    pause
    exit /b 1
)

echo Deploying Level3QuestionGenerationFunction...
sam deploy --guided
if errorlevel 1 (
    echo ERROR: Deployment failed for Level3QuestionGenerationFunction!
    pause
    exit /b 1
)

echo Getting Question Generation API endpoint...
sam list endpoints --output table > question_endpoints.txt
type question_endpoints.txt
echo.

REM Deploy Level3EvaluationFunction
echo ========================================
echo Step 2: Deploying Level3EvaluationFunction
echo ========================================
cd ..\Level3EvaluationFunction

echo Building Level3EvaluationFunction...
sam build
if errorlevel 1 (
    echo ERROR: Build failed for Level3EvaluationFunction!
    pause
    exit /b 1
)

echo Deploying Level3EvaluationFunction...
sam deploy --guided
if errorlevel 1 (
    echo ERROR: Deployment failed for Level3EvaluationFunction!
    pause
    exit /b 1
)

echo Getting Evaluation API endpoint...
sam list endpoints --output table > evaluation_endpoints.txt
type evaluation_endpoints.txt
echo.

REM Instructions for setting environment variables
echo ========================================
echo Step 3: Configure Environment Variables
echo ========================================
echo.
echo IMPORTANT: You need to set these environment variables in your ReviewSystemFunction:
echo.
echo 1. LEVEL3_QUESTION_GENERATION_API_URL
echo 2. LEVEL3_EVALUATION_API_URL
echo.
echo Copy the API endpoints from above and set them using AWS Console or CLI:
echo.
echo AWS Console Method:
echo 1. Go to AWS Lambda Console
echo 2. Find your ReviewSystemFunction
echo 3. Go to Configuration -^> Environment variables
echo 4. Add both variables with the API endpoints
echo.
echo AWS CLI Method:
echo aws lambda update-function-configuration \
echo   --function-name ReviewSystemFunction \
echo   --environment Variables='{
echo     "LEVEL3_QUESTION_GENERATION_API_URL":"YOUR_QUESTION_API_URL",
echo     "LEVEL3_EVALUATION_API_URL":"YOUR_EVALUATION_API_URL"
echo   }'
echo.

echo ========================================
echo Deployment Complete!
echo ========================================
echo.
echo Next Steps:
echo 1. Set the environment variables as shown above
echo 2. Test Level 3 review - it should now use RAG-based questions
echo 3. Check CloudWatch logs for successful API calls
echo.
echo Expected log messages:
echo - [Level3QuestionGen] Successfully called Python API for question generation
echo - [Level3Eval] Successfully called Python API for evaluation
echo.

pause
