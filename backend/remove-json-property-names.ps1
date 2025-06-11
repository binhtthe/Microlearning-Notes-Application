# PowerShell script to remove JsonPropertyName attributes from all C# files
# This script will clean up all JsonPropertyName attributes since we're now using global camelCase policy

Write-Host "Starting removal of JsonPropertyName attributes..." -ForegroundColor Green

# Get all C# files in Common directory
$files = Get-ChildItem -Path "Common" -Recurse -Filter "*.cs"

$totalFiles = $files.Count
$processedFiles = 0
$modifiedFiles = 0

foreach ($file in $files) {
    $processedFiles++
    Write-Progress -Activity "Processing files" -Status "Processing $($file.Name)" -PercentComplete (($processedFiles / $totalFiles) * 100)
    
    $content = Get-Content $file.FullName -Raw
    $originalContent = $content
    
    # Remove JsonPropertyName attributes (with various spacing patterns)
    $content = $content -replace '\s*\[JsonPropertyName\("[^"]*"\)\]\s*\r?\n', "`n"
    
    # Remove using System.Text.Json.Serialization; statements
    $content = $content -replace 'using System\.Text\.Json\.Serialization;\s*\r?\n', ''
    
    # Clean up extra blank lines (more than 2 consecutive)
    $content = $content -replace '\n\s*\n\s*\n', "`n`n"
    
    # Only write if content changed
    if ($content -ne $originalContent) {
        Set-Content $file.FullName $content -NoNewline
        $modifiedFiles++
        Write-Host "Modified: $($file.Name)" -ForegroundColor Yellow
    }
}

Write-Host "`nCompleted!" -ForegroundColor Green
Write-Host "Processed: $processedFiles files" -ForegroundColor Cyan
Write-Host "Modified: $modifiedFiles files" -ForegroundColor Cyan
Write-Host "`nAll JsonPropertyName attributes have been removed." -ForegroundColor Green
Write-Host "Your JsonHelper.cs now handles camelCase conversion globally!" -ForegroundColor Green
