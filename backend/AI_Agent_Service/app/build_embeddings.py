# build_embeddings_fixed.py

import time
from app.service_initializer import embedding_store, repo
from decimal import Decimal

def build_all_embeddings_fixed():
    """
    FIXED VERSION: Sử dụng composite key đúng (NoteId + UserId)
    """
    print("🚀 Starting to build embeddings for all notes (FIXED)...")
    
    try:
        # Scan trực tiếp từ DynamoDB table
        import boto3
        dynamodb = boto3.resource("dynamodb", region_name="ap-southeast-1")
        table = dynamodb.Table("Notes")
        
        print("📊 Scanning all notes in database...")
        response = table.scan()
        all_notes = response.get("Items", [])
        
        print(f"✅ Found {len(all_notes)} total notes")
        
        # Lọc notes chưa có embedding
        notes_without_embedding = []
        for note in all_notes:
            if "EmbeddingVector" not in note and "Content" in note:
                notes_without_embedding.append(note)
        
        print(f"🎯 Found {len(notes_without_embedding)} notes without embedding")
        
        if not notes_without_embedding:
            print("✅ All notes already have embeddings!")
            return
        
        # Tạo embedding cho từng note
        success_count = 0
        error_count = 0
        
        for i, note in enumerate(notes_without_embedding, 1):
            note_id = note["NoteId"]
            user_id = note["UserId"]  # ✅ Lấy UserId từ note
            content = note.get("Content", "")
            title = note.get("Title", "Untitled")
            
            print(f"\n📝 [{i}/{len(notes_without_embedding)}] Processing: {title}")
            print(f"   NoteId: {note_id}")
            print(f"   UserId: {user_id}")
            print(f"   Content length: {len(content)} chars")
            
            if not content.strip():
                print("   ⚠️  Skipping - empty content")
                continue
            
            try:
                # Tạo embedding
                print("   🔄 Creating embedding...")
                vector = embedding_store.embed_text(content)
                decimal_vector = [Decimal(str(x)) for x in vector]
                
                # ✅ FIXED: Lưu với composite key đúng
                print("   💾 Saving to DynamoDB...")
                composite_key = {
                    "NoteId": note_id,
                    "UserId": user_id  # ✅ Sử dụng composite key đúng
                }
                
                table.update_item(
                    Key=composite_key,
                    UpdateExpression="SET EmbeddingVector = :vec",
                    ExpressionAttributeValues={":vec": decimal_vector}
                )
                
                print("   ✅ Successfully saved embedding!")
                success_count += 1
                
                # Rate limiting
                if i % 3 == 0:
                    print("   ⏳ Pausing 2 seconds...")
                    time.sleep(2)
                    
            except Exception as e:
                error_count += 1
                print(f"   ❌ ERROR: {str(e)}")
                
                # Debug info
                print("   🔍 Note fields:")
                for key in note.keys():
                    print(f"     {key}: {type(note[key])}")
                continue
        
        print(f"\n🎉 COMPLETED!")
        print(f"✅ Success: {success_count}")
        print(f"❌ Errors: {error_count}")
        print(f"📊 Total processed: {success_count + error_count}")
        
        # Verify results
        print("\n🔍 Verifying results...")
        unique_users = set(note["UserId"] for note in all_notes if "UserId" in note)
        
        for user_id in sorted(unique_users):
            embeddings = repo.get_note_embeddings_by_user(user_id)
            print(f"   UserId {user_id}: {len(embeddings)} notes with embeddings")
            
            if embeddings:
                print("   📋 Sample embedded notes:")
                for emb in embeddings[:2]:
                    note = emb["note"]
                    print(f"     - {note.get('Title', 'No title')} ({len(emb['embedding'])} dims)")
        
    except Exception as e:
        print(f"❌ FATAL ERROR: {str(e)}")
        import traceback
        traceback.print_exc()

def quick_test_embedding_access():
    """
    Quick test để verify embedding access hoạt động
    """
    print("\n🧪 QUICK TEST: Embedding Access")
    print("-" * 40)
    
    try:
        # Get sample users
        unique_users = ["07ffc575-70f4-4eba-8ac9-8480f9d1bff6", "beb5c062-79bc-473e-9568-499735948688"]
        
        for user_id in unique_users:
            print(f"\n👤 Testing user: {user_id}")
            embeddings = repo.get_note_embeddings_by_user(user_id)
            print(f"   📊 Found {len(embeddings)} notes with embeddings")
            
            if embeddings:
                for emb in embeddings[:2]:
                    note = emb["note"]
                    embedding = emb["embedding"]
                    print(f"   ✅ Note: {note.get('Title', 'No title')}")
                    print(f"      Embedding dims: {len(embedding)}")
                    print(f"      Sample values: {embedding[:3]}")
            else:
                print("   ❌ No embeddings found")
                
    except Exception as e:
        print(f"❌ Test failed: {e}")

if __name__ == "__main__":
    build_all_embeddings_fixed()
    quick_test_embedding_access()