@echo off
echo Deploying Level 3 Question Generation Function...

REM Check if SAM CLI is installed
sam --version >nul 2>&1
if errorlevel 1 (
    echo SAM CLI is not installed. Please install it first:
    echo https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-install.html
    pause
    exit /b 1
)

REM Build the application
echo.
echo Building SAM application...
sam build

if errorlevel 1 (
    echo Build failed!
    pause
    exit /b 1
)

REM Deploy the application
echo.
echo Deploying SAM application...
sam deploy --guided

if errorlevel 0 (
    echo.
    echo Deployment successful!
    echo.
    echo To get the API endpoint URL, run:
    echo sam list endpoints --output table
    echo.
    echo To test the function locally, run:
    echo python test_local.py
    echo.
    echo To test the deployed function, update the API URL in test_deployed_function.py and run:
    echo python test_deployed_function.py
) else (
    echo Deployment failed!
)

pause
