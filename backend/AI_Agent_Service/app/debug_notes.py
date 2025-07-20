# debug_notes.py - Script để debug notes issue

import boto3
import os
from datetime import datetime

# Setup
os.environ["AWS_REGION"] = "ap-southeast-1"
os.environ["NOTES_TABLE"] = "Notes"

def debug_notes_issue():
    print("🔍 DEBUGGING NOTES ISSUE")
    print("=" * 50)
    
    try:
        # Connect to DynamoDB
        dynamodb = boto3.resource("dynamodb", region_name="ap-southeast-1")
        table = dynamodb.Table("Notes")
        
        print("1️⃣ SCANNING ALL NOTES IN DATABASE...")
        
        # Scan tất cả notes
        response = table.scan()
        all_notes = response.get("Items", [])
        
        print(f"📊 Total notes in database: {len(all_notes)}")
        print()
        
        # Group by UserID
        users = {}
        for note in all_notes:
            user_id = note.get("UserId", "UNKNOWN")
            if user_id not in users:
                users[user_id] = []
            users[user_id].append(note)
        
        print("2️⃣ NOTES BY USER:")
        for user_id, notes in users.items():
            user_display = str(user_id)[:12] if user_id != "UNKNOWN" else "UNKNOWN"
            print(f"👤 User: {user_display}... → {len(notes)} notes")
            
            for i, note in enumerate(notes, 1):
                title = str(note.get("Title", "No Title"))[:50]
                note_id = str(note.get("NoteId", "No ID"))[:8]
                created_raw = note.get("CreatedAt", "No Date")
                created = str(created_raw)[:10] if created_raw != "No Date" else "No Date"
                print(f"   {i}. {title}... (ID: {note_id}..., Created: {created})")
            print()
        
        # Check for duplicates
        print("3️⃣ CHECKING FOR DUPLICATES...")
        titles = {}
        for note in all_notes:
            title = note.get("Title", "")
            if title in titles:
                titles[title].append(note)
            else:
                titles[title] = [note]
        
        duplicates = {title: notes for title, notes in titles.items() if len(notes) > 1}
        
        if duplicates:
            print(f"⚠️ Found {len(duplicates)} duplicate titles:")
            for title, notes in duplicates.items():
                print(f"   📝 '{str(title)[:50]}...' appears {len(notes)} times")
                for note in notes:
                    user_id = str(note.get("UserId", "UNKNOWN"))[:12]
                    note_id = str(note.get("NoteId", "UNKNOWN"))[:8]
                    print(f"      → User: {user_id}..., ID: {note_id}...")
        else:
            print("✅ No duplicate titles found")
        
        print()
        
        # Test specific user query
        print("4️⃣ TESTING USER-SPECIFIC QUERY...")
        
        # Lấy user_id đầu tiên để test
        if users:
            test_user_id = list(users.keys())[0]
            print(f"🧪 Testing with User ID: {test_user_id}")
            
            # Test GSI query
            try:
                gsi_response = table.query(
                    IndexName="UserNotesIndex",
                    KeyConditionExpression=boto3.dynamodb.conditions.Key("UserId").eq(test_user_id)
                )
                gsi_notes = gsi_response.get("Items", [])
                print(f"📊 GSI query result: {len(gsi_notes)} notes")
                
                # Test scan fallback
                scan_response = table.scan(
                    FilterExpression=boto3.dynamodb.conditions.Key("UserId").eq(test_user_id)
                )
                scan_notes = scan_response.get("Items", [])
                print(f"📊 Scan query result: {len(scan_notes)} notes")
                
                if len(gsi_notes) != len(scan_notes):
                    print("⚠️ GSI và Scan results khác nhau!")
                    print("   → GSI có thể out of sync")
                else:
                    print("✅ GSI và Scan results khớp nhau")
                    
            except Exception as e:
                print(f"❌ Error testing queries: {e}")
        
        print()
        print("5️⃣ RECOMMENDATIONS:")
        
        if len(all_notes) > 2:
            print("⚠️ Database có nhiều hơn 2 notes như UI hiển thị")
            print("   → Có thể UI chỉ hiển thị notes của 1 user")
            print("   → Agent đang query tất cả notes hoặc wrong user")
            
        if duplicates:
            print("⚠️ Có duplicate notes trong database")
            print("   → Nên cleanup duplicate entries")
            
        print("✅ Check user_id được pass cho agent khi query")
        print("✅ Verify agent đang dùng đúng user_id filter")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    debug_notes_issue()