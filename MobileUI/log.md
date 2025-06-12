Making API request: {"hasBody": false, "headers": ["Content-Type", "Accept", "Authorization"], "method": "GET", "url": "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notes/current-user"}
 LOG  📡 API response received: {"headers": {"apigw-requestid": "MCnosjuOSQ0EMrA=", "content-length": "28", "content-type": "application/json", "date": "Thu, 12 Jun 2025 07:48:07 GMT"}, "ok": false, "status": 404, "statusText": ""}   
 LOG  📄 Raw response text: {"message":"Note not found"}
 LOG  ✅ Parsed JSON data: ["message"]
 LOG  🔄 Final API result: {"errorMessage": "Note not found", "hasData": false, "hasError": true, "status": 404}
 LOG  🆔 Backend user ID check: null
 LOG  🔄 Starting to fetch notes...
 LOG  🌐 Making API request: {"hasBody": false, "headers": ["Content-Type", "Accept", "Authorization"], "method": "GET", "url": "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notes?page=1&pageSize=10&includeArchived=false"}
 LOG  📡 API response received: {"headers": {"apigw-requestid": "MCnoxiSWyQ0EMWg=", "content-length": "173", "content-type": "application/json", "date": "Thu, 12 Jun 2025 07:48:07 GMT"}, "ok": true, "status": 200, "statusText": ""}   
 LOG  📄 Raw response text: {"success":true,"data":{"notes":[],"totalCount":0,"page":1,"pageSize":10,"totalPages":0},"message":"Notes retrieved successfully","timestamp":"2025-06-12T07:48:07.8189904Z"}
 LOG  ✅ Parsed JSON data: ["success", "data", "message", "timestamp"]        
 LOG  🔄 Final API result: {"errorMessage": undefined, "hasData": true, "hasError": false, "status": 200}
 LOG  📡 Raw notes API response: {"dataExists": true, "dataStructure": ["success", "data", "message", "timestamp"], "error": null, "status": 200, "success": true}
 LOG  📊 Notes data structure: {"hasNotes": true, "notesCount": 0, "page": 1, "pageSize": 10, "totalCount": 0}
 LOG  ℹ️ No notes found in response
 LOG  🌐 Making API request: {"hasBody": false, "headers": ["Content-Type", "Accept", "Authorization"], "method": "GET", "url": "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notes/statistics"}
 LOG  📡 API response received: {"headers": {"apigw-requestid": "MCno0jOhSQ0EM2w=", "content-length": "28", "content-type": "application/json", "date": "Thu, 12 Jun 2025 07:48:08 GMT"}, "ok": false, "status": 404, "statusText": ""}   
 LOG  📄 Raw response text: {"message":"Note not found"}
 LOG  ✅ Parsed JSON data: ["message"]
 LOG  🔄 Final API result: {"errorMessage": "Note not found", "hasData": false, "hasError": true, "status": 404}
