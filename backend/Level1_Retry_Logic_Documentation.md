# Level 1 Retry Logic Implementation

## Overview

This document describes the comprehensive Level 1 retry logic implemented in the unified review system. The system ensures that users never see the exact same question twice within the same atom's Level 1 attempts, regardless of whether they change question types or keep the same type.

## Key Requirements Implemented

### 1. **3-Attempt System for Level 1**
- Level 1 questions allow up to 3 attempts per atom
- Each attempt can use a different question type
- System must generate NEW questions for attempts 2 and 3

### 2. **Question Generation Rules**

#### **Attempt 1: Initial Question**
- User selects question type (multiple_choice, true_false, fill_in_blank, flashcard, matching)
- System generates question of selected type
- Question is stored in DynamoDB for evaluation

#### **Attempt 2-3: Retry Questions**
- User selects question type for retry attempt
- System ALWAYS generates a NEW question based on the following logic:

**Case A - Different Question Type Selected:**
- If user selects a different question type than previous attempt
- Generate completely new question of the newly selected type
- Clear/replace the previous question in DynamoDB storage
- Example: Attempt 1 was "multiple_choice", Attempt 2 selects "true_false"

**Case B - Same Question Type Selected:**
- If user selects the same question type as previous attempt
- Generate a NEW question of the same type with different content/options
- Ensure the new question is sufficiently different to prevent answer memorization
- Use question variation logic to avoid repetition of exact wording, options, or structure
- Example: Both attempts use "multiple_choice" but with different questions and options

**Special Case - Attempt 1 and 3 Same Type:**
- If attempt 1 uses "multiple_choice", attempt 2 uses "true_false", and attempt 3 uses "multiple_choice"
- System checks against ALL previous attempts, not just the immediate previous one
- Generates a NEW "multiple_choice" question that differs from BOTH attempt 1 and attempt 2
- Prevents any repetition across the entire 3-attempt sequence
- Enhanced logging tracks all previous question types for comprehensive variation

## Technical Implementation

### 1. **Core Method: `ShouldGenerateNewQuestionForLevel1Retry`**

Located in: `UnifiedReviewOrchestrationService.cs`

```csharp
private async Task<QuestionGenerationDecision> ShouldGenerateNewQuestionForLevel1Retry(
    string sessionId,
    string atomId,
    int level,
    string requestedQuestionType,
    UnifiedAtomProgress currentAtom,
    ILambdaContext context)
```

**Logic Flow:**
1. **Level Check**: Only applies retry logic for Level 1
2. **Attempt Analysis**: Determines current attempt number (1, 2, or 3)
3. **Question Type Comparison**: Compares requested type with previous attempt type
4. **Decision Making**: Returns whether to generate new question and reasoning

**Decision Matrix:**
- **Attempt 1**: Generate if no question exists, or if type mismatch with existing
- **Attempt 2-3**: ALWAYS generate new question (both Case A and Case B)
- **Attempt 4+**: Should not happen (max 3 attempts), handled gracefully

### 2. **Enhanced Question Request: `CreateEnhancedLevel1Request`**

```csharp
private Level1QuestionRequest CreateEnhancedLevel1Request(
    string atomId,
    UnifiedAtomProgress currentAtom,
    string requestedQuestionType,
    ILambdaContext context)
```

**Features:**
- Includes retry context information
- Sets `AvoidRepetition = true` for retry attempts
- Passes previous question type information to Python Lambda
- Enables the Python Lambda to generate varied content

### 3. **Question Storage with Replacement**

**Key Changes:**
- Questions are stored with session/atom/level as composite key
- New questions automatically overwrite existing questions
- Retry context is logged for debugging
- Success messages indicate retry attempt number

### 4. **Attempt Tracking**

**Existing Methods Enhanced:**
- `GetCurrentAttemptNumber()`: Returns 1, 2, or 3 for Level 1
- `GetLastQuestionType()`: Returns question type from previous attempt
- Level 1 attempts stored in `currentAtom.Level1Attempts` list

