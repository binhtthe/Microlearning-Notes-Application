# Unified Review System Database Schema

## Overview

This document describes the database schema for the unified review system that replaces the individual Level 1, 2, and 3 session systems with a single cohesive architecture.

## Design Principles

- **Single Session Architecture**: One unified session handles all 3 levels in sequence
- **Rich Progression Tracking**: Detailed atom progression through Level 1→2→3 flow
- **Attempt Limits**: Level 1 (3 attempts), Level 2&3 (1 attempt each)
- **Consolidated Data**: Eliminates data duplication across individual level systems

## Tables

### 1. UnifiedReviewSessions

**Purpose**: Main session table that replaces Level1Sessions, Level2Sessions, Level3Sessions

**Primary Key**: SessionId (String)

**Attributes**:
```
SessionId (String, PK) - Unique session identifier
UserId (String, GSI) - User who owns the session
StartTime (String, GSI Range) - Session start timestamp (ISO format)
EndTime (String, Optional) - Session end timestamp (ISO format)
Status (String) - "active", "completed", "abandoned"
CurrentAtomIndex (Number) - Index of current atom being reviewed (0-based)
AtomProgresses (String, JSON) - Array of UnifiedAtomProgress objects
Settings (String, JSON) - UnifiedSessionSettings object
Metrics (String, JSON) - UnifiedSessionMetrics object
LastActivityTime (String) - Last user activity timestamp
TTL (Number) - DynamoDB TTL for automatic cleanup (7 days)
```

**Global Secondary Indexes**:
- `UserIdIndex`: UserId (Hash) + StartTime (Range) - Query user's sessions by date

**Sample AtomProgresses JSON Structure**:
```json
[
  {
    "atomId": "atom_123",
    "title": "React Hooks",
    "content": "React Hooks allow you to use state...",
    "noteId": "note_456",
    "startingLevel": 1,
    "currentLevel": 2,
    "maxLevelReached": 1,
    "isCompleted": false,
    "level1Attempts": [
      {
        "attemptId": "attempt_789",
        "attemptNumber": 1,
        "level": 1,
        "timestamp": "2024-01-15T10:30:00Z",
        "questionType": "multiple_choice",
        "userAnswer": "A",
        "isCorrect": true,
        "score": 100,
        "responseTimeMs": 5000,
        "evaluationResult": { ... }
      }
    ],
    "level2Attempts": [],
    "level3Attempts": [],
    "currentQuestion": {
      "questionId": "q_456",
      "level": 2,
      "questionType": "free_text",
      "question": "Explain React Hooks in your own words...",
      ...
    },
    "level1Passed": true,
    "level2Passed": false,
    "level3Passed": false,
    "finalScore": 100,
    "completionStatus": "in_progress"
  }
]
```

### 2. UnifiedAttempts

**Purpose**: Individual attempt records that replace Level1Responses, Level2Responses, Level3Responses

**Primary Key**: AttemptId (String)

**Attributes**:
```
AttemptId (String, PK) - Unique attempt identifier
SessionId (String, GSI) - Parent session ID
AtomId (String, GSI) - Atom being attempted
Level (Number) - 1, 2, or 3
AttemptNumber (Number) - 1, 2, 3 for Level 1; always 1 for Level 2&3
Timestamp (String, GSI Range) - Attempt timestamp (ISO format)
QuestionType (String) - Type of question attempted
UserAnswer (String) - User's submitted answer
IsCorrect (Boolean) - Whether the answer was correct
Score (Number) - Score achieved (0-100)
ResponseTimeMs (Number) - Time taken to answer in milliseconds
EvaluationResult (String, JSON) - UnifiedEvaluationResult object
TTL (Number) - DynamoDB TTL for automatic cleanup (30 days)
```

**Global Secondary Indexes**:
- `SessionIdIndex`: SessionId (Hash) + Timestamp (Range) - Query attempts by session
- `AtomIdIndex`: AtomId (Hash) + Timestamp (Range) - Query attempts by atom

### 3. Atoms (Enhanced)

**Purpose**: Enhanced version of existing Atoms table with unified progression tracking

**Primary Key**: AtomId (Hash) + UserId (Range)

