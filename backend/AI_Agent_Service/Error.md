Run pwd
/home/runner/work/MicrolearningNoteStudyApp/MicrolearningNoteStudyApp
Current directory contents:
total 36
drwxr-xr-x  7 runner docker 4096 Jul 20 05:56 .
drwxr-xr-x  3 runner docker 4096 Jul 20 05:56 ..
drwxr-xr-x  7 runner docker 4096 Jul 20 05:56 .git
drwxr-xr-x  3 runner docker 4096 Jul 20 05:56 .github
-rw-r--r--  1 runner docker  206 Jul 20 05:56 .gitignore
drwxr-xr-x  7 runner docker 4096 Jul 20 05:56 MobileUI
drwxr-xr-x 30 runner docker 4096 Jul 20 05:56 backend
drwxr-xr-x  5 runner docker 4096 Jul 20 05:56 frontend
-rw-r--r--  1 runner docker   49 Jul 20 05:56 vercel.json
Backend directory contents:
total 144
drwxr-xr-x 30 runner docker 4096 Jul 20 05:56 .
drwxr-xr-x  7 runner docker 4096 Jul 20 05:56 ..
-rw-r--r--  1 runner docker  519 Jul 20 05:56 .gitignore
drwxr-xr-x  3 runner docker 4096 Jul 20 05:56 AI_Agent_Service
drwxr-xr-x  5 runner docker 4096 Jul 20 05:56 AtomManagementFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 AtomManagementFunction.Tests
drwxr-xr-x  4 runner docker 4096 Jul 20 05:56 AuthenticationFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 AuthenticationFunction.Tests
drwxr-xr-x  5 runner docker 4096 Jul 20 05:56 ChatManagementFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 ChatManagementFunction.Tests
drwxr-xr-x  9 runner docker 4096 Jul 20 05:56 Common
drwxr-xr-x  4 runner docker 4096 Jul 20 05:56 KnowledgeExtractionFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 Level1QuestionGenerationFunction
drwxr-xr-x  3 runner docker 4096 Jul 20 05:56 Level2EvaluationFunction
drwxr-xr-x  3 runner docker 4096 Jul 20 05:56 Level2QuestionGenerationFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 Level3EvaluationFunction
drwxr-xr-x  3 runner docker 4096 Jul 20 05:56 Level3QuestionGenerationFunction
drwxr-xr-x  7 runner docker 4096 Jul 20 05:56 MindmapGeneration_Python
drwxr-xr-x  5 runner docker 4096 Jul 20 05:56 MindmapOrchestrationFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 MindmapOrchestrationFunction.Tests
drwxr-xr-x  6 runner docker 4096 Jul 20 05:56 NoteManagementFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 NoteManagementFunction.Tests
drwxr-xr-x  5 runner docker 4096 Jul 20 05:56 PaymentFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 PaymentFunction.Tests
-rw-r--r--  1 runner docker 1170 Jul 20 05:56 README.md
drwxr-xr-x  6 runner docker 4096 Jul 20 05:56 ReviewSystemFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 ReviewSystemFunction.Tests
drwxr-xr-x  5 runner docker 4096 Jul 20 05:56 UserProfileFunction
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 UserProfileFunction.Tests
-rw-r--r--  1 runner docker  769 Jul 20 05:56 aws-lambda-tools-defaults.json
-rw-r--r--  1 runner docker 9431 Jul 20 05:56 backend.sln
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 lambda-deployment
drwxr-xr-x  2 runner docker 4096 Jul 20 05:56 shared
drwxr-xr-x  4 runner docker 4096 Jul 20 05:56 websocket-server
Changed files to process: backend/AI_Agent_Service/lambda_function.py backend/AI_Agent_Service/requirements.txt
Initial working directory: /home/runner/work/MicrolearningNoteStudyApp/MicrolearningNoteStudyApp
Found Python Lambda project directory: backend/AI_Agent_Service
Processing Python Lambda project: backend/AI_Agent_Service
Function name: AI_Agent_Service
Building deployment package for AI_Agent_Service
Special handling for AI_Agent_Service
Contents of temp_deploy before installation:
total 20
drwxr-xr-x 3 runner docker 4096 Jul 20 05:56 .
drwxr-xr-x 4 runner docker 4096 Jul 20 05:56 ..
drwxr-xr-x 5 runner docker 4096 Jul 20 05:56 app
-rw-r--r-- 1 runner docker 2164 Jul 20 05:56 lambda_function.py
-rw-r--r-- 1 runner docker  273 Jul 20 05:56 requirements.txt
Installing Python dependencies for AI_Agent_Service
Collecting fastapi>=0.104.1 (from -r requirements.txt (line 1))
  Downloading fastapi-0.116.1-py3-none-any.whl.metadata (28 kB)
