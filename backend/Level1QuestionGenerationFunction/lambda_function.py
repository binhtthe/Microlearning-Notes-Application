name: Deploy Python Lambda Functions

on:
  push:
    branches:
      [main, master, ngocanh, quanganh, tranbinh, thehuy, hungnnhe161718]  # Thêm ngocanh vào danh sách
    paths:
      - "backend/**/*.py"
      - "backend/**/requirements.txt"
      - "!backend/**/*.cs"
      - "!backend/**/*.csproj"

env:
  PYTHON_VERSION: '3.11'
  AWS_REGION: 'ap-southeast-1'
  IAM_ROLE: 'arn:aws:iam::078944522241:role/IamServiceAdm'
  LAMBDA_ARCHITECTURE: 'x86_64'

jobs:
  deploy:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        region: [ap-southeast-1]
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: ${{ env.PYTHON_VERSION }}

      - name: Install build dependencies and Rust
        run: |
          sudo apt-get update
          sudo apt-get install -y build-essential curl
          curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
          echo "$HOME/.cargo/bin" >> $GITHUB_PATH
          rustc --version

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ matrix.region }}

      - name: Get changed Lambda projects
        id: changed-lambda-projects
        uses: tj-actions/changed-files@v44
        with:
          files: |
            backend/*Function/**/*.py
            backend/*Function/**/requirements.txt
          separator: " "

      - name: Deploy Lambda functions
        shell: /usr/bin/bash --noprofile --norc -e -o pipefail {0}
        env:
          PYTHON_VERSION: ${{ env.PYTHON_VERSION }}
          AWS_REGION: ${{ env.AWS_REGION }}
          IAM_ROLE: ${{ env.IAM_ROLE }}
          LAMBDA_ARCHITECTURE: ${{ env.LAMBDA_ARCHITECTURE }}
          pythonLocation: /opt/hostedtoolcache/Python/3.11.13/x64
          PKG_CONFIG_PATH: /opt/hostedtoolcache/Python/3.11.13/x64/lib/pkgconfig
          Python_ROOT_DIR: /opt/hostedtoolcache/Python/3.11.13/x64
          Python2_ROOT_DIR: /opt/hostedtoolcache/Python/3.11.13/x64
          Python3_ROOT_DIR: /opt/hostedtoolcache/Python/3.11.13/x64
          LD_LIBRARY_PATH: /opt/hostedtoolcache/Python/3.11.13/x64/lib
          AWS_DEFAULT_REGION: ${{ env.AWS_REGION }}
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
        run: |
          pwd
          echo "Current directory contents:"
          ls -la
          echo "Backend directory contents:"
          ls -la backend/ 2>/dev/null || echo "Backend directory not found"

          CHANGED_FILES="${{ steps.changed-lambda-projects.outputs.all_changed_files }}"

          if [[ -z "$CHANGED_FILES" ]]; then
            echo "No Python Lambda project files changed in backend. Skipping deployment."
            exit 0
          fi

          echo "Changed files to process: $CHANGED_FILES"

          INITIAL_DIR=$(pwd)
          echo "Initial working directory: $INITIAL_DIR"

          LAMBDA_DIRS=()
          for file_path in $CHANGED_FILES; do
            lambda_dir=$(echo "$file_path" | grep -o 'backend/[^/]*Function' | sort -u)
            if [[ ! " ${LAMBDA_DIRS[@]} " =~ " $lambda_dir " ]] && [[ ! -z "$lambda_dir" ]]; then
              LAMBDA_DIRS+=("$lambda_dir")
              echo "Found Python Lambda project directory: $lambda_dir"
            fi
          done

          for lambda_dir in "${LAMBDA_DIRS[@]}"; do
            echo "Processing Python Lambda project: $lambda_dir"
            function_name=$(basename "$lambda_dir")
            echo "Function name: $function_name"
            
            if [[ ! -d "$lambda_dir" ]]; then
              echo "Error: Directory $lambda_dir does not exist"
              ls -la backend/
              exit 1
            fi

            cd "$lambda_dir" || {
              echo "Failed to change to directory $lambda_dir"
              pwd
              ls -la
              exit 1
            }
            
            if [[ ! -f "requirements.txt" ]]; then
              echo "Warning: requirements.txt not found in $lambda_dir, creating empty one"
              touch requirements.txt
            fi
            
            echo "Building deployment package for $function_name"
            rm -rf temp_deploy *.zip
            mkdir -p temp_deploy
            cd temp_deploy
            
            # Sao chép tất cả file .py và requirements.txt
            cp ../*.py . || { echo "Error: No .py files found in $lambda_dir"; exit 1; }
            cp ../requirements.txt . || { echo "Error: No requirements.txt found in $lambda_dir"; exit 1; }
            
            if [[ -s "requirements.txt" ]]; then
              echo "Installing Python dependencies for $function_name"
              # Cài phụ thuộc tương thích Amazon Linux với Rust support
              pip install -r requirements.txt -t . \
                --platform manylinux2014_${LAMBDA_ARCHITECTURE} \
                --implementation cp \
                --python-version ${PYTHON_VERSION} \
                --only-binary=:all: --upgrade \
                --no-cache-dir
            else
              echo "No dependencies to install for $function_name"
            fi
            
            # Kiểm tra phụ thuộc đã cài
            echo "Listing installed dependencies in temp_deploy:"
            ls -la
            if [[ ! -d "openai" || ! -d "pydantic" || ! -d "pydantic_core" ]]; then
              echo "Error: Missing critical dependencies (openai, pydantic, or pydantic_core) in temp_deploy"
              exit 1
            fi
            
            # Clean up
            find . -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
            find . -name "*.pyc" -delete 2>/dev/null || true
            find . -name "*.pyo" -delete 2>/dev/null || true
            find . -type d -name "tests" -exec rm -rf {} + 2>/dev/null || true
            find . -type d -name "test" -exec rm -rf {} + 2>/dev/null || true
            
            zip_file="${function_name,,}.zip"
            zip -r "../$zip_file" . -q
            cd ..
            
            # Debug: Kiểm tra nội dung ZIP
            unzip -l "../$zip_file"
            
            echo "Package size: $(du -h $zip_file | cut -f1)"
            
            # Deploy to AWS Lambda
            echo "Deploying $function_name to ${AWS_REGION}"
            
            if aws lambda get-function --function-name "$function_name" --region ${AWS_REGION} 2>/dev/null; then
              echo "Function exists, updating code for $function_name"
              aws lambda update-function-code \
                --function-name "$function_name" \
                --zip-file "fileb://$zip_file" \
                --region ${AWS_REGION}
              
              aws lambda wait function-updated --function-name "$function_name" --region ${AWS_REGION}
            else
              echo "Creating new function: $function_name"
              
              if [[ -f "lambda_function.py" ]]; then
                handler="lambda_function.lambda_handler"
              elif [[ -f "app.py" ]]; then
                handler="app.lambda_handler"
              else
                first_py=$(ls *.py 2>/dev/null | head -1)
                if [[ -n "$first_py" ]]; then
                  handler="${first_py%.py}.lambda_handler"
                else
                  handler="lambda_function.lambda_handler"
                fi
              fi
              
              aws lambda create-function \
                --function-name "$function_name" \
                --runtime python${PYTHON_VERSION} \
                --role ${IAM_ROLE} \
                --handler "$handler" \
                --zip-file "fileb://$zip_file" \
                --timeout 60 \
                --memory-size 512 \
                --region ${AWS_REGION} \
                --description "Python Lambda function: $function_name"
              
              aws lambda wait function-active --function-name "$function_name" --region ${AWS_REGION}
            fi
            
            echo "Successfully deployed $function_name"
            cd "$INITIAL_DIR" || {
              echo "Failed to return to initial directory $INITIAL_DIR"
              pwd
              exit 1
            }
            echo "Current directory after return: $(pwd)"
          done

          echo "Deployment process finished for changed Python Lambda projects."

          #test