**New/Enhanced Attributes for Unified System**:
```
# Existing attributes remain unchanged
AtomId (String, PK)
UserId (String, PK)
Title (String)
Content (String)
NoteId (String)
Type (String)

# Enhanced progression tracking
CurrentLevel (Number) - 1, 2, or 3 (current review level)
MaxLevel (Number) - Maximum level this atom can reach (usually 3)
Priority (Number, GSI) - Priority score for review selection (0.0-1.0)
LastReviewDate (String, GSI Range) - Last review timestamp

# Level-specific status tracking
Level1Status (String) - "not_started", "in_progress", "completed", "failed"
Level2Status (String) - "locked", "not_started", "in_progress", "completed", "failed"
Level3Status (String) - "locked", "not_started", "in_progress", "completed", "failed"

# Level-specific attempt and score tracking
Level1AttemptCount (Number) - Total Level 1 attempts
Level1CorrectCount (Number) - Correct Level 1 attempts
LastLevel1QuestionType (String) - Last Level 1 question type used
LastLevel1Date (String) - Last Level 1 attempt date
BestLevel1Score (Number) - Best Level 1 score achieved

LastLevel2QuestionType (String) - Last Level 2 question type used
LastLevel2Date (String) - Last Level 2 attempt date
BestLevel2Score (Number) - Best Level 2 score achieved
Level3Unlocked (Boolean) - Whether Level 3 is unlocked

LastLevel3QuestionType (String) - Last Level 3 question type used
LastLevel3Date (String) - Last Level 3 attempt date
LastLevel3Score (Number) - Last Level 3 score achieved
Level3Mastered (Boolean) - Whether Level 3 mastery is achieved

# Mastery tracking (0.0 to 1.0)
Level1Mastery (Number) - Level 1 mastery score
Level2Mastery (Number) - Level 2 mastery score
Level3Mastery (Number) - Level 3 mastery score
HasAchievedFullMastery (Boolean) - Full mastery across all levels
```

**Global Secondary Indexes**:
- `UserIdPriorityIndex`: UserId (Hash) + Priority (Range) - Priority-based atom selection
- `UserIdLastReviewIndex`: UserId (Hash) + LastReviewDate (Range) - Review date queries

### 4. UnifiedSessionAnalytics

**Purpose**: Session performance analytics and reporting

**Primary Key**: AnalyticsId (String)

**Attributes**:
```
AnalyticsId (String, PK) - Unique analytics record ID
UserId (String, GSI) - User ID
Date (String, GSI Range) - Date in YYYY-MM-DD format
SessionId (String) - Related session ID
SessionMetrics (String, JSON) - Complete session metrics
DailyStats (String, JSON) - Daily aggregated statistics
WeeklyStats (String, JSON) - Weekly aggregated statistics
TTL (Number) - DynamoDB TTL for automatic cleanup (90 days)
```

## Migration Strategy

### Phase 1: Create New Tables
1. Deploy UnifiedReviewSessions table
2. Deploy UnifiedAttempts table
3. Deploy UnifiedSessionAnalytics table
4. Add new attributes to existing Atoms table

### Phase 2: Data Migration (if needed)
1. Migrate existing session data to unified format
2. Consolidate attempt records from individual level tables
3. Update atom progression data

### Phase 3: Cleanup
1. Remove individual level session tables:
   - Level1Sessions
   - Level2Sessions  
   - Level3Sessions
2. Remove individual level response tables:
   - Level1Responses
   - Level2Responses
   - Level3Responses

## Performance Considerations

### Read Patterns
- **Get Session**: Direct key lookup on SessionId
- **User Sessions**: Query UserIdIndex with date range
- **Session Attempts**: Query SessionIdIndex
- **Atom History**: Query AtomIdIndex
- **Priority Selection**: Query UserIdPriorityIndex

### Write Patterns
- **Session Updates**: Update session with new atom progress
- **Attempt Recording**: Insert new attempt record
- **Atom Progression**: Update atom status and mastery

### Capacity Planning
- **Sessions**: ~1KB per session, 7-day TTL
- **Attempts**: ~2KB per attempt, 30-day TTL
- **Analytics**: ~5KB per daily record, 90-day TTL

## Data Consistency

### Session State Management
- Session state is authoritative for current review progress
- Atom table is updated after session completion
- Attempt records provide detailed audit trail

### Concurrency Handling
- Single-user sessions eliminate most concurrency issues
- Optimistic locking on session updates
- Idempotent attempt recording

## Monitoring and Alerting

### Key Metrics
- Session completion rates
- Average session duration
- Level progression success rates
- Atom mastery achievement rates

### Alerts
- High session abandonment rates
- Unusual attempt patterns
- Performance degradation
- Data consistency issues

## Security Considerations

### Access Control
- User can only access their own sessions and attempts
- Admin access for analytics and monitoring
- API Gateway authentication and authorization

### Data Privacy
- Personal learning data encrypted at rest
- TTL ensures automatic data cleanup
- Audit trail for data access

## Backup and Recovery

### Point-in-Time Recovery
- Enabled on all tables
- 35-day recovery window

### Cross-Region Replication
- Consider for production environments
- Disaster recovery capabilities

### Data Export
- Regular exports for analytics
- Compliance and audit requirements