Collecting uvicorn>=0.24.0 (from -r requirements.txt (line 2))
  Downloading uvicorn-0.35.0-py3-none-any.whl.metadata (6.5 kB)
Collecting pydantic>=2.5.0 (from -r requirements.txt (line 3))
  Downloading pydantic-2.11.7-py3-none-any.whl.metadata (67 kB)
Collecting python-dotenv>=1.0.0 (from -r requirements.txt (line 4))
  Downloading python_dotenv-1.1.1-py3-none-any.whl.metadata (24 kB)
Collecting openai>=1.3.0 (from -r requirements.txt (line 5))
  Downloading openai-1.97.0-py3-none-any.whl.metadata (29 kB)
Collecting boto3>=1.34.0 (from -r requirements.txt (line 6))
  Downloading boto3-1.39.9-py3-none-any.whl.metadata (6.7 kB)
Collecting scikit-learn>=1.4.0 (from -r requirements.txt (line 7))
  Downloading scikit_learn-1.7.1-cp311-cp311-manylinux2014_x86_64.manylinux_2_17_x86_64.whl.metadata (11 kB)
Collecting numpy>=1.24.3 (from -r requirements.txt (line 8))
  Downloading numpy-2.2.6-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (62 kB)
Collecting langgraph>=0.0.26 (from -r requirements.txt (line 10))
  Downloading langgraph-0.5.3-py3-none-any.whl.metadata (6.9 kB)
Collecting langchain>=0.1.0 (from -r requirements.txt (line 11))
  Downloading langchain-0.3.26-py3-none-any.whl.metadata (7.8 kB)
Collecting langchain-openai>=0.0.2 (from -r requirements.txt (line 12))
  Downloading langchain_openai-0.3.28-py3-none-any.whl.metadata (2.3 kB)
Collecting langchain-core>=0.1.0 (from -r requirements.txt (line 13))
  Downloading langchain_core-0.3.69-py3-none-any.whl.metadata (5.8 kB)
Collecting langsmith>=0.0.69 (from -r requirements.txt (line 14))
  Downloading langsmith-0.4.8-py3-none-any.whl.metadata (15 kB)
Collecting mangum>=0.17.0 (from -r requirements.txt (line 15))
  Downloading mangum-0.19.0-py3-none-any.whl.metadata (3.6 kB)
Collecting starlette<0.48.0,>=0.40.0 (from fastapi>=0.104.1->-r requirements.txt (line 1))
  Downloading starlette-0.47.1-py3-none-any.whl.metadata (6.2 kB)
Collecting typing-extensions>=4.8.0 (from fastapi>=0.104.1->-r requirements.txt (line 1))
  Downloading typing_extensions-4.14.1-py3-none-any.whl.metadata (3.0 kB)
Collecting annotated-types>=0.6.0 (from pydantic>=2.5.0->-r requirements.txt (line 3))
  Downloading annotated_types-0.7.0-py3-none-any.whl.metadata (15 kB)
Collecting pydantic-core==2.33.2 (from pydantic>=2.5.0->-r requirements.txt (line 3))
  Downloading pydantic_core-2.33.2-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (6.8 kB)
