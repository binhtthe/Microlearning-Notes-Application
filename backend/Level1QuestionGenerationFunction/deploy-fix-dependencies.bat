@echo off
echo Fixing Level1QuestionGenerationFunction dependencies...

REM Configuration
set FUNCTION_NAME=Level1QuestionGenerationFunction
set REGION=ap-southeast-1

REM Check if Python is available
python --version >nul 2>&1
if errorlevel 1 (
    echo Python is not installed or not in PATH
    pause
    exit /b 1
)

REM Check if AWS CLI is available
aws --version >nul 2>&1
if errorlevel 1 (
    echo AWS CLI is not installed or not in PATH
    pause
    exit /b 1
)

echo.
echo Building deployment package for %FUNCTION_NAME%...
echo Using exact dependencies that work with KnowledgeExtractionFunction...

REM Clean previous builds
if exist temp_deploy rmdir /s /q temp_deploy
if exist *.zip del *.zip
mkdir temp_deploy
cd temp_deploy

REM Copy all Python files and requirements
echo Copying Python files...
copy ..\*.py . 
if errorlevel 1 (
    echo No Python files found
    cd ..
    pause
    exit /b 1
)

echo Copying requirements.txt...
copy ..\requirements.txt . 
if errorlevel 1 (
    echo requirements.txt not found
    cd ..
    pause
    exit /b 1
)

echo.
echo Installing Python dependencies (this may take a few minutes)...
echo This will install: openai==1.11.0, boto3==1.34.0, requests>=2.25.1
pip install -r requirements.txt -t . --no-cache-dir --quiet

if errorlevel 1 (
    echo Failed to install dependencies
    cd ..
    pause
    exit /b 1
)

REM Clean up unnecessary files to reduce package size
echo Cleaning up unnecessary files...
for /d /r . %%d in (__pycache__) do @if exist "%%d" rd /s /q "%%d"
for /r . %%f in (*.pyc) do @if exist "%%f" del "%%f"
for /r . %%f in (*.pyo) do @if exist "%%f" del "%%f"
for /d /r . %%d in (tests) do @if exist "%%d" rd /s /q "%%d"
for /d /r . %%d in (test) do @if exist "%%d" rd /s /q "%%d"
for /d /r . %%d in (*.dist-info) do @if exist "%%d" rd /s /q "%%d"
for /d /r . %%d in (*.egg-info) do @if exist "%%d" rd /s /q "%%d"

REM Create deployment package
echo Creating deployment package...
powershell -command "Compress-Archive -Path * -DestinationPath ..\%FUNCTION_NAME%-fixed.zip -Force"

cd ..

echo Package created: %FUNCTION_NAME%-fixed.zip
for %%f in (%FUNCTION_NAME%-fixed.zip) do echo Package size: %%~zf bytes

REM Deploy to AWS Lambda
echo.
echo Deploying %FUNCTION_NAME% to AWS Lambda...

aws lambda update-function-code --function-name %FUNCTION_NAME% --zip-file fileb://%FUNCTION_NAME%-fixed.zip --region %REGION%

if errorlevel 1 (
    echo Failed to update function code
    pause
    exit /b 1
)

echo Waiting for function to be updated...
aws lambda wait function-updated --function-name %FUNCTION_NAME% --region %REGION%

echo.
echo Successfully deployed %FUNCTION_NAME% with fixed dependencies!
echo.
echo The function should now have all required OpenAI dependencies installed.
echo Testing the function...

REM Test the function
echo.
echo Testing the Lambda function...
aws lambda invoke --function-name %FUNCTION_NAME% --region %REGION% --payload "{\"body\":\"{\\\"atomId\\\":\\\"test\\\",\\\"content\\\":\\\"test content\\\",\\\"level\\\":1,\\\"preferredQuestionTypes\\\":[\\\"multiple_choice\\\"]}\"}" test-response.json

if errorlevel 1 (
    echo Function test failed
) else (
    echo Function test completed. Check test-response.json for results.
    if exist test-response.json (
        echo Response:
        type test-response.json
        del test-response.json
    )
)

echo.
echo Deployment complete!
echo You can now test the question generation in the frontend.

REM Clean up
rmdir /s /q temp_deploy
del %FUNCTION_NAME%-fixed.zip

pause
