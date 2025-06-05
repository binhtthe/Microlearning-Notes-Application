#!/bin/bash

# Deploy script for Python Knowledge Extraction Lambda Function

echo "Creating deployment package for Knowledge Extraction Function..."

# Check for required tools
if ! command -v python3 &> /dev/null; then
    echo "Error: python3 is required but not installed."
    exit 1
fi

if ! command -v pip3 &> /dev/null; then
    echo "Error: pip3 is required but not installed."
    exit 1
fi

# Create a temporary directory for the deployment package
mkdir -p temp_deploy
cd temp_deploy

# Copy the Lambda function code
cp ../lambda_function.py .
cp ../requirements.txt .

# Install dependencies (use pip3 if available, fallback to pip)
if command -v pip3 &> /dev/null; then
    pip3 install -r requirements.txt -t .
elif command -v pip &> /dev/null; then
    pip install -r requirements.txt -t .
else
    echo "Error: Neither pip nor pip3 found. Please install pip."
    cd ..
    rm -rf temp_deploy
    exit 1
fi

# Create the deployment package (check for zip command)
if command -v zip &> /dev/null; then
    zip -r knowledge-extraction-function.zip .
    echo "Deployment package created: knowledge-extraction-function.zip"
    
    # Move the zip file to parent directory
    mv knowledge-extraction-function.zip ../
    echo "Deployment package moved to: ../knowledge-extraction-function.zip"
else
    echo "Warning: zip command not found. Creating tar.gz instead..."
    tar -czf knowledge-extraction-function.tar.gz .
    mv knowledge-extraction-function.tar.gz ../
    echo "Deployment package created: ../knowledge-extraction-function.tar.gz"
    echo "Note: You'll need to extract and rezip this for AWS Lambda deployment"
fi

# Clean up
cd ..
rm -rf temp_deploy

echo ""
echo "Deployment package ready for upload to AWS Lambda"
echo ""
echo "📋 Manual Deployment Steps:"
echo "================================"
echo "### Step 1: Deploy Python Lambda"
echo "1. Go to AWS Lambda Console"
echo "2. Create function: 'KnowledgeExtractionFunction'"
echo "3. Runtime: Python 3.11"
echo "4. Upload the knowledge-extraction-function.zip file"
echo "5. Set handler: lambda_function.lambda_handler"
echo ""
echo "### Step 2: Configure Environment Variables"
echo "Python Lambda:"
echo "- OPENAI_API_KEY: Your OpenAI API key"
echo "- ATOMS_TABLE_NAME: Your DynamoDB table name"
echo ""
echo ".NET Lambda:"
echo "- KNOWLEDGE_EXTRACTION_FUNCTION_NAME: \"KnowledgeExtractionFunction\""
echo ""
echo "### Step 3: Set IAM Permissions"
echo "Python Lambda needs:"
echo "- dynamodb:PutItem on Atoms table"
echo "- lambda:InvokeFunction (for .NET to call Python)"
echo ""
echo "🚀 Deployment package ready!"