Collecting typing-inspection>=0.4.0 (from pydantic>=2.5.0->-r requirements.txt (line 3))
  Downloading typing_inspection-0.4.1-py3-none-any.whl.metadata (2.6 kB)
Collecting anyio<5,>=3.6.2 (from starlette<0.48.0,>=0.40.0->fastapi>=0.104.1->-r requirements.txt (line 1))
  Downloading anyio-4.9.0-py3-none-any.whl.metadata (4.7 kB)
Collecting idna>=2.8 (from anyio<5,>=3.6.2->starlette<0.48.0,>=0.40.0->fastapi>=0.104.1->-r requirements.txt (line 1))
  Downloading idna-3.10-py3-none-any.whl.metadata (10 kB)
Collecting sniffio>=1.1 (from anyio<5,>=3.6.2->starlette<0.48.0,>=0.40.0->fastapi>=0.104.1->-r requirements.txt (line 1))
  Downloading sniffio-1.3.1-py3-none-any.whl.metadata (3.9 kB)
Collecting click>=7.0 (from uvicorn>=0.24.0->-r requirements.txt (line 2))
  Downloading click-8.2.1-py3-none-any.whl.metadata (2.5 kB)
Collecting h11>=0.8 (from uvicorn>=0.24.0->-r requirements.txt (line 2))
  Downloading h11-0.16.0-py3-none-any.whl.metadata (8.3 kB)
Collecting distro<2,>=1.7.0 (from openai>=1.3.0->-r requirements.txt (line 5))
  Downloading distro-1.9.0-py3-none-any.whl.metadata (6.8 kB)
Collecting httpx<1,>=0.23.0 (from openai>=1.3.0->-r requirements.txt (line 5))
  Downloading httpx-0.28.1-py3-none-any.whl.metadata (7.1 kB)
Collecting jiter<1,>=0.4.0 (from openai>=1.3.0->-r requirements.txt (line 5))
  Downloading jiter-0.10.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (5.2 kB)
Collecting tqdm>4 (from openai>=1.3.0->-r requirements.txt (line 5))
  Downloading tqdm-4.67.1-py3-none-any.whl.metadata (57 kB)
Collecting certifi (from httpx<1,>=0.23.0->openai>=1.3.0->-r requirements.txt (line 5))
  Downloading certifi-2025.7.14-py3-none-any.whl.metadata (2.4 kB)
Collecting httpcore==1.* (from httpx<1,>=0.23.0->openai>=1.3.0->-r requirements.txt (line 5))
  Downloading httpcore-1.0.9-py3-none-any.whl.metadata (21 kB)
Collecting botocore<1.40.0,>=1.39.9 (from boto3>=1.34.0->-r requirements.txt (line 6))
  Downloading botocore-1.39.9-py3-none-any.whl.metadata (5.7 kB)
Collecting jmespath<2.0.0,>=0.7.1 (from boto3>=1.34.0->-r requirements.txt (line 6))
  Downloading jmespath-1.0.1-py3-none-any.whl.metadata (7.6 kB)
Collecting s3transfer<0.14.0,>=0.13.0 (from boto3>=1.34.0->-r requirements.txt (line 6))
  Downloading s3transfer-0.13.1-py3-none-any.whl.metadata (1.7 kB)
Collecting python-dateutil<3.0.0,>=2.1 (from botocore<1.40.0,>=1.39.9->boto3>=1.34.0->-r requirements.txt (line 6))
  Downloading python_dateutil-2.9.0.post0-py2.py3-none-any.whl.metadata (8.4 kB)
Collecting urllib3!=2.2.0,<3,>=1.25.4 (from botocore<1.40.0,>=1.39.9->boto3>=1.34.0->-r requirements.txt (line 6))
  Downloading urllib3-2.5.0-py3-none-any.whl.metadata (6.5 kB)
Collecting six>=1.5 (from python-dateutil<3.0.0,>=2.1->botocore<1.40.0,>=1.39.9->boto3>=1.34.0->-r requirements.txt (line 6))
  Downloading six-1.17.0-py2.py3-none-any.whl.metadata (1.7 kB)
