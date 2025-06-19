# OpenAI-Powered Level 1 Question Generation

This system has been upgraded to use OpenAI's API for generating high-quality, diverse questions from atom content. The new approach replaces the complex rule-based system with AI-powered question generation that can handle any domain effectively.

## Features

- **High-Quality Questions**: Uses OpenAI's GPT models to generate natural, contextually appropriate questions
- **5 Question Types**: Supports multiple choice, true/false, fill-in-blank, flashcard, and matching questions
- **Domain Agnostic**: Works effectively across all subject areas without domain-specific rules
- **Automatic Variety**: Avoids repetition by rotating question types
- **Fallback Mechanisms**: Graceful degradation when API is unavailable

## Architecture

### Core Components

1. **OpenAIQuestionGenerator** (`modules/openai_question_generator.py`)
   - Main question generation engine using OpenAI API
   - Handles all 5 question types with specialized prompts
   - Includes error handling and fallback mechanisms

2. **Lambda Function** (`lambda_function.py`)
   - AWS Lambda entry point
   - Simplified orchestration using OpenAI generator
   - Maintains API compatibility with existing system

3. **Models** (`modules/models.py`)
   - Shared data structures (GeneratedQuestion, QuestionType)
   - Unchanged from previous system for compatibility

## Setup

### Prerequisites

1. **Python 3.8+**
2. **OpenAI API Key** - Get one from [OpenAI Platform](https://platform.openai.com/api-keys)

### Installation

1. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

2. **Set OpenAI API Key**:
   ```bash
   # Windows
   set OPENAI_API_KEY=your-api-key-here
   
   # Linux/Mac
   export OPENAI_API_KEY=your-api-key-here
   ```

3. **Verify Setup**:
   ```bash
   python setup_test_env.py
   ```

### Testing

Run comprehensive tests with diverse content:
```bash
python test_openai_generation.py
```

This will test all 5 question types across 5 different domains (Technology, Medicine, Language, Marketing, Astronomy).

## Usage

### Direct API Call

```python
from modules.openai_question_generator import OpenAIQuestionGenerator

generator = OpenAIQuestionGenerator()
question = generator.generate_question(
    atom_id="example_atom",
    content="Your learning content here...",
    question_type="multiple_choice"  # optional
)

print(f"Question: {question.text}")
print(f"Answer: {question.correct_answer}")
```

### Lambda Function

The lambda function maintains the same API as before:

```json
{
  "atomId": "atom_123",
  "content": "Machine learning is a subset of artificial intelligence...",
  "level": 1,
  "lastQuestionType": "multiple_choice",
  "preferredQuestionTypes": ["true_false", "fill_in_blank"]
}
```

## Question Types

### 1. Multiple Choice
- Question with 4 options (1 correct + 3 distractors)
- Options are automatically shuffled
- Includes hint and explanation

### 2. True/False
- Statement that can be clearly true or false
- Includes explanation of why the answer is correct

### 3. Fill-in-the-Blank
- Sentence with key term replaced by "______"
- Tests recall of specific terms or concepts

### 4. Flashcard
- "What is..." or "Define..." style questions
- Clear, concise definitions as answers

### 5. Matching
- 4 term-definition pairs from the content
- Tests understanding of relationships

## Configuration

### Environment Variables

- `OPENAI_API_KEY` (required): Your OpenAI API key
- `OPENAI_MODEL` (optional): Model to use (default: gpt-3.5-turbo)

### Customization

You can customize the prompts in `modules/openai_question_generator.py` in the `_create_prompt` method to adjust:
- Question difficulty
- Question style
- Response format
- Domain-specific requirements

## Error Handling

The system includes multiple layers of error handling:

1. **API Failures**: Automatic fallback to basic question generation
2. **Invalid Responses**: Parsing fallbacks for malformed JSON
3. **Rate Limiting**: Graceful handling of OpenAI rate limits
4. **Network Issues**: Timeout and retry mechanisms

## Performance

- **Response Time**: Typically 2-5 seconds per question
- **Quality**: Significantly higher than rule-based system
- **Consistency**: Reliable across all domains
- **Cost**: ~$0.001-0.002 per question (depending on content length)

## Migration from Previous System

The new system is designed to be a drop-in replacement:

1. **API Compatibility**: Same input/output format
2. **Question Format**: Same GeneratedQuestion structure
3. **Question Types**: Same 5 types supported
4. **Deployment**: Same AWS Lambda deployment process

## Troubleshooting

### Common Issues

1. **"OpenAI API key not set"**
   - Ensure OPENAI_API_KEY environment variable is set
   - Verify the key is valid and has sufficient credits

2. **"Import failed"**
   - Run `pip install -r requirements.txt`
   - Check Python version (3.8+ required)

3. **"API connection failed"**
   - Check internet connectivity
   - Verify OpenAI service status
   - Check API key permissions

### Debug Mode

Enable debug logging:
```python
import logging
logging.basicConfig(level=logging.DEBUG)
```

## Deployment

### AWS Lambda

1. **Package Dependencies**:
   ```bash
   pip install -r requirements.txt -t .
   ```

2. **Set Environment Variables** in Lambda console:
   - `OPENAI_API_KEY`: Your OpenAI API key

3. **Deploy** using your preferred method (SAM, Serverless, etc.)

### Local Testing

Use the provided test scripts to verify functionality before deployment:
```bash
python setup_test_env.py
python test_openai_generation.py
```

## Benefits Over Previous System

1. **Quality**: Much higher quality questions across all domains
2. **Simplicity**: Reduced codebase complexity (300+ lines vs 2000+)
3. **Maintainability**: No domain-specific rules to maintain
4. **Scalability**: Handles any domain without modification
5. **Reliability**: Consistent performance across content types
