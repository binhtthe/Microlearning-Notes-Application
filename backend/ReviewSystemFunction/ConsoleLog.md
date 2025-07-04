 Frontend: Received Level 3 session data: Objectdata: {sessionId: '7cd4256a-562e-4e39-aa09-d6ac025e203c', atomsToReview: Array(15), totalAtoms: 15, estimatedTimeMinutes: 300, currentAtomId: 'a7b8c9d0-e1f2-3456-abcd-789012345678', …}message: "Success"success: truetimestamp: "2025-06-30T02:39:41.4545284Z"[[Prototype]]: Object
useLevel3Session.ts:135 ✅ Level 3 session initialized: ObjectatomsToReview: (15) [{…}, {…}, {…}, {…}, {…}, {…}, {…}, {…}, {…}, {…}, {…}, {…}, {…}, {…}, {…}]currentAtomId: "a7b8c9d0-e1f2-3456-abcd-789012345678"estimatedTimeMinutes: 300message: "Level 3 session retrieved with 0/15 atoms completed"progress: {currentAtomIndex: 0, totalAtoms: 15, completedAtoms: 0, totalAnswers: 0, correctAnswers: 0, …}sessionId: "7cd4256a-562e-4e39-aa09-d6ac025e203c"settings: {showHints: true, useRAGContext: true, maxCharacters: 2000, minWords: 100, useAIEvaluation: true, …}totalAtoms: 15[[Prototype]]: Object
Level3SessionContent.tsx:28 ✅ Session initialized, now loading question for atom: a7b8c9d0-e1f2-3456-abcd-789012345678
useLevel3Session.ts:153 📝 Loading Level 3 question for atom: a7b8c9d0-e1f2-3456-abcd-789012345678
level3ApiService.ts:274 📝 Getting Level 3 question for atom: a7b8c9d0-e1f2-3456-abcd-789012345678
2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/reviews/level3/questions:1   Failed to load resource: the server responded with a status of 400 ()
intercept-console-error.ts:40  ❌ Frontend: Failed to get Level 3 question: 400 {"success":false,"message":"Missing required parameters: sessionId and atomId are required","timestamp":"2025-06-30T02:39:41.8517549Z"}
error @ intercept-console-error.ts:40
intercept-console-error.ts:40  Failed to load Level 3 question: Error: Failed to get Level 3 question: 400 - {"success":false,"message":"Missing required parameters: sessionId and atomId are required","timestamp":"2025-06-30T02:39:41.8517549Z"}
    at Object.getQuestion (level3ApiService.ts:294:13)
    at async useLevel3Session.useCallback[loadQuestion] [as loadQuestion] (useLevel3Session.ts:154:32)
error @ intercept-console-error.ts:40
level3:1  [Deprecation] -ms-high-contrast is in the process of being deprecated. Please see https://blogs.windows.com/msedgedev/2024/04/29/deprecating-ms-high-contrast/ for tips on updating to the new Forced Colors Mode standard.
[NEW] Explain Console errors by using Copilot in Edge: click
         
         to explain an error. 
        Learn more
        Don't show again