Collecting scipy>=1.8.0 (from scikit-learn>=1.4.0->-r requirements.txt (line 7))
  Downloading scipy-1.16.0-cp311-cp311-manylinux2014_x86_64.manylinux_2_17_x86_64.whl.metadata (61 kB)
Collecting joblib>=1.2.0 (from scikit-learn>=1.4.0->-r requirements.txt (line 7))
  Downloading joblib-1.5.1-py3-none-any.whl.metadata (5.6 kB)
Collecting threadpoolctl>=3.1.0 (from scikit-learn>=1.4.0->-r requirements.txt (line 7))
  Downloading threadpoolctl-3.6.0-py3-none-any.whl.metadata (13 kB)
Collecting langgraph-checkpoint<3.0.0,>=2.1.0 (from langgraph>=0.0.26->-r requirements.txt (line 10))
  Downloading langgraph_checkpoint-2.1.1-py3-none-any.whl.metadata (4.2 kB)
Collecting langgraph-prebuilt<0.6.0,>=0.5.0 (from langgraph>=0.0.26->-r requirements.txt (line 10))
  Downloading langgraph_prebuilt-0.5.2-py3-none-any.whl.metadata (4.5 kB)
Collecting langgraph-sdk<0.2.0,>=0.1.42 (from langgraph>=0.0.26->-r requirements.txt (line 10))
  Downloading langgraph_sdk-0.1.73-py3-none-any.whl.metadata (1.5 kB)
Collecting xxhash>=3.5.0 (from langgraph>=0.0.26->-r requirements.txt (line 10))
  Downloading xxhash-3.5.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (12 kB)
Collecting ormsgpack>=1.10.0 (from langgraph-checkpoint<3.0.0,>=2.1.0->langgraph>=0.0.26->-r requirements.txt (line 10))
  Downloading ormsgpack-1.10.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (43 kB)
Collecting orjson>=3.10.1 (from langgraph-sdk<0.2.0,>=0.1.42->langgraph>=0.0.26->-r requirements.txt (line 10))
  Downloading orjson-3.11.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (42 kB)
Collecting langchain-text-splitters<1.0.0,>=0.3.8 (from langchain>=0.1.0->-r requirements.txt (line 11))
  Downloading langchain_text_splitters-0.3.8-py3-none-any.whl.metadata (1.9 kB)
Collecting SQLAlchemy<3,>=1.4 (from langchain>=0.1.0->-r requirements.txt (line 11))
  Downloading sqlalchemy-2.0.41-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (9.6 kB)
Collecting requests<3,>=2 (from langchain>=0.1.0->-r requirements.txt (line 11))
  Downloading requests-2.32.4-py3-none-any.whl.metadata (4.9 kB)
Collecting PyYAML>=5.3 (from langchain>=0.1.0->-r requirements.txt (line 11))
  Downloading PyYAML-6.0.2-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (2.1 kB)
Collecting tenacity!=8.4.0,<10.0.0,>=8.1.0 (from langchain-core>=0.1.0->-r requirements.txt (line 13))
  Downloading tenacity-9.1.2-py3-none-any.whl.metadata (1.2 kB)
Collecting jsonpatch<2.0,>=1.33 (from langchain-core>=0.1.0->-r requirements.txt (line 13))
  Downloading jsonpatch-1.33-py2.py3-none-any.whl.metadata (3.0 kB)
Collecting packaging>=23.2 (from langchain-core>=0.1.0->-r requirements.txt (line 13))
  Downloading packaging-25.0-py3-none-any.whl.metadata (3.3 kB)
Collecting jsonpointer>=1.9 (from jsonpatch<2.0,>=1.33->langchain-core>=0.1.0->-r requirements.txt (line 13))
  Downloading jsonpointer-3.0.0-py2.py3-none-any.whl.metadata (2.3 kB)
Collecting charset_normalizer<4,>=2 (from requests<3,>=2->langchain>=0.1.0->-r requirements.txt (line 11))
  Downloading charset_normalizer-3.4.2-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (35 kB)
