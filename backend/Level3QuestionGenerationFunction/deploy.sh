#!/bin/bash

# Deployment script for Level 3 Question Generation Lambda Function

echo "Deploying Level 3 Question Generation Function..."

# Check if SAM CLI is installed
if ! command -v sam &> /dev/null; then
    echo "SAM CLI is not installed. Please install it first:"
    echo "https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-install.html"
    exit 1
fi

# Build the application
echo "Building SAM application..."
sam build

if [ $? -ne 0 ]; then
    echo "Build failed!"
    exit 1
fi

# Deploy the application
echo "Deploying SAM application..."
sam deploy --guided

if [ $? -eq 0 ]; then
    echo "Deployment successful!"
    echo ""
    echo "To get the API endpoint URL, run:"
    echo "sam list endpoints --output table"
    echo ""
    echo "To test the function locally, run:"
    echo "python test_local.py"
else
    echo "Deployment failed!"
    exit 1
fi
