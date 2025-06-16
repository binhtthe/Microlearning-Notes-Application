# Set OpenAI API Key for KnowledgeExtractionFunction
# This script sets the environment variable for local testing

Write-Host "Setting OpenAI API Key..." -ForegroundColor Green
$env:OPENAI_API_KEY = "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"

Write-Host "OpenAI API Key has been set for this session." -ForegroundColor Green
Write-Host "You can now test the KnowledgeExtractionFunction locally." -ForegroundColor Yellow
Write-Host ""
Write-Host "To test the function, run:" -ForegroundColor Cyan
Write-Host "python test_function.py" -ForegroundColor White
Write-Host ""
Read-Host "Press Enter to continue"
