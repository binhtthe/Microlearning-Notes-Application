hot-reloader-client.ts:124 Console was cleared
client.ts:57  ./src/components/review/level2/Level2ProgressSidebar.tsx:1:3
Parsing ecmascript source code failed
> 1 |  @'use client';
    |   ^^^^^^^^^^^^
  2 |
  3 | import React from 'react';
  4 | import {

Expected ident
nextJsHandleConsoleError @ client.ts:57
handleErrors @ hot-reloader-client.ts:217
processMessage @ hot-reloader-client.ts:302
(anonymous) @ hot-reloader-client.ts:90
handleMessage @ websocket.ts:67
client.ts:57  ./src/components/review/level2/Level2SessionContent.tsx:8:1
Export Level2ProgressSidebar doesn't exist in target module
   6 | import { useLevel2Session } from '@/hooks/useLevel2Session';
   7 | import { Level2SessionHeader } from './Level2SessionHeader';
>  8 | import { Level2ProgressSidebar } from './Level2ProgressSidebar';
     | ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
   9 | import { Level2QuestionDisplay } from './Level2QuestionDisplay';
  10 | import { Level2FeedbackDisplay } from './Level2FeedbackDisplay';
  11 |

The export Level2ProgressSidebar was not found in module [project]/src/components/review/level2/Level2ProgressSidebar.tsx [app-client] (ecmascript).
The module has no exports at all.
All exports of the module are statically known (It doesn't have dynamic exports). So it's known statically that the requested export doesn't exist.
nextJsHandleConsoleError @ client.ts:57
handleErrors @ hot-reloader-client.ts:217
processMessage @ hot-reloader-client.ts:302
(anonymous) @ hot-reloader-client.ts:90
handleMessage @ websocket.ts:67
client.ts:57  ./src/components/review/level2/Level2SessionContent.tsx:8:1
Export Level2ProgressSidebar doesn't exist in target module
   6 | import { useLevel2Session } from '@/hooks/useLevel2Session';
   7 | import { Level2SessionHeader } from './Level2SessionHeader';
>  8 | import { Level2ProgressSidebar } from './Level2ProgressSidebar';
     | ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
   9 | import { Level2QuestionDisplay } from './Level2QuestionDisplay';
  10 | import { Level2FeedbackDisplay } from './Level2FeedbackDisplay';
  11 |

The export Level2ProgressSidebar was not found in module [project]/src/components/review/level2/Level2ProgressSidebar.tsx [app-ssr] (ecmascript).
The module has no exports at all.
All exports of the module are statically known (It doesn't have dynamic exports). So it's known statically that the requested export doesn't exist.
nextJsHandleConsoleError @ client.ts:57
handleErrors @ hot-reloader-client.ts:217
processMessage @ hot-reloader-client.ts:302
(anonymous) @ hot-reloader-client.ts:90
handleMessage @ websocket.ts:67
turbopack-hot-reloader-common.ts:41 [Fast Refresh] rebuilding