## Database Schema

### UnifiedSessionQuestion Table
```
SessionId (String) - Partition Key
AtomId_Level (String) - Sort Key (format: "atomId_1")
QuestionId (String)
QuestionType (String)
QuestionContent (String)
CorrectAnswer (String)
QuestionData (String) - JSON serialized question details
GeneratedAt (DateTime)
UserId (String)
GeneratedBy (String)
IsAnswered (Boolean)
```

**Key Behavior:**
- Each session/atom/level combination has exactly ONE question at a time
- New questions overwrite existing questions automatically
- No manual deletion required - DynamoDB handles replacement

## API Behavior

### Question Generation Endpoint
`POST /reviews/unified/sessions/{sessionId}/questions`

**Request:**
```json
{
  "userId": "user-id",
  "atomId": "atom-id", 
  "level": 1,
  "questionType": "true_false"
}
```

**Response Messages:**
- **Attempt 1**: "Generated {questionType} question"
- **Retry Attempts**: "New {questionType} question generated for retry attempt {attemptNumber}"

### Answer Submission Endpoint
`POST /reviews/unified/sessions/{sessionId}/answers`

**Incorrect Answer Response:**
```json
{
  "success": true,
  "data": {
    "nextAction": "select_question_type",
    "messages": ["Try again! Attempt 1/3. Please select a question type for a new question."]
  }
}
```

## Logging and Debugging

### Key Log Messages

**Question Generation Decision:**
```
[UnifiedReview] Level 1 retry analysis - Attempt: 2, RequestedType: true_false
[UnifiedReview] Attempt 2: Different question type selected (previous: multiple_choice, requested: true_false), generating new question
```

**Question Storage:**
```
[UnifiedReview] Generated new Level 1 question for retry attempt 2 - Type: true_false
[UnifiedReview] Successfully generated and stored Level 1 true_false question for atom {atomId} (attempt 2)
```

**Decision Reasoning:**
- Each decision includes detailed reasoning for debugging
- Attempt numbers and question types are logged
- Previous question information is tracked

## Testing

### Test Script: `test_level1_retry_logic.py`

**Test Scenarios:**
1. **Attempt 1**: Generate multiple_choice question
2. **Attempt 2**: Select true_false (different type) → Verify new question generated
3. **Attempt 3**: Select true_false (same type) → Verify variation generated

**Validation Checks:**
- Question IDs are different between attempts
- Question text content varies between attempts
- Question types match user selections
- API messages indicate retry context

## Error Handling

### Edge Cases Handled:
1. **No existing question**: Generate new question normally
2. **Attempt limit exceeded**: Gracefully handle (should not happen)
3. **Missing question type**: Default to multiple_choice
4. **Database storage failure**: Return error response
5. **Python Lambda failure**: Log error and return fallback

### Fallback Behavior:
- If question generation fails, system logs error but continues
- If storage fails, user gets clear error message
- If attempt tracking fails, defaults to attempt 1

## Performance Considerations

### Optimizations:
1. **Single Database Call**: Question existence check combined with retrieval
2. **Efficient Overwrite**: No manual deletion required
3. **Minimal Data Transfer**: Only essential question data stored
4. **Async Operations**: All database operations are asynchronous

### Monitoring:
- Question generation time tracked
- Retry attempt patterns logged
- Database operation success rates monitored
- Python Lambda response times tracked

## Future Enhancements

### Potential Improvements:
1. **Question Similarity Scoring**: Ensure generated variations are sufficiently different
2. **User Preference Learning**: Track which question types users prefer for retries
3. **Adaptive Difficulty**: Adjust question difficulty based on retry patterns
4. **Question Pool Management**: Pre-generate question variations for faster response

### Analytics Opportunities:
1. **Retry Pattern Analysis**: Which question types are most effective for retries
2. **Success Rate Tracking**: Effectiveness of different question type combinations
3. **User Behavior Insights**: How users choose question types for retries
4. **Content Quality Metrics**: Which atoms require the most retries
