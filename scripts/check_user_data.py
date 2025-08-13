#!/usr/bin/env python3
"""
Script để kiểm tra dữ liệu của user trước khi xóa
User ID: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6
"""

import boto3
import json
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError
from datetime import datetime

# Configuration
AWS_REGION = "ap-southeast-1"
USER_ID = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6"
NOTES_TABLE = "Notes"
ATOMS_TABLE = "Atoms"

class UserDataChecker:
    def __init__(self):
        """Initialize DynamoDB client and tables"""
        self.dynamodb = boto3.resource('dynamodb', region_name=AWS_REGION)
        self.notes_table = self.dynamodb.Table(NOTES_TABLE)
        self.atoms_table = self.dynamodb.Table(ATOMS_TABLE)
        
        print(f"🔧 Initialized DynamoDB client for region: {AWS_REGION}")
        print(f"👤 Target User ID: {USER_ID}")
        print("-" * 60)

    def check_user_notes(self):
        """Kiểm tra notes của user"""
        print(f"📝 Checking notes for user: {USER_ID}")
        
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
                batch_notes = response.get('Items', [])
                notes.extend(batch_notes)
                
                last_evaluated_key = response.get('LastEvaluatedKey')
                if not last_evaluated_key:
                    break
            
            print(f"✅ Found {len(notes)} notes")
            
            if notes:
                print("\n📋 Notes Summary:")
                for i, note in enumerate(notes[:5]):  # Show first 5
                    created_at = note.get('CreatedAt', 'Unknown')
                    title = note.get('Title', 'No Title')[:50]
                    print(f"   {i+1}. {title} (Created: {created_at})")
                
                if len(notes) > 5:
                    print(f"   ... and {len(notes) - 5} more notes")
                
                # Group by creation date
                dates = {}
                for note in notes:
                    try:
                        created_at = note.get('CreatedAt', '')
                        if created_at:
                            date = created_at.split('T')[0]  # Get date part
                            dates[date] = dates.get(date, 0) + 1
                    except:
                        pass
                
                if dates:
                    print(f"\n📅 Notes by date:")
                    for date, count in sorted(dates.items()):
                        print(f"   {date}: {count} notes")
            
            return notes
            
        except ClientError as e:
            print(f"❌ Error checking notes: {e}")
            return []

    def check_user_atoms(self):
        """Kiểm tra atoms của user"""
        print(f"\n⚛️  Checking atoms for user: {USER_ID}")
        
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
                batch_atoms = response.get('Items', [])
                atoms.extend(batch_atoms)
                
                last_evaluated_key = response.get('LastEvaluatedKey')
                if not last_evaluated_key:
                    break
            
            print(f"✅ Found {len(atoms)} atoms")
            
            if atoms:
                print("\n🔬 Atoms Summary:")
                for i, atom in enumerate(atoms[:5]):  # Show first 5
                    title = atom.get('Title', 'No Title')[:50]
                    atom_type = atom.get('Type', 'Unknown')
                    note_id = atom.get('NoteId', 'Unknown')[:20]
                    print(f"   {i+1}. {title} (Type: {atom_type}, NoteId: {note_id})")
                
                if len(atoms) > 5:
                    print(f"   ... and {len(atoms) - 5} more atoms")
                
                # Group by type
                types = {}
                for atom in atoms:
                    atom_type = atom.get('Type', 'Unknown')
                    types[atom_type] = types.get(atom_type, 0) + 1
                
                if types:
                    print(f"\n📊 Atoms by type:")
                    for atom_type, count in sorted(types.items()):
                        print(f"   {atom_type}: {count} atoms")
                
                # Group by NoteId
                note_ids = {}
                for atom in atoms:
                    note_id = atom.get('NoteId', 'Unknown')
                    note_ids[note_id] = note_ids.get(note_id, 0) + 1
                
                if note_ids:
                    print(f"\n📝 Atoms by NoteId (top 10):")
                    sorted_notes = sorted(note_ids.items(), key=lambda x: x[1], reverse=True)
                    for note_id, count in sorted_notes[:10]:
                        short_id = note_id[:20] + "..." if len(note_id) > 20 else note_id
                        print(f"   {short_id}: {count} atoms")
            
            return atoms
            
        except ClientError as e:
            print(f"❌ Error checking atoms: {e}")
            return []

    def generate_report(self, notes, atoms):
        """Tạo báo cáo tổng quan"""
        print("\n" + "=" * 60)
        print("📊 USER DATA REPORT")
        print("=" * 60)
        
        print(f"👤 User ID: {USER_ID}")
        print(f"📝 Total Notes: {len(notes)}")
        print(f"⚛️  Total Atoms: {len(atoms)}")
        print(f"📊 Total Items: {len(notes) + len(atoms)}")
        
        if len(notes) == 0 and len(atoms) == 0:
            print("\n✅ No data found for this user")
            return
        
        # Calculate storage estimate
        total_size = 0
        for note in notes:
            content = note.get('Content', '')
            title = note.get('Title', '')
            total_size += len(str(content)) + len(str(title))
        
        for atom in atoms:
            content = atom.get('Content', '')
            title = atom.get('Title', '')
            total_size += len(str(content)) + len(str(title))
        
        print(f"💾 Estimated data size: {total_size:,} characters")
        
        # Show deletion impact
        print(f"\n⚠️  DELETION IMPACT:")
        print(f"   📝 {len(notes)} notes will be permanently deleted")
        print(f"   ⚛️  {len(atoms)} atoms will be permanently deleted")
        print(f"   🗑️  This action CANNOT be undone")
        
        print(f"\n📋 Next steps:")
        print(f"   1. Review the data above carefully")
        print(f"   2. If you want to proceed, run: python delete_user_data_script.py")
        print(f"   3. Or use the runner: python run_delete_script.py")

    def run(self):
        """Main execution method"""
        print("🔍 USER DATA CHECK")
        print("=" * 60)
        
        # Check AWS credentials
        try:
            boto3.Session().get_credentials()
            print("✅ AWS credentials found")
        except Exception as e:
            print(f"❌ AWS credentials not configured: {e}")
            return
        
        # Check notes
        notes = self.check_user_notes()
        
        # Check atoms
        atoms = self.check_user_atoms()
        
        # Generate report
        self.generate_report(notes, atoms)


if __name__ == "__main__":
    checker = UserDataChecker()
    checker.run()
