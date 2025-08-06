# PowerShell script to clean up heavy Python package files from Lambda functions
# This will free up significant disk space by removing package directories

Write-Host "🧹 Starting cleanup of Python Lambda function packages..." -ForegroundColor Green

# Define the Python Lambda function directories
$pythonFunctions = @(
    "KnowledgeExtractionFunction",
    "Level1QuestionGenerationFunction", 
    "Level2EvaluationFunction",
    "Level2QuestionGenerationFunction",
    "Level3EvaluationFunction",
    "Level3QuestionGenerationFunction",
    "TitleGenerationFunction"
)

$totalSizeFreed = 0

foreach ($functionDir in $pythonFunctions) {
    $functionPath = Join-Path $PSScriptRoot $functionDir
    
    if (Test-Path $functionPath) {
        Write-Host "📂 Processing: $functionDir" -ForegroundColor Yellow
        
        # List of directories and files to clean up
        $itemsToClean = @(
            "package",           # pip install -t package creates this
            "__pycache__",       # Python cache files
            "*.pyc",            # Compiled Python files
            "*.pyo",            # Optimized Python files
            "*.egg-info",       # Package info directories
            "*.dist-info",      # Distribution info directories
            "build",            # Build directories
            "dist",             # Distribution directories
            ".pytest_cache",    # Pytest cache
            "node_modules",     # If any Node.js packages accidentally installed
            "*.zip",            # Old deployment packages
            "*.tar.gz",         # Compressed packages
            # Specific heavy packages that might be installed directly
            "torch*",
            "tensorflow*", 
            "numpy*",
            "scipy*",
            "pandas*",
            "sklearn*",
            "transformers*",
            "boto3*",
            "botocore*",
            "requests*",
            "urllib3*",
            "certifi*",
            "charset_normalizer*",
            "idna*",
            "openai*",
            "pydantic*",
            "httpx*",
            "httpcore*",
            "anyio*",
            "sniffio*",
            "h11*",
            "jmespath*",
            "s3transfer*",
            "python_dateutil*",
            "dateutil*",
            "six*",
            "tqdm*",
            "colorama*",
            "distro*",
            "annotated_types*",
            "pydantic_core*",
            "jiter*",
            "markupsafe*",
            "yaml*",
            "PyYAML*",
            "MarkupSafe*",
            "_yaml*",
            "functorch*",
            "mpmath*",
            "torchgen*",
            "share*",
            "bin*",
            "*.libs*"
        )
        
        $functionSizeFreed = 0
        
        foreach ($item in $itemsToClean) {
            $itemPath = Join-Path $functionPath $item
            
            # Handle wildcards
            if ($item.Contains("*")) {
                $matchingItems = Get-ChildItem -Path $functionPath -Name $item -ErrorAction SilentlyContinue
                foreach ($matchingItem in $matchingItems) {
                    $fullPath = Join-Path $functionPath $matchingItem
                    if (Test-Path $fullPath) {
                        try {
                            $size = (Get-ChildItem -Path $fullPath -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
                            if ($size -gt 0) {
                                $functionSizeFreed += $size
                                Remove-Item -Path $fullPath -Recurse -Force -ErrorAction SilentlyContinue
                                Write-Host "  ✅ Removed: $matchingItem ($([math]::Round($size/1MB, 2)) MB)" -ForegroundColor Green
                            }
                        }
                        catch {
                            Write-Host "  ⚠️  Could not remove: $matchingItem" -ForegroundColor Yellow
                        }
                    }
                }
            }
            else {
                # Handle exact matches
                if (Test-Path $itemPath) {
                    try {
                        $size = (Get-ChildItem -Path $itemPath -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
                        if ($size -gt 0) {
                            $functionSizeFreed += $size
                            Remove-Item -Path $itemPath -Recurse -Force -ErrorAction SilentlyContinue
                            Write-Host "  ✅ Removed: $item ($([math]::Round($size/1MB, 2)) MB)" -ForegroundColor Green
                        }
                    }
                    catch {
                        Write-Host "  ⚠️  Could not remove: $item" -ForegroundColor Yellow
                    }
                }
            }
        }
        
        $totalSizeFreed += $functionSizeFreed
        Write-Host "  📊 Total freed in $functionDir`: $([math]::Round($functionSizeFreed/1MB, 2)) MB" -ForegroundColor Cyan
    }
    else {
        Write-Host "  ❌ Directory not found: $functionPath" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "🎉 Cleanup completed!" -ForegroundColor Green
Write-Host "💾 Total disk space freed: $([math]::Round($totalSizeFreed/1MB, 2)) MB" -ForegroundColor Cyan
Write-Host ""
Write-Host "📋 What was cleaned:" -ForegroundColor Yellow
Write-Host "  • Python package directories (package/)" 
Write-Host "  • Python cache files (__pycache__, *.pyc)"
Write-Host "  • Heavy ML libraries (torch, transformers, etc.)"
Write-Host "  • AWS SDK packages (boto3, botocore)"
Write-Host "  • HTTP libraries (requests, httpx, etc.)"
Write-Host "  • Build and distribution files"
Write-Host "  • Old deployment packages (*.zip, *.tar.gz)"
Write-Host ""
Write-Host "✅ Your Python Lambda functions are now much lighter!" -ForegroundColor Green
Write-Host "💡 Note: You can always reinstall packages when needed for deployment" -ForegroundColor Blue
