#!/bin/bash

# Simple deployment script for TitleGenerationFunction
# This creates the deployment package that your CI/CD can use

set -e

echo "🚀 Creating deployment package for TitleGenerationFunction..."

# Configuration
FUNCTION_NAME="TitleGenerationFunction"
REGION="ap-southeast-1"
API_ID="2s042tnyea"
ROUTE_ID="qj9c4pj"
IAM_ROLE="arn:aws:iam::078944522241:role/IamServiceAdm"

# Clean up any previous builds
rm -rf package
rm -f title-generation-lambda.zip

# Create deployment package directory
mkdir -p package

echo "📦 Installing Python dependencies..."
pip install -r requirements.txt -t package/

echo "📄 Copying Lambda function code..."
cp lambda_function.py package/

echo "📦 Creating deployment package..."
cd package
zip -r ../title-generation-lambda.zip .
cd ..

echo "📊 Package information:"
ls -lh title-generation-lambda.zip

echo ""
echo "✅ Deployment package created: title-generation-lambda.zip"
echo ""
echo "🚀 Ready for deployment! Your CI/CD system can now:"
echo "1. Use the title-generation-lambda.zip file"
echo "2. Create/update Lambda function: $FUNCTION_NAME"
echo "3. Attach to API Gateway route: $ROUTE_ID"
echo ""
echo "📋 AWS CLI commands for manual deployment:"
echo ""
echo "# Create or update Lambda function:"
echo "aws lambda create-function \\"
echo "    --function-name $FUNCTION_NAME \\"
echo "    --runtime python3.9 \\"
echo "    --role $IAM_ROLE \\"
echo "    --handler lambda_function.lambda_handler \\"
echo "    --zip-file fileb://title-generation-lambda.zip \\"
echo "    --memory-size 1024 \\"
echo "    --timeout 30 \\"
echo "    --region $REGION"
echo ""
echo "# Or update existing function:"
echo "aws lambda update-function-code \\"
echo "    --function-name $FUNCTION_NAME \\"
echo "    --zip-file fileb://title-generation-lambda.zip \\"
echo "    --region $REGION"
echo ""
echo "# Add API Gateway permission:"
echo "aws lambda add-permission \\"
echo "    --function-name $FUNCTION_NAME \\"
echo "    --statement-id apigateway-invoke \\"
echo "    --action lambda:InvokeFunction \\"
echo "    --principal apigateway.amazonaws.com \\"
echo "    --source-arn \"arn:aws:execute-api:$REGION:078944522241:$API_ID/*/*\" \\"
echo "    --region $REGION"
echo ""
echo "🧪 Test endpoint after deployment:"
echo "curl -X POST https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/generate-title \\"
echo "  -H \"Content-Type: application/json\" \\"
echo "  -d '{\"content\": \"Machine learning is transforming technology\", \"contentType\": \"technical\"}'"
