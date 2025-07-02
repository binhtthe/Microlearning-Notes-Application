# Level 3 RAG-Based Question Generation & Evaluation Setup

## Current Issue
Level 3 is falling back to template-based questions instead of using RAG-based question generation and the proper Level3EvaluationFunction for evaluation.

## Proper Level 3 Architecture
Level 3 should work as follows:
1. **RAG Context Retrieval** → Extract relevant context from user's notes using RAGContextService
2. **Python Question Generation** → Generate dynamic, contextual questions using Level3QuestionGenerationFunction
3. **User Response** → User answers the application question in the interface
4. **Python Evaluation** → Evaluate response using Level3EvaluationFunction with rubric-based assessment

## Why RAG is Important for Level 3
- **Contextual Questions**: Questions reference actual content from user's notes
- **Personalized Scenarios**: Application scenarios based on user's learning context
- **Dynamic Difficulty**: Questions adapt to user's knowledge level and note complexity
- **Real-world Relevance**: Scenarios incorporate user's specific domain/industry focus

## Required Deployments

### 1. Deploy Level3QuestionGenerationFunction

```bash
cd backend/Level3QuestionGenerationFunction
sam build
sam deploy --guided
```

**Configuration during deployment:**
- Stack Name: `level3-question-generation`
- AWS Region: `ap-southeast-1` (or your preferred region)
- Confirm changes before deploy: `Y`
- Allow SAM CLI IAM role creation: `Y`
- Save parameters to samconfig.toml: `Y`

### 2. Deploy Level3EvaluationFunction

```bash
cd backend/Level3EvaluationFunction
sam build
sam deploy --guided
```

**Configuration during deployment:**
- Stack Name: `level3-evaluation`
- AWS Region: `ap-southeast-1` (same as above)
- Confirm changes before deploy: `Y`
- Allow SAM CLI IAM role creation: `Y`
- Save parameters to samconfig.toml: `Y`

### 3. Get API Endpoints

After deployment, get the API endpoints:

```bash
# For Question Generation
cd backend/Level3QuestionGenerationFunction
sam list endpoints --output table

# For Evaluation
cd backend/Level3EvaluationFunction
sam list endpoints --output table
```

### 4. Configure Environment Variables

Set these environment variables in your main ReviewSystemFunction:

```bash
# Question Generation API
LEVEL3_QUESTION_GENERATION_API_URL=https://your-api-id.execute-api.ap-southeast-1.amazonaws.com/level3/generate-question

# Evaluation API
LEVEL3_EVALUATION_API_URL=https://your-api-id.execute-api.ap-southeast-1.amazonaws.com/level3/evaluate
```

## How to Set Environment Variables

### Option 1: AWS Console
1. Go to AWS Lambda Console
2. Find your ReviewSystemFunction
3. Go to Configuration → Environment variables
4. Add the two variables above

### Option 2: AWS CLI
```bash
aws lambda update-function-configuration \
  --function-name ReviewSystemFunction \
  --environment Variables='{
    "LEVEL3_QUESTION_GENERATION_API_URL":"https://your-question-api.execute-api.ap-southeast-1.amazonaws.com/level3/generate-question",
    "LEVEL3_EVALUATION_API_URL":"https://your-eval-api.execute-api.ap-southeast-1.amazonaws.com/level3/evaluate"
  }'
```

## Testing the Setup

### 1. Test Question Generation Locally
```bash
cd backend/Level3QuestionGenerationFunction
python test_local.py
```

### 2. Test Evaluation Locally
```bash
cd backend/Level3EvaluationFunction
python test_local.py  # You'll need to create this
```

### 3. Test Deployed Functions
Update the API URLs in the test files and run:
```bash
python test_deployed_function.py
```

## Expected Flow After Setup

1. **User starts Level 3 review**
2. **RAG retrieves context** from user's notes related to the atom
3. **Python function generates question** using RAG context for realistic scenarios
4. **User provides response** to the application question
5. **Python function evaluates** response using rubric-based assessment
6. **System provides feedback** and determines next steps

## Verification

After setup, check CloudWatch logs for:
- ✅ `[Level3QuestionGen] Successfully called Python API for question generation`
- ✅ `[Level3Eval] Successfully called Python API for evaluation`
- ❌ No more fallback warnings

## Benefits of Proper Setup

- **Dynamic Questions**: Generated based on user's actual note content
- **Contextual Relevance**: Questions reference specific information from notes
- **Sophisticated Evaluation**: Rubric-based assessment with detailed feedback
- **Scalable**: Can handle complex scenarios and multi-step problems

## Troubleshooting

1. **Deployment fails**: Check AWS credentials and permissions
2. **API not responding**: Verify endpoints and CORS configuration
3. **Still using fallback**: Check environment variables are set correctly
4. **Evaluation errors**: Ensure both functions are deployed and configured
