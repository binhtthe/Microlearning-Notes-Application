#!/usr/bin/env python3
"""
Script để xóa toàn bộ Notes và Atoms của user có ID: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6
Sử dụng DynamoDB batch operations để tối ưu hiệu suất
"""

import boto3
import os
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError
import time
from typing import List, Dict, Any

# Configuration
AWS_REGION = "ap-southeast-1"
USER_ID = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6"
NOTES_TABLE = "Notes"
ATOMS_TABLE = "Atoms"

# Batch size for DynamoDB operations (max 25 for batch_write_item)
BATCH_SIZE = 25

class UserDataDeleter:
    def __init__(self):
        """Initialize DynamoDB client and tables"""
        self.dynamodb = boto3.resource('dynamodb', region_name=AWS_REGION)
        self.notes_table = self.dynamodb.Table(NOTES_TABLE)
        self.atoms_table = self.dynamodb.Table(ATOMS_TABLE)
        
        print(f"🔧 Initialized DynamoDB client for region: {AWS_REGION}")
        print(f"📋 Target User ID: {USER_ID}")
        print(f"📝 Notes Table: {NOTES_TABLE}")
        print(f"⚛️  Atoms Table: {ATOMS_TABLE}")
        print("-" * 60)

    def get_all_user_notes(self) -> List[Dict[str, Any]]:
        """
        Lấy tất cả notes của user sử dụng GSI UserNotesIndex
        """
        print(f"🔍 Querying all notes for user: {USER_ID}")
        
        try:
            notes = []
            last_evaluated_key = None
            
            while True:
                query_params = {
                    'IndexName': 'UserNotesIndex',
                    'KeyConditionExpression': Key('UserId').eq(USER_ID)
                }
                
                if last_evaluated_key:
                    query_params['ExclusiveStartKey'] = last_evaluated_key
                
                response = self.notes_table.query(**query_params)
                notes.extend(response.get('Items', []))
                
                last_evaluated_key = response.get('LastEvaluatedKey')
                if not last_evaluated_key:
                    break
                    
                print(f"📄 Found {len(response.get('Items', []))} notes in this batch...")
            
            print(f"✅ Total notes found: {len(notes)}")
            return notes
            
        except ClientError as e:
            print(f"❌ Error querying notes: {e}")
            return []

    def get_all_user_atoms(self) -> List[Dict[str, Any]]:
        """
        Lấy tất cả atoms của user sử dụng GSI UserId-CreatedAt-index
        """
        print(f"🔍 Querying all atoms for user: {USER_ID}")
        
        try:
            atoms = []
            last_evaluated_key = None
            
            while True:
                query_params = {
                    'IndexName': 'UserId-CreatedAt-index',
                    'KeyConditionExpression': Key('UserId').eq(USER_ID)
                }
                
                if last_evaluated_key:
                    query_params['ExclusiveStartKey'] = last_evaluated_key
                
                response = self.atoms_table.query(**query_params)
                atoms.extend(response.get('Items', []))
                
                last_evaluated_key = response.get('LastEvaluatedKey')
                if not last_evaluated_key:
                    break
                    
                print(f"⚛️  Found {len(response.get('Items', []))} atoms in this batch...")
            
            print(f"✅ Total atoms found: {len(atoms)}")
            return atoms
            
        except ClientError as e:
            print(f"❌ Error querying atoms: {e}")
            return []

    def batch_delete_notes(self, notes: List[Dict[str, Any]]) -> bool:
        """
        Xóa notes theo batch sử dụng composite key (NoteId, UserId)
        """
        if not notes:
            print("ℹ️  No notes to delete")
            return True
            
        print(f"🗑️  Starting batch delete for {len(notes)} notes...")
        
        success_count = 0
        error_count = 0
        
        # Process in batches of 25 (DynamoDB limit)
        for i in range(0, len(notes), BATCH_SIZE):
            batch = notes[i:i + BATCH_SIZE]
            
            try:
                with self.notes_table.batch_writer() as batch_writer:
                    for note in batch:
                        # Notes table uses composite key: NoteId (hash) + UserId (range)
                        batch_writer.delete_item(
                            Key={
                                'NoteId': note['NoteId'],
                                'UserId': note['UserId']
                            }
                        )
                        success_count += 1
                        
                print(f"✅ Deleted batch {i//BATCH_SIZE + 1}: {len(batch)} notes")
                
                # Small delay to avoid throttling
                time.sleep(0.1)
                
            except ClientError as e:
                print(f"❌ Error deleting notes batch {i//BATCH_SIZE + 1}: {e}")
                error_count += len(batch)
        
        print(f"📊 Notes deletion summary: {success_count} success, {error_count} errors")
        return error_count == 0

    def batch_delete_atoms(self, atoms: List[Dict[str, Any]]) -> bool:
        """
        Xóa atoms theo batch sử dụng AtomId (hash key only)
        """
        if not atoms:
            print("ℹ️  No atoms to delete")
            return True
            
        print(f"🗑️  Starting batch delete for {len(atoms)} atoms...")
        
        success_count = 0
        error_count = 0
        
        # Process in batches of 25 (DynamoDB limit)
        for i in range(0, len(atoms), BATCH_SIZE):
            batch = atoms[i:i + BATCH_SIZE]
            
            try:
                with self.atoms_table.batch_writer() as batch_writer:
                    for atom in batch:
                        # Atoms table uses single hash key: AtomId
                        batch_writer.delete_item(
                            Key={
                                'AtomId': atom['AtomId']
                            }
                        )
                        success_count += 1
                        
                print(f"✅ Deleted batch {i//BATCH_SIZE + 1}: {len(batch)} atoms")
                
                # Small delay to avoid throttling
                time.sleep(0.1)
                
            except ClientError as e:
                print(f"❌ Error deleting atoms batch {i//BATCH_SIZE + 1}: {e}")
                error_count += len(batch)
        
        print(f"📊 Atoms deletion summary: {success_count} success, {error_count} errors")
        return error_count == 0

    def confirm_deletion(self) -> bool:
        """
        Xác nhận từ user trước khi xóa
        """
        print("⚠️  WARNING: This will permanently delete ALL notes and atoms for user:")
        print(f"   User ID: {USER_ID}")
        print(f"   This action CANNOT be undone!")
        print()
        
        confirmation = input("Type 'DELETE' to confirm: ").strip()
        return confirmation == 'DELETE'

    def run(self):
        """
        Main execution method
        """
        print("🚀 Starting user data deletion process...")
        print("=" * 60)
        
        # Confirmation
        if not self.confirm_deletion():
            print("❌ Deletion cancelled by user")
            return
        
        print("\n🔄 Starting deletion process...")
        
        # Step 1: Get all user notes
        notes = self.get_all_user_notes()
        
        # Step 2: Get all user atoms  
        atoms = self.get_all_user_atoms()
        
        # Step 3: Show summary before deletion
        print("\n📋 Deletion Summary:")
        print(f"   📝 Notes to delete: {len(notes)}")
        print(f"   ⚛️  Atoms to delete: {len(atoms)}")
        print(f"   📊 Total items: {len(notes) + len(atoms)}")
        
        if len(notes) == 0 and len(atoms) == 0:
            print("ℹ️  No data found for this user. Nothing to delete.")
            return
        
        # Final confirmation
        print("\n⚠️  Last chance to cancel!")
        final_confirm = input("Type 'PROCEED' to continue with deletion: ").strip()
        if final_confirm != 'PROCEED':
            print("❌ Deletion cancelled")
            return
        
        print("\n🗑️  Starting deletion...")
        
        # Step 4: Delete atoms first (they reference notes)
        atoms_success = self.batch_delete_atoms(atoms)
        
        # Step 5: Delete notes
        notes_success = self.batch_delete_notes(notes)
        
        # Step 6: Final summary
        print("\n" + "=" * 60)
        print("🏁 DELETION COMPLETED")
        print(f"   📝 Notes deletion: {'✅ SUCCESS' if notes_success else '❌ FAILED'}")
        print(f"   ⚛️  Atoms deletion: {'✅ SUCCESS' if atoms_success else '❌ FAILED'}")
        
        if notes_success and atoms_success:
            print("🎉 All user data has been successfully deleted!")
        else:
            print("⚠️  Some deletions failed. Check the logs above for details.")


if __name__ == "__main__":
    # Kiểm tra AWS credentials
    try:
        boto3.Session().get_credentials()
        print("✅ AWS credentials found")
    except Exception as e:
        print(f"❌ AWS credentials not configured: {e}")
        print("Please configure AWS credentials using:")
        print("  - AWS CLI: aws configure")
        print("  - Environment variables: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY")
        print("  - IAM role (if running on EC2)")
        exit(1)

    deleter = UserDataDeleter()
    deleter.run()
