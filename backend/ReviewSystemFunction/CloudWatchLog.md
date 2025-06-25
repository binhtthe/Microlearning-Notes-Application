INIT_START Runtime Version: dotnet:8.v44	Runtime Version ARN: arn:aws:lambda:ap-southeast-1::runtime:e9cc5983739f3f8db00be02000e24fce69472eb5019d7e92d08fdef432b6370a
START RequestId: 24c0069d-d7e4-473a-a891-ba383f94006e Version: $LATEST
2025-06-23T18:26:38.766Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	Processing POST /reviews/level1/sessions
2025-06-23T18:26:38.904Z	24c0069d-d7e4-473a-a891-ba383f94006e	warn	No user ID found in JWT claims or Authorization header
2025-06-23T18:26:38.904Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	Using user ID: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6
2025-06-23T18:26:38.904Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Starting Level 1 session for user: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6
2025-06-23T18:26:38.905Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Starting Level 1 session for user: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6
2025-06-23T18:26:38.905Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1SessionCheck] Checking for today's session for user: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6
2025-06-23T18:26:38.946Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1SessionCheck] Searching for sessions between 2025-06-23T00:00:00.000Z and 2025-06-24T00:00:00.000Z
2025-06-23T18:26:38.946Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1SessionCheck] Using table: ReviewSessions
2025-06-23T18:26:38.946Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1SessionCheck] Executing scan with filter: UserId = :userId AND SessionType = :sessionType AND CreatedAt BETWEEN :startDate AND :endDate AND #status = :status
2025-06-23T18:26:40.326Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1SessionCheck] Scan returned 1 items
2025-06-23T18:26:40.326Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1SessionCheck] Found session item with SessionId: fc698f1e-c5dc-4060-aa2b-d6f0118116f8
2025-06-23T18:26:40.785Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1SessionCheck] Mapped to session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, Status: active, CreatedAt: 6/23/2025 6:26:38 PM
2025-06-23T18:26:40.785Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Found existing session for today: fc698f1e-c5dc-4060-aa2b-d6f0118116f8
2025-06-23T18:26:40.786Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Getting atoms for Level 1 review for user: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6, maxAtoms: 15
2025-06-23T18:26:40.786Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Querying database for Level 1 ready atoms for user: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6
2025-06-23T18:26:40.865Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Database scan returned 9 items
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: y5z6a7b8-c9d0-1234-yzab-567890123456, Level1Status: Active, Priority: 0.6, Level: 1
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: q7r8s9t0-u1v2-3456-qrst-789012345678, Level1Status: Active, Priority: 0.8, Level: 1
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: test-atom-002, Level1Status: Active, Priority: 0.95, Level: 1
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: w3x4y5z6-a7b8-9012-wxyz-345678901234, Level1Status: Active, Priority: 0.8, Level: 1
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: 788abebd-740c-4340-bdb2-a450ebe5bc4e, Level1Status: Active, Priority: 0.5, Level: 1
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: 00cd52c1-d633-4799-8826-2a3312f2c286, Level1Status: Active, Priority: 0.5, Level: 1
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: i9j0k1l2-m3n4-5678-ijkl-901234567890, Level1Status: Active, Priority: 0.7, Level: 1
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: l2m3n4o5-p6q7-8901-lmno-234567890123, Level1Status: Active, Priority: 0.8, Level: 1
2025-06-23T18:26:41.025Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Mapped atom: s9t0u1v2-w3x4-5678-stuv-901234567890, Level1Status: Active, Priority: 0.7, Level: 1
2025-06-23T18:26:41.026Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Retrieved 9 atoms from database
2025-06-23T18:26:41.026Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] After filtering, 9 atoms are ready for Level 1 review
2025-06-23T18:26:41.043Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Final result: 9 atoms for Level 1 review (requested: 15)
2025-06-23T18:26:41.043Z	24c0069d-d7e4-473a-a891-ba383f94006e	warn	[Level1] Expected 15 atoms but only found 9. Database returned 9, filtered to 9
2025-06-23T18:26:41.043Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] 0 atoms were filtered out:
2025-06-23T18:26:41.045Z	24c0069d-d7e4-473a-a891-ba383f94006e	info	[Level1] Session started successfully with 9 atoms. Session ID: fc698f1e-c5dc-4060-aa2b-d6f0118116f8
END RequestId: 24c0069d-d7e4-473a-a891-ba383f94006e
REPORT RequestId: 24c0069d-d7e4-473a-a891-ba383f94006e	Duration: 3119.20 ms	Billed Duration: 3120 ms	Memory Size: 256 MB	Max Memory Used: 107 MB	Init Duration: 331.81 ms	
START RequestId: 0cc9a7aa-f932-4bfc-93e7-b744025d67d8 Version: $LATEST
2025-06-23T18:26:52.301Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	Processing POST /reviews/level1/sessions/fc698f1e-c5dc-4060-aa2b-d6f0118116f8/responses
2025-06-23T18:26:52.305Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Submitting Level 1 response for session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.305Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Getting attempt count for session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.305Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Getting attempt count for session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.366Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Table AtomAttempts exists
2025-06-23T18:26:52.404Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Executing scan for attempt count - Session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, Atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.423Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Found 0 attempts for atom y5z6a7b8-c9d0-1234-yzab-567890123456 in session fc698f1e-c5dc-4060-aa2b-d6f0118116f8
2025-06-23T18:26:52.424Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Found 0 attempts for atom y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.424Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Current attempts for atom y5z6a7b8-c9d0-1234-yzab-567890123456: 0/3
2025-06-23T18:26:52.424Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Validation passed. Saving response...
2025-06-23T18:26:52.444Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	Saved Level 1 response for session fc698f1e-c5dc-4060-aa2b-d6f0118116f8, atom y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.444Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Recording attempt for session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.444Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Getting attempt count for session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.444Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Getting attempt count for session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.484Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Table AtomAttempts exists
2025-06-23T18:26:52.484Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Executing scan for attempt count - Session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, Atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.490Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Found 0 attempts for atom y5z6a7b8-c9d0-1234-yzab-567890123456 in session fc698f1e-c5dc-4060-aa2b-d6f0118116f8
2025-06-23T18:26:52.491Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Found 0 attempts for atom y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.504Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Saving attempt for session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8, atom: y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.523Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Table AtomAttempts exists
2025-06-23T18:26:52.524Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Putting item to table AtomAttempts with AttemptId: fc698f1e-c5dc-4060-aa2b-d6f0118116f8#y5z6a7b8-c9d0-1234-yzab-567890123456#1#202506231826525246
2025-06-23T18:26:52.543Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Strategy3] Successfully saved attempt for atom y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.544Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Successfully recorded attempt #1 for atom y5z6a7b8-c9d0-1234-yzab-567890123456
2025-06-23T18:26:52.544Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1Strategy3] Response saved. Calling Level 1 review session service...
2025-06-23T18:26:52.544Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1] Submitting Level 1 response for session: fc698f1e-c5dc-4060-aa2b-d6f0118116f8
2025-06-23T18:26:52.544Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	info	[Level1] Retrieving Level 1 session from database: fc698f1e-c5dc-4060-aa2b-d6f0118116f8
2025-06-23T18:26:52.643Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	fail	[Level1] Error mapping DynamoDB item to Level1ReviewSession: Value cannot be null. (Parameter 'source')
2025-06-23T18:26:52.645Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	fail	[Level1Strategy3] Error submitting Level 1 response: Value cannot be null. (Parameter 'source')
2025-06-23T18:26:52.765Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	fail	[Level1Strategy3] Stack trace:    at System.Linq.ThrowHelper.ThrowArgumentNullException(ExceptionArgument argument)
   at System.Linq.Enumerable.ToList[TSource](IEnumerable`1 source)
   at ReviewSystemFunction.Services.Level1.Level1ReviewSessionService.MapDynamoDbItemToLevel1Session(Dictionary`2 item, ILambdaContext context) in /home/runner/work/MicrolearningNoteStudyApp/MicrolearningNoteStudyApp/backend/ReviewSystemFunction/Services/Level1/Level1ReviewSessionService.cs:line 603
   at ReviewSystemFunction.Services.Level1.Level1ReviewSessionService.GetLevel1SessionFromDbAsync(String sessionId, ILambdaContext context) in /home/runner/work/MicrolearningNoteStudyApp/MicrolearningNoteStudyApp/backend/ReviewSystemFunction/Services/Level1/Level1ReviewSessionService.cs:line 596
   at ReviewSystemFunction.Services.Level1.Level1ReviewSessionService.SubmitLevel1ResponseAsync(String sessionId, SubmitLevel1ResponseRequest request, ILambdaContext context) in /home/runner/work/MicrolearningNoteStudyApp/MicrolearningNoteStudyApp/backend/ReviewSystemFunction/Services/Level1/Level1ReviewSessionService.cs:line 184
   at ReviewSystemFunction.Handlers.Level1.Level1ReviewSessionHandler.SubmitLevel1ResponseAsync(String sessionId, SubmitLevel1ResponseRequest request, ILambdaContext context) in /home/runner/work/MicrolearningNoteStudyApp/MicrolearningNoteStudyApp/backend/ReviewSystemFunction/Handlers/Level1/Level1ReviewSessionHandler.cs:line 206
2025-06-23T18:26:52.765Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	fail	[Level1Strategy3] Inner exception: 
2025-06-23T18:26:52.766Z	0cc9a7aa-f932-4bfc-93e7-b744025d67d8	fail	Error submitting Level 1 response: Value cannot be null. (Parameter 'source')
END RequestId: 0cc9a7aa-f932-4bfc-93e7-b744025d67d8
REPORT RequestId: 0cc9a7aa-f932-4bfc-93e7-b744025d67d8	Duration: 504.50 ms	Billed Duration: 505 ms	Memory Size: 256 MB	Max Memory Used: 111 MB	