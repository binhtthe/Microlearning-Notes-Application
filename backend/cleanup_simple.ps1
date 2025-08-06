# Simple cleanup script for Python Lambda packages
Write-Host "Cleaning up Python Lambda packages..." -ForegroundColor Green

$functions = @(
    "KnowledgeExtractionFunction",
    "Level1QuestionGenerationFunction", 
    "Level2EvaluationFunction",
    "Level2QuestionGenerationFunction",
    "Level3EvaluationFunction",
    "Level3QuestionGenerationFunction",
    "TitleGenerationFunction"
)

$totalFreed = 0

foreach ($func in $functions) {
    Write-Host "Processing $func..." -ForegroundColor Yellow
    
    if (Test-Path $func) {
        # Remove package directory
        if (Test-Path "$func\package") {
            $size = (Get-ChildItem "$func\package" -Recurse | Measure-Object -Property Length -Sum).Sum
            Remove-Item "$func\package" -Recurse -Force -ErrorAction SilentlyContinue
            $totalFreed += $size
            Write-Host "  Removed package directory: $([math]::Round($size/1MB, 2)) MB" -ForegroundColor Green
        }
        
        # Remove Python cache
        if (Test-Path "$func\__pycache__") {
            Remove-Item "$func\__pycache__" -Recurse -Force -ErrorAction SilentlyContinue
            Write-Host "  Removed __pycache__" -ForegroundColor Green
        }
        
        # Remove individual package directories that are installed directly
        $packageDirs = Get-ChildItem $func -Directory | Where-Object { 
            $_.Name -match "(boto3|botocore|torch|numpy|scipy|transformers|requests|openai|pydantic)" -or
            $_.Name -match "\.dist-info$" -or
            $_.Name -match "\.egg-info$"
        }
        
        foreach ($dir in $packageDirs) {
            $size = (Get-ChildItem $dir.FullName -Recurse | Measure-Object -Property Length -Sum).Sum
            Remove-Item $dir.FullName -Recurse -Force -ErrorAction SilentlyContinue
            $totalFreed += $size
            Write-Host "  Removed $($dir.Name): $([math]::Round($size/1MB, 2)) MB" -ForegroundColor Green
        }
        
        # Remove zip files
        Get-ChildItem "$func\*.zip" | ForEach-Object {
            $size = $_.Length
            Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue
            $totalFreed += $size
            Write-Host "  Removed $($_.Name): $([math]::Round($size/1MB, 2)) MB" -ForegroundColor Green
        }
    }
}

Write-Host ""
Write-Host "Cleanup completed!" -ForegroundColor Green
Write-Host "Total space freed: $([math]::Round($totalFreed/1MB, 2)) MB" -ForegroundColor Cyan
