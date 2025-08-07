# Use AWS Lambda Python 3.13 base image
FROM public.ecr.aws/lambda/python:3.13

# Set environment variables
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1
ENV TRANSFORMERS_CACHE=/tmp/transformers_cache
ENV HF_HOME=/tmp/huggingface_cache

# Copy requirements first for better caching
COPY requirements.txt ${LAMBDA_TASK_ROOT}/

# Install Python dependencies (prefer pre-compiled wheels for ML packages)
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir \
    --only-binary=torch,transformers,tokenizers,safetensors \
    -r requirements.txt

# Copy function code
COPY lambda_function.py ${LAMBDA_TASK_ROOT}/

# Pre-download the model to reduce cold start time
RUN python -c "from transformers import pipeline; pipeline('text2text-generation', model='fabiochiu/t5-base-medium-title-generation')"

# Set the CMD to your handler
CMD ["lambda_function.lambda_handler"]
