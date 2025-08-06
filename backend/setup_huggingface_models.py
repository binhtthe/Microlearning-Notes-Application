#!/usr/bin/env python3
"""
Setup script for Hugging Face models used in title generation.
This script downloads and caches the models locally for faster startup.
"""

import os
import sys
import argparse
from pathlib import Path
from transformers import pipeline, AutoTokenizer, AutoModelForSeq2SeqLM
import torch

# Model configurations
MODELS = {
    "english": {
        "name": "sshleifer/distilbart-cnn-12-6",
        "description": "DistilBART model for English summarization (306MB, 82M parameters)",
        "task": "summarization"
    },
    "vietnamese": {
        "name": "vinai/bartpho-word",
        "description": "BARTPho model for Vietnamese summarization (558MB, 140M parameters)",
        "task": "summarization"
    }
}

def check_system_requirements():
    """Check if system meets requirements for running models."""
    print("🔍 Checking system requirements...")
    
    # Check Python version
    if sys.version_info < (3, 8, 0):
        print("❌ Python 3.8+ is required")
        return False
    
    print(f"✅ Python {sys.version}")
    
    # Check available memory (rough estimate)
    try:
        import psutil
        memory_gb = psutil.virtual_memory().total / (1024**3)
        print(f"✅ Available RAM: {memory_gb:.1f} GB")
        
        if memory_gb < 4:
            print("⚠️  Warning: Less than 4GB RAM available. Models may run slowly.")
        elif memory_gb >= 8:
            print("✅ Sufficient RAM for optimal performance")
    except ImportError:
        print("ℹ️  Install 'psutil' to check memory requirements")
    
    # Check GPU availability
    if torch.cuda.is_available():
        gpu_name = torch.cuda.get_device_name(0)
        gpu_memory = torch.cuda.get_device_properties(0).total_memory / (1024**3)
        print(f"✅ GPU available: {gpu_name} ({gpu_memory:.1f} GB VRAM)")
    else:
        print("ℹ️  No GPU detected. Models will run on CPU.")
    
    return True

def download_model(model_key, cache_dir=None, use_gpu=False):
    """Download and cache a specific model."""
    model_info = MODELS[model_key]
    model_name = model_info["name"]
    
    print(f"\n📥 Downloading {model_key} model: {model_name}")
    print(f"📝 Description: {model_info['description']}")
    
    try:
        # Set device
        device = 0 if use_gpu and torch.cuda.is_available() else -1
        device_name = "GPU" if device == 0 else "CPU"
        print(f"🎯 Target device: {device_name}")
        
        # Download tokenizer and model
        print("📦 Downloading tokenizer...")
        tokenizer = AutoTokenizer.from_pretrained(
            model_name,
            cache_dir=cache_dir
        )
        
        print("📦 Downloading model...")
        model = AutoModelForSeq2SeqLM.from_pretrained(
            model_name,
            cache_dir=cache_dir,
            torch_dtype=torch.float16 if use_gpu else torch.float32
        )
        
        # Create pipeline to ensure everything works
        print("🔧 Creating pipeline...")
        pipe = pipeline(
            model_info["task"],
            model=model,
            tokenizer=tokenizer,
            device=device,
            torch_dtype=torch.float16 if use_gpu else torch.float32
        )
        
        # Test the pipeline
        print("🧪 Testing pipeline...")
        test_text = "Machine learning is a subset of artificial intelligence that focuses on algorithms and statistical models."
        if model_key == "vietnamese":
            test_text = "Học máy là một phần của trí tuệ nhân tạo tập trung vào các thuật toán và mô hình thống kê."
        
        result = pipe(
            test_text,
            max_length=15,
            min_length=3,
            do_sample=False,
            early_stopping=True
        )
        
        print(f"✅ Test successful: '{result[0]['summary_text']}'")
        print(f"✅ {model_key} model ready!")
        
        return True
        
    except Exception as e:
        print(f"❌ Error downloading {model_key} model: {e}")
        return False

def setup_models(models_to_setup=None, cache_dir=None, use_gpu=False):
    """Setup specified models or all models."""
    if models_to_setup is None:
        models_to_setup = list(MODELS.keys())
    
    print("🚀 Setting up Hugging Face models for title generation")
    print("=" * 60)
    
    # Check system requirements
    if not check_system_requirements():
        print("❌ System requirements not met")
        return False
    
    # Create cache directory if specified
    if cache_dir:
        cache_path = Path(cache_dir)
        cache_path.mkdir(parents=True, exist_ok=True)
        print(f"📁 Using cache directory: {cache_path.absolute()}")
    
    # Download models
    success_count = 0
    for model_key in models_to_setup:
        if model_key not in MODELS:
            print(f"❌ Unknown model: {model_key}")
            continue
            
        if download_model(model_key, cache_dir, use_gpu):
            success_count += 1
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 SETUP SUMMARY")
    print("=" * 60)
    print(f"✅ Successfully set up: {success_count}/{len(models_to_setup)} models")
    
    if success_count == len(models_to_setup):
        print("🎉 All models ready for title generation!")
        print("\nTo enable Hugging Face title generation:")
        print("1. Set 'HuggingFace:EnableTitleGeneration' to true in appsettings.json")
        print("2. Set 'TitleGeneration:EnableHuggingFace' to true in appsettings.json")
        if use_gpu:
            print("3. Set 'HuggingFace:UseGPU' to true for GPU acceleration")
        return True
    else:
        print("⚠️  Some models failed to download. Check errors above.")
        return False

def main():
    parser = argparse.ArgumentParser(description="Setup Hugging Face models for title generation")
    parser.add_argument(
        "--models", 
        nargs="+", 
        choices=list(MODELS.keys()) + ["all"],
        default=["all"],
        help="Models to setup (default: all)"
    )
    parser.add_argument(
        "--cache-dir",
        type=str,
        help="Directory to cache models (default: system cache)"
    )
    parser.add_argument(
        "--gpu",
        action="store_true",
        help="Setup models for GPU usage"
    )
    parser.add_argument(
        "--list-models",
        action="store_true",
        help="List available models and exit"
    )
    
    args = parser.parse_args()
    
    if args.list_models:
        print("📋 Available models:")
        for key, info in MODELS.items():
            print(f"  {key}: {info['name']}")
            print(f"    {info['description']}")
        return
    
    models_to_setup = list(MODELS.keys()) if "all" in args.models else args.models
    
    try:
        success = setup_models(models_to_setup, args.cache_dir, args.gpu)
        sys.exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n⏹️  Setup interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n💥 Unexpected error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
