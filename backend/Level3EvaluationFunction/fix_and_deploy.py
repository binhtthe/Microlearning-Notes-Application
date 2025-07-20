#!/usr/bin/env python3
"""
Fix and deploy script for Level3EvaluationFunction
Installs OpenAI dependency and deploys the function
"""

import os
import sys
import subprocess
import shutil
import json
from pathlib import Path

def run_command(command, cwd=None):
    """Run a command and return success status"""
    try:
        print(f"🔧 Running: {command}")
        result = subprocess.run(command, shell=True, cwd=cwd, capture_output=True, text=True)
        if result.returncode == 0:
            print(f"✅ Success: {command}")
            if result.stdout:
                print(f"   Output: {result.stdout.strip()}")
            return True
        else:
            print(f"❌ Failed: {command}")
            if result.stderr:
                print(f"   Error: {result.stderr.strip()}")
            return False
    except Exception as e:
        print(f"❌ Exception running {command}: {str(e)}")
        return False

def install_dependencies():
    """Install dependencies locally for packaging"""
    print("\n📦 INSTALLING DEPENDENCIES")
    print("="*50)
    
    # Create a local lib directory
    lib_dir = Path("./lib")
    if lib_dir.exists():
        shutil.rmtree(lib_dir)
    lib_dir.mkdir()
    
    # Install dependencies to local directory
    success = run_command(f"pip install -r requirements.txt -t ./lib")
    
    if success:
        print("✅ Dependencies installed successfully")
        return True
    else:
        print("❌ Failed to install dependencies")
        return False

def create_deployment_package():
    """Create deployment package with dependencies"""
    print("\n📦 CREATING DEPLOYMENT PACKAGE")
    print("="*50)
    
    # Create deployment directory
    deploy_dir = Path("./deploy")
    if deploy_dir.exists():
        shutil.rmtree(deploy_dir)
    deploy_dir.mkdir()
    
    # Copy lambda function
    shutil.copy2("lambda_function.py", deploy_dir)
    
    # Copy dependencies
    lib_dir = Path("./lib")
    if lib_dir.exists():
        for item in lib_dir.iterdir():
            if item.is_dir():
                shutil.copytree(item, deploy_dir / item.name)
            else:
                shutil.copy2(item, deploy_dir)
    
    print("✅ Deployment package created")
    return True

def test_function_locally():
    """Test the function locally before deployment"""
    print("\n🧪 TESTING FUNCTION LOCALLY")
    print("="*50)
    
    # Set OpenAI API key for testing
    os.environ['OPENAI_API_KEY'] = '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'
    
    try:
        # Add lib directory to Python path
        lib_path = os.path.abspath("./lib")
        if lib_path not in sys.path:
            sys.path.insert(0, lib_path)
        
        # Import and test the function
        from lambda_function import lambda_handler
        
        # Create test event
        test_event = {
            'body': json.dumps({
                'questionData': {
                    'scenario': 'Test scenario for deployment verification',
                    'primaryQuestion': 'Test the OpenAI integration after fixing dependencies',
                    'difficultyLevel': 'medium',
                    'expectedAnswer': 'Test response',
                    'keyConcepts': ['testing', 'deployment', 'openai']
                },
                'userResponse': 'This is a test response to verify that the OpenAI dependency is properly installed and the Lambda function can execute without ImportModuleError.',
                'atomContent': 'Test content for deployment verification',
                'context': 'Local testing context'
            })
        }
        
        # Execute function
        result = lambda_handler(test_event, {})
        
        if result.get('statusCode') == 200:
            body = json.loads(result['body'])
            print("✅ Local test successful!")
            print(f"   📊 Score: {body.get('score')}")
            print(f"   ✔️  Pass: {body.get('isCorrect')}")
            print(f"   💬 Feedback: {body.get('feedback', '')[:100]}...")
            return True
        else:
            print(f"❌ Local test failed with status: {result.get('statusCode')}")
            if result.get('body'):
                error_body = json.loads(result['body'])
                print(f"   Error: {error_body.get('message', 'Unknown error')}")
            return False
            
    except ImportError as e:
        print(f"❌ Import error during local test: {str(e)}")
        return False
    except Exception as e:
        print(f"❌ Local test failed: {str(e)}")
        return False
    finally:
        # Clean up environment
        if 'OPENAI_API_KEY' in os.environ:
            del os.environ['OPENAI_API_KEY']

def deploy_with_sam():
    """Deploy using SAM CLI"""
    print("\n🚀 DEPLOYING WITH SAM CLI")
    print("="*50)
    
    # Build with SAM
    if not run_command("sam build"):
        return False
    
    # Deploy with SAM (using existing configuration)
    if not run_command("sam deploy"):
        return False
    
    print("✅ SAM deployment completed")
    return True

def main():
    print("🔧 LEVEL3EVALUATIONFUNCTION FIX AND DEPLOY")
    print("="*60)
    print("Fixing OpenAI dependency issue and deploying function")
    
    try:
        # Step 1: Install dependencies
        if not install_dependencies():
            print("❌ Failed to install dependencies")
            return False
        
        # Step 2: Test locally
        if not test_function_locally():
            print("❌ Local test failed")
            return False
        
        # Step 3: Deploy with SAM
        print("\n🤔 Do you want to deploy to AWS? (y/n)")
        deploy_choice = input().lower().strip()
        
        if deploy_choice in ['y', 'yes']:
            if deploy_with_sam():
                print("\n🎉 DEPLOYMENT SUCCESSFUL!")
                print("="*60)
                print("✅ OpenAI dependency installed")
                print("✅ Function tested locally")
                print("✅ Deployed to AWS")
                print("\n📋 Next Steps:")
                print("1. Test the deployed function with a real request")
                print("2. Check CloudWatch logs for any remaining issues")
                print("3. Update the ReviewSystemFunction to use the new endpoint")
                return True
            else:
                print("❌ Deployment failed")
                return False
        else:
            print("\n✅ LOCAL FIX COMPLETED!")
            print("="*60)
            print("✅ OpenAI dependency installed")
            print("✅ Function tested locally")
            print("📝 Ready for deployment when needed")
            return True
            
    except Exception as e:
        print(f"❌ Critical error: {str(e)}")
        return False
    
    finally:
        # Cleanup
        print("\n🧹 Cleaning up temporary files...")
        for cleanup_dir in ["./lib", "./deploy"]:
            if os.path.exists(cleanup_dir):
                shutil.rmtree(cleanup_dir)
                print(f"   Removed {cleanup_dir}")

if __name__ == "__main__":
    success = main()
    if success:
        print("\n🎉 Fix and deploy completed successfully!")
    else:
        print("\n❌ Fix and deploy failed!")
    
    input("\nPress Enter to exit...")
