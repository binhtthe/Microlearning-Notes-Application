No older events at this moment. 
Retry
INIT_START Runtime Version: dotnet:8.v47	Runtime Version ARN: arn:aws:lambda:ap-southeast-1::runtime:7c4f52ff2ae949a1b7a3f3b2dc97ef8b9570683404a7afd8c7cd093822c1a526
START RequestId: c263a2da-3a91-405c-9624-0ad13a8e53f0 Version: $LATEST
2025-06-30T02:39:39.854Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	Processing GET /reviews/level3/sessions/7cd4256a-562e-4e39-aa09-d6ac025e203c
2025-06-30T02:39:39.934Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3Handler] Getting Level 3 session status for session: 7cd4256a-562e-4e39-aa09-d6ac025e203c
2025-06-30T02:39:39.934Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting Level 3 session by ID: 7cd4256a-562e-4e39-aa09-d6ac025e203c
2025-06-30T02:39:41.152Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Session has 15 stored atom IDs
2025-06-30T02:39:41.152Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Retrieving atoms: a7b8c9d0-e1f2-3456-abcd-789012345678, d0e1f2g3-h4i5-6789-defg-012345678901, 00cd52c1-d633-4799-8826-2a3312f2c286, 4ad51566-4c4e-4be4-a6a5-309d2f8ce300, 788abebd-740c-4340-bdb2-a450ebe5bc4e, b2c3d4e5-f6g7-8901-bcde-f23456789012, k1l2m3n4-o5p6-7890-klmn-123456789012, p6q7r8s9-t0u1-2345-pqrs-678901234567, t0u1v2w3-x4y5-6789-tuvw-012345678901, c9d0e1f2-g3h4-5678-cdef-901234567890, e5f6g7h8-i9j0-1234-efgh-567890123456, n4o5p6q7-r8s9-0123-nopq-456789012345, j0k1l2m3-n4o5-6789-jklm-012345678901, b8c9d0e1-f2g3-4567-bcde-890123456789, r8s9t0u1-v2w3-4567-rstu-890123456789
2025-06-30T02:39:41.153Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: a7b8c9d0-e1f2-3456-abcd-789012345678
2025-06-30T02:39:41.153Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom a7b8c9d0-e1f2-3456-abcd-789012345678 from table Atoms
2025-06-30T02:39:41.253Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: a7b8c9d0-e1f2-3456-abcd-789012345678
2025-06-30T02:39:41.253Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: d0e1f2g3-h4i5-6789-defg-012345678901
2025-06-30T02:39:41.253Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom d0e1f2g3-h4i5-6789-defg-012345678901 from table Atoms
2025-06-30T02:39:41.272Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: d0e1f2g3-h4i5-6789-defg-012345678901
2025-06-30T02:39:41.272Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: 00cd52c1-d633-4799-8826-2a3312f2c286
2025-06-30T02:39:41.272Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom 00cd52c1-d633-4799-8826-2a3312f2c286 from table Atoms
2025-06-30T02:39:41.292Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: 00cd52c1-d633-4799-8826-2a3312f2c286
2025-06-30T02:39:41.292Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: 4ad51566-4c4e-4be4-a6a5-309d2f8ce300
2025-06-30T02:39:41.292Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom 4ad51566-4c4e-4be4-a6a5-309d2f8ce300 from table Atoms
2025-06-30T02:39:41.296Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: 4ad51566-4c4e-4be4-a6a5-309d2f8ce300
2025-06-30T02:39:41.296Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: 788abebd-740c-4340-bdb2-a450ebe5bc4e
2025-06-30T02:39:41.296Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom 788abebd-740c-4340-bdb2-a450ebe5bc4e from table Atoms
2025-06-30T02:39:41.315Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: 788abebd-740c-4340-bdb2-a450ebe5bc4e
2025-06-30T02:39:41.315Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: b2c3d4e5-f6g7-8901-bcde-f23456789012
2025-06-30T02:39:41.315Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom b2c3d4e5-f6g7-8901-bcde-f23456789012 from table Atoms
2025-06-30T02:39:41.332Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: b2c3d4e5-f6g7-8901-bcde-f23456789012
2025-06-30T02:39:41.332Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: k1l2m3n4-o5p6-7890-klmn-123456789012
2025-06-30T02:39:41.332Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom k1l2m3n4-o5p6-7890-klmn-123456789012 from table Atoms
2025-06-30T02:39:41.336Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: k1l2m3n4-o5p6-7890-klmn-123456789012
2025-06-30T02:39:41.336Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: p6q7r8s9-t0u1-2345-pqrs-678901234567
2025-06-30T02:39:41.336Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom p6q7r8s9-t0u1-2345-pqrs-678901234567 from table Atoms
2025-06-30T02:39:41.352Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: p6q7r8s9-t0u1-2345-pqrs-678901234567
2025-06-30T02:39:41.352Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: t0u1v2w3-x4y5-6789-tuvw-012345678901
2025-06-30T02:39:41.352Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom t0u1v2w3-x4y5-6789-tuvw-012345678901 from table Atoms
2025-06-30T02:39:41.372Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: t0u1v2w3-x4y5-6789-tuvw-012345678901
2025-06-30T02:39:41.372Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: c9d0e1f2-g3h4-5678-cdef-901234567890
2025-06-30T02:39:41.372Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom c9d0e1f2-g3h4-5678-cdef-901234567890 from table Atoms
2025-06-30T02:39:41.376Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: c9d0e1f2-g3h4-5678-cdef-901234567890
2025-06-30T02:39:41.376Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: e5f6g7h8-i9j0-1234-efgh-567890123456
2025-06-30T02:39:41.376Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom e5f6g7h8-i9j0-1234-efgh-567890123456 from table Atoms
2025-06-30T02:39:41.392Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: e5f6g7h8-i9j0-1234-efgh-567890123456
2025-06-30T02:39:41.392Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: n4o5p6q7-r8s9-0123-nopq-456789012345
2025-06-30T02:39:41.392Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom n4o5p6q7-r8s9-0123-nopq-456789012345 from table Atoms
2025-06-30T02:39:41.395Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: n4o5p6q7-r8s9-0123-nopq-456789012345
2025-06-30T02:39:41.395Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: j0k1l2m3-n4o5-6789-jklm-012345678901
2025-06-30T02:39:41.395Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom j0k1l2m3-n4o5-6789-jklm-012345678901 from table Atoms
2025-06-30T02:39:41.415Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: j0k1l2m3-n4o5-6789-jklm-012345678901
2025-06-30T02:39:41.415Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: b8c9d0e1-f2g3-4567-bcde-890123456789
2025-06-30T02:39:41.415Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom b8c9d0e1-f2g3-4567-bcde-890123456789 from table Atoms
2025-06-30T02:39:41.432Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: b8c9d0e1-f2g3-4567-bcde-890123456789
2025-06-30T02:39:41.433Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Attempting to get atom: r8s9t0u1-v2w3-4567-rstu-890123456789
2025-06-30T02:39:41.433Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Getting atom r8s9t0u1-v2w3-4567-rstu-890123456789 from table Atoms
2025-06-30T02:39:41.438Z	c263a2da-3a91-405c-9624-0ad13a8e53f0	info	[Level3] Successfully retrieved atom: r8s9t0u1-v2w3-4567-rstu-890123456789
END RequestId: c263a2da-3a91-405c-9624-0ad13a8e53f0
REPORT RequestId: c263a2da-3a91-405c-9624-0ad13a8e53f0	Duration: 2336.85 ms	Billed Duration: 2337 ms	Memory Size: 256 MB	Max Memory Used: 101 MB	Init Duration: 456.59 ms	
START RequestId: 99a04182-ecd0-41ba-8d93-b5a748d5b2bd Version: $LATEST
2025-06-30T02:39:41.849Z	99a04182-ecd0-41ba-8d93-b5a748d5b2bd	info	Processing POST /reviews/level3/questions
2025-06-30T02:39:41.850Z	99a04182-ecd0-41ba-8d93-b5a748d5b2bd	info	[Level3Handler] Getting Level 3 question
END RequestId: 99a04182-ecd0-41ba-8d93-b5a748d5b2bd
REPORT RequestId: 99a04182-ecd0-41ba-8d93-b5a748d5b2bd	Duration: 25.56 ms	Billed Duration: 26 ms	Memory Size: 256 MB	Max Memory Used: 101 MB	