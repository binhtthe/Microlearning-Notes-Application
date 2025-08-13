#!/usr/bin/env python3
"""
Script runner để chạy delete_user_data_script.py với các tùy chọn
"""

import subprocess
import sys
import os

def check_requirements():
    """Kiểm tra các requirements cần thiết"""
    print("🔍 Checking requirements...")
    
    # Check Python version
    if sys.version_info < (3, 6):
        print("❌ Python 3.6+ is required")
        return False
    
    # Check boto3
    try:
        import boto3
        print("✅ boto3 is available")
    except ImportError:
        print("❌ boto3 not found. Install with: pip install boto3")
        return False
    
    # Check if script exists
    if not os.path.exists("delete_user_data_script.py"):
        print("❌ delete_user_data_script.py not found")
        return False
    
    print("✅ All requirements met")
    return True

def run_script():
    """Chạy script chính"""
    print("\n🚀 Running deletion script...")
    print("=" * 50)
    
    try:
        # Run the main script
        result = subprocess.run([sys.executable, "delete_user_data_script.py"], 
                              capture_output=False, 
                              text=True)
        
        if result.returncode == 0:
            print("\n✅ Script completed successfully")
        else:
            print(f"\n❌ Script failed with return code: {result.returncode}")
            
    except Exception as e:
        print(f"❌ Error running script: {e}")

def main():
    """Main function"""
    print("🗑️  User Data Deletion Script Runner")
    print("=" * 50)
    
    if not check_requirements():
        print("\n❌ Requirements check failed. Please fix the issues above.")
        return
    
    print("\n⚠️  WARNING: This will delete ALL data for user:")
    print("   User ID: 07ffc575-70f4-4eba-8ac9-8480f9d1bff6")
    print("   Tables: Notes, Atoms")
    print("   This action CANNOT be undone!")
    
    choice = input("\nDo you want to proceed? (y/N): ").strip().lower()
    
    if choice in ['y', 'yes']:
        run_script()
    else:
        print("❌ Operation cancelled")

if __name__ == "__main__":
    main()