Collecting greenlet>=1 (from SQLAlchemy<3,>=1.4->langchain>=0.1.0->-r requirements.txt (line 11))
  Downloading greenlet-3.2.3-cp311-cp311-manylinux2014_x86_64.manylinux_2_17_x86_64.whl.metadata (4.1 kB)
Collecting tiktoken<1,>=0.7 (from langchain-openai>=0.0.2->-r requirements.txt (line 12))
  Downloading tiktoken-0.9.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (6.7 kB)
Collecting regex>=2022.1.18 (from tiktoken<1,>=0.7->langchain-openai>=0.0.2->-r requirements.txt (line 12))
  Downloading regex-2024.11.6-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (40 kB)
Collecting requests-toolbelt<2.0.0,>=1.0.0 (from langsmith>=0.0.69->-r requirements.txt (line 14))
  Downloading requests_toolbelt-1.0.0-py2.py3-none-any.whl.metadata (14 kB)
Collecting zstandard<0.24.0,>=0.23.0 (from langsmith>=0.0.69->-r requirements.txt (line 14))
  Downloading zstandard-0.23.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl.metadata (3.0 kB)
Downloading fastapi-0.116.1-py3-none-any.whl (95 kB)
Downloading pydantic-2.11.7-py3-none-any.whl (444 kB)
Downloading pydantic_core-2.33.2-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (2.0 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 2.0/2.0 MB 189.1 MB/s eta 0:00:00
Downloading starlette-0.47.1-py3-none-any.whl (72 kB)
Downloading anyio-4.9.0-py3-none-any.whl (100 kB)
Downloading uvicorn-0.35.0-py3-none-any.whl (66 kB)
Downloading python_dotenv-1.1.1-py3-none-any.whl (20 kB)
Downloading openai-1.97.0-py3-none-any.whl (764 kB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 765.0/765.0 kB 588.7 MB/s eta 0:00:00
Downloading distro-1.9.0-py3-none-any.whl (20 kB)
Downloading httpx-0.28.1-py3-none-any.whl (73 kB)
Downloading httpcore-1.0.9-py3-none-any.whl (78 kB)
Downloading jiter-0.10.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (352 kB)
Downloading typing_extensions-4.14.1-py3-none-any.whl (43 kB)
Downloading boto3-1.39.9-py3-none-any.whl (139 kB)
Downloading botocore-1.39.9-py3-none-any.whl (13.9 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 13.9/13.9 MB 357.0 MB/s eta 0:00:00
Downloading jmespath-1.0.1-py3-none-any.whl (20 kB)
Downloading python_dateutil-2.9.0.post0-py2.py3-none-any.whl (229 kB)
Downloading s3transfer-0.13.1-py3-none-any.whl (85 kB)
Downloading urllib3-2.5.0-py3-none-any.whl (129 kB)
Downloading scikit_learn-1.7.1-cp311-cp311-manylinux2014_x86_64.manylinux_2_17_x86_64.whl (9.7 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 9.7/9.7 MB 398.3 MB/s eta 0:00:00
Downloading numpy-2.2.6-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (16.8 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 16.8/16.8 MB 192.6 MB/s eta 0:00:00
Downloading langgraph-0.5.3-py3-none-any.whl (143 kB)
Downloading langgraph_checkpoint-2.1.1-py3-none-any.whl (43 kB)
Downloading langgraph_prebuilt-0.5.2-py3-none-any.whl (23 kB)
Downloading langgraph_sdk-0.1.73-py3-none-any.whl (50 kB)
Downloading langchain-0.3.26-py3-none-any.whl (1.0 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 1.0/1.0 MB 280.8 MB/s eta 0:00:00
Downloading langchain_core-0.3.69-py3-none-any.whl (441 kB)
Downloading jsonpatch-1.33-py2.py3-none-any.whl (12 kB)
Downloading langchain_text_splitters-0.3.8-py3-none-any.whl (32 kB)
Downloading requests-2.32.4-py3-none-any.whl (64 kB)
Downloading charset_normalizer-3.4.2-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (147 kB)
Downloading idna-3.10-py3-none-any.whl (70 kB)
Downloading sqlalchemy-2.0.41-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (3.3 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 3.3/3.3 MB 186.1 MB/s eta 0:00:00
Downloading tenacity-9.1.2-py3-none-any.whl (28 kB)
Downloading langchain_openai-0.3.28-py3-none-any.whl (70 kB)
Downloading tiktoken-0.9.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (1.2 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 1.2/1.2 MB 487.8 MB/s eta 0:00:00
Downloading langsmith-0.4.8-py3-none-any.whl (367 kB)
Downloading orjson-3.11.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (127 kB)
Downloading requests_toolbelt-1.0.0-py2.py3-none-any.whl (54 kB)
Downloading zstandard-0.23.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (5.4 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 5.4/5.4 MB 184.2 MB/s eta 0:00:00
Downloading mangum-0.19.0-py3-none-any.whl (17 kB)
Downloading annotated_types-0.7.0-py3-none-any.whl (13 kB)
Downloading certifi-2025.7.14-py3-none-any.whl (162 kB)
Downloading click-8.2.1-py3-none-any.whl (102 kB)
Downloading greenlet-3.2.3-cp311-cp311-manylinux2014_x86_64.manylinux_2_17_x86_64.whl (637 kB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 637.6/637.6 kB 593.1 MB/s eta 0:00:00
Downloading h11-0.16.0-py3-none-any.whl (37 kB)
Downloading joblib-1.5.1-py3-none-any.whl (307 kB)
Downloading jsonpointer-3.0.0-py2.py3-none-any.whl (7.6 kB)
Downloading ormsgpack-1.10.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (216 kB)
Downloading packaging-25.0-py3-none-any.whl (66 kB)
Downloading PyYAML-6.0.2-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (762 kB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 763.0/763.0 kB 552.0 MB/s eta 0:00:00
Downloading regex-2024.11.6-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (792 kB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 792.7/792.7 kB 494.0 MB/s eta 0:00:00
Downloading scipy-1.16.0-cp311-cp311-manylinux2014_x86_64.manylinux_2_17_x86_64.whl (35.3 MB)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 35.3/35.3 MB 293.3 MB/s eta 0:00:00
Downloading six-1.17.0-py2.py3-none-any.whl (11 kB)
Downloading sniffio-1.3.1-py3-none-any.whl (10 kB)
Downloading threadpoolctl-3.6.0-py3-none-any.whl (18 kB)
Downloading tqdm-4.67.1-py3-none-any.whl (78 kB)
Downloading typing_inspection-0.4.1-py3-none-any.whl (14 kB)
Downloading xxhash-3.5.0-cp311-cp311-manylinux_2_17_x86_64.manylinux2014_x86_64.whl (194 kB)
Installing collected packages: zstandard, xxhash, urllib3, typing-extensions, tqdm, threadpoolctl, tenacity, sniffio, six, regex, PyYAML, python-dotenv, packaging, ormsgpack, orjson, numpy, jsonpointer, joblib, jmespath, jiter, idna, h11, greenlet, distro, click, charset_normalizer, certifi, annotated-types, uvicorn, typing-inspection, SQLAlchemy, scipy, requests, python-dateutil, pydantic-core, mangum, jsonpatch, httpcore, anyio, tiktoken, starlette, scikit-learn, requests-toolbelt, pydantic, httpx, botocore, s3transfer, openai, langsmith, langgraph-sdk, fastapi, langchain-core, boto3, langgraph-checkpoint, langchain-text-splitters, langchain-openai, langgraph-prebuilt, langchain, langgraph
Successfully installed PyYAML-6.0.2 SQLAlchemy-2.0.41 annotated-types-0.7.0 anyio-4.9.0 boto3-1.39.9 botocore-1.39.9 certifi-2025.7.14 charset_normalizer-3.4.2 click-8.2.1 distro-1.9.0 fastapi-0.116.1 greenlet-3.2.3 h11-0.16.0 httpcore-1.0.9 httpx-0.28.1 idna-3.10 jiter-0.10.0 jmespath-1.0.1 joblib-1.5.1 jsonpatch-1.33 jsonpointer-3.0.0 langchain-0.3.26 langchain-core-0.3.69 langchain-openai-0.3.28 langchain-text-splitters-0.3.8 langgraph-0.5.3 langgraph-checkpoint-2.1.1 langgraph-prebuilt-0.5.2 langgraph-sdk-0.1.73 langsmith-0.4.8 mangum-0.19.0 numpy-2.2.6 openai-1.97.0 orjson-3.11.0 ormsgpack-1.10.0 packaging-25.0 pydantic-2.11.7 pydantic-core-2.33.2 python-dateutil-2.9.0.post0 python-dotenv-1.1.1 regex-2024.11.6 requests-2.32.4 requests-toolbelt-1.0.0 s3transfer-0.13.1 scikit-learn-1.7.1 scipy-1.16.0 six-1.17.0 sniffio-1.3.1 starlette-0.47.1 tenacity-9.1.2 threadpoolctl-3.6.0 tiktoken-0.9.0 tqdm-4.67.1 typing-extensions-4.14.1 typing-inspection-0.4.1 urllib3-2.5.0 uvicorn-0.35.0 xxhash-3.5.0 zstandard-0.23
Listing installed dependencies in temp_deploy:
total 784
drwxr-xr-x 122 runner docker   4096 Jul 20 05:57 .
drwxr-xr-x   4 runner docker   4096 Jul 20 05:56 ..
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 PyYAML-6.0.2.dist-info
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 __pycache__
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 _yaml
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 annotated_types
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 annotated_types-0.7.0.dist-info
drwxr-xr-x   7 runner docker   4096 Jul 20 05:57 anyio
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 anyio-4.9.0.dist-info
drwxr-xr-x   5 runner docker   4096 Jul 20 05:56 app
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 bin
drwxr-xr-x  10 runner docker   4096 Jul 20 05:57 boto3
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 boto3-1.39.9.dist-info
drwxr-xr-x   8 runner docker   4096 Jul 20 05:57 botocore
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 botocore-1.39.9.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 certifi
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 certifi-2025.7.14.dist-info
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 charset_normalizer
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 charset_normalizer-3.4.2.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 click
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 click-8.2.1.dist-info
drwxr-xr-x   6 runner docker   4096 Jul 20 05:57 dateutil
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 distro
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 distro-1.9.0.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 dotenv
drwxr-xr-x   7 runner docker   4096 Jul 20 05:57 fastapi
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 fastapi-0.116.1.dist-info
drwxr-xr-x   5 runner docker   4096 Jul 20 05:57 greenlet
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 greenlet-3.2.3.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 h11
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 h11-0.16.0.dist-info
drwxr-xr-x   6 runner docker   4096 Jul 20 05:57 httpcore
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 httpcore-1.0.9.dist-info
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 httpx
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 httpx-0.28.1.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 idna
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 idna-3.10.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 include
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 jiter
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 jiter-0.10.0.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 jmespath
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 jmespath-1.0.1.dist-info
drwxr-xr-x   5 runner docker   4096 Jul 20 05:57 joblib
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 joblib-1.5.1.dist-info
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 jsonpatch-1.33.dist-info
-rw-r--r--   1 runner docker  29778 Jul 20 05:57 jsonpatch.py
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 jsonpointer-3.0.0.dist-info
-rw-r--r--   1 runner docker  10601 Jul 20 05:57 jsonpointer.py
-rw-r--r--   1 runner docker   2164 Jul 20 05:56 lambda_function.py
drwxr-xr-x  32 runner docker   4096 Jul 20 05:57 langchain
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 langchain-0.3.26.dist-info
drwxr-xr-x  23 runner docker   4096 Jul 20 05:57 langchain_core
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 langchain_core-0.3.69.dist-info
drwxr-xr-x   7 runner docker   4096 Jul 20 05:57 langchain_openai
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 langchain_openai-0.3.28.dist-info
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 langchain_text_splitters
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 langchain_text_splitters-0.3.8.dist-info
drwxr-xr-x  13 runner docker   4096 Jul 20 05:57 langgraph
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 langgraph-0.5.3.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 langgraph_checkpoint-2.1.1.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 langgraph_prebuilt-0.5.2.dist-info
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 langgraph_sdk
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 langgraph_sdk-0.1.73.dist-info
drwxr-xr-x  10 runner docker   4096 Jul 20 05:57 langsmith
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 langsmith-0.4.8.dist-info
drwxr-xr-x   5 runner docker   4096 Jul 20 05:57 mangum
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 mangum-0.19.0.dist-info
drwxr-xr-x  25 runner docker   4096 Jul 20 05:57 numpy
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 numpy-2.2.6.dist-info
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 numpy.libs
drwxr-xr-x  10 runner docker   4096 Jul 20 05:57 openai
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 openai-1.97.0.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 orjson
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 orjson-3.11.0.dist-info
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 ormsgpack
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 ormsgpack-1.10.0.dist-info
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 packaging
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 packaging-25.0.dist-info
drwxr-xr-x   8 runner docker   4096 Jul 20 05:57 pydantic
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 pydantic-2.11.7.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 pydantic_core
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 pydantic_core-2.33.2.dist-info
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 python_dateutil-2.9.0.post0.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 python_dotenv-1.1.1.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 regex
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 regex-2024.11.6.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 requests
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 requests-2.32.4.dist-info
drwxr-xr-x  10 runner docker   4096 Jul 20 05:57 requests_toolbelt
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 requests_toolbelt-1.0.0.dist-info
-rw-r--r--   1 runner docker    273 Jul 20 05:56 requirements.txt
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 s3transfer
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 s3transfer-0.13.1.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 scikit_learn-1.7.1.dist-info
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 scikit_learn.libs
drwxr-xr-x  23 runner docker   4096 Jul 20 05:57 scipy
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 scipy-1.16.0.dist-info
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 scipy.libs
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 six-1.17.0.dist-info
-rw-r--r--   1 runner docker  34703 Jul 20 05:57 six.py
drwxr-xr-x  34 runner docker   4096 Jul 20 05:57 sklearn
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 sniffio
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 sniffio-1.3.1.dist-info
drwxr-xr-x  15 runner docker   4096 Jul 20 05:57 sqlalchemy
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 sqlalchemy-2.0.41.dist-info
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 starlette
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 starlette-0.47.1.dist-info
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 tenacity
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 tenacity-9.1.2.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 threadpoolctl-3.6.0.dist-info
-rw-r--r--   1 runner docker  50722 Jul 20 05:57 threadpoolctl.py
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 tiktoken
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 tiktoken-0.9.0.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 tiktoken_ext
drwxr-xr-x   4 runner docker   4096 Jul 20 05:57 tqdm
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 tqdm-4.67.1.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 typing_extensions-4.14.1.dist-info
-rw-r--r--   1 runner docker 157408 Jul 20 05:57 typing_extensions.py
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 typing_inspection
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 typing_inspection-0.4.1.dist-info
drwxr-xr-x   6 runner docker   4096 Jul 20 05:57 urllib3
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 urllib3-2.5.0.dist-info
drwxr-xr-x   8 runner docker   4096 Jul 20 05:57 uvicorn
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 uvicorn-0.35.0.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 xxhash
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 xxhash-3.5.0.dist-info
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 yaml
drwxr-xr-x   3 runner docker   4096 Jul 20 05:57 zstandard
drwxr-xr-x   2 runner docker   4096 Jul 20 05:57 zstandard-0.23.0.dist-info
Verifying that dependencies were installed correctly
Error: Syntax error in 
[Errno 2] No such file or directory: ''cat: '': No such file or directory
Error: Process completed with exit code 1.