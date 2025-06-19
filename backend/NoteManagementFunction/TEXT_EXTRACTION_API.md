# Text Extraction API Documentation

## Overview
This API provides functionality to extract text from images using AWS Textract service. It supports multiple input methods including image URLs, S3 objects, and direct image bytes.

## Endpoints

### 1. Test Text Extraction
**GET** `/notes/test-text-extraction`

Tests the text extraction functionality with a sample image.

**Response:**
```json
{
  "success": true,
  "data": {
    "extractedText": "Extracted text content",
    "wordCount": 10,
    "characterCount": 50,
    "detectedLanguages": [],
    "confidence": 0.95,
    "processingTime": "Test completed"
  },
  "message": "Text extraction test completed successfully"
}
```

### 2. Extract Text from Image
**POST** `/notes/extract-text`

Extracts text from an image using the specified method.

**Request Body:**
```json
{
  "imageUrl": "https://example.com/image.jpg",
  "s3BucketName": "my-bucket",
  "s3Key": "path/to/image.jpg",
  "imageBytes": [255, 216, 255, ...],
  "extractionMethod": "url"
}
```

**Extraction Methods:**
- `"url"`: Extract from image URL
- `"s3"`: Extract from S3 object
- `"bytes"`: Extract from image bytes

**Response:**
```json
{
  "success": true,
  "data": {
    "extractedText": "Extracted text from the image",
    "wordCount": 15,
    "characterCount": 75,
    "detectedLanguages": [],
    "confidence": 0.95,
    "processingTime": "1250.50ms"
  },
  "message": "Successfully extracted 15 words from image"
}
```

## Usage Examples

### Extract from Image URL
```bash
curl -X POST https://your-api-gateway-url/notes/extract-text \
  -H "Content-Type: application/json" \
  -d '{
    "imageUrl": "https://example.com/document.jpg",
    "extractionMethod": "url"
  }'
```

### Extract from S3
```bash
curl -X POST https://your-api-gateway-url/notes/extract-text \
  -H "Content-Type: application/json" \
  -d '{
    "s3BucketName": "my-documents-bucket",
    "s3Key": "documents/receipt.jpg",
    "extractionMethod": "s3"
  }'
```

### Extract from Image Bytes
```bash
curl -X POST https://your-api-gateway-url/notes/extract-text \
  -H "Content-Type: application/json" \
  -d '{
    "imageBytes": [255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, 0, 72, 0, 72, 0, 0],
    "extractionMethod": "bytes"
  }'
```

## Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "message": "Image URL is required for URL extraction method"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "message": "Failed to extract text from image",
  "error": "Detailed error message"
}
```

## AWS Permissions Required

The Lambda function needs the following IAM permissions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "textract:DetectDocumentText",
        "textract:AnalyzeDocument"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject"
      ],
      "Resource": "arn:aws:s3:::your-bucket-name/*"
    }
  ]
}
```

## Supported Image Formats
- JPEG
- PNG
- TIFF
- PDF (first page only)

## Limitations
- Maximum image size: 5MB
- Maximum processing time: 30 seconds
- Text extraction accuracy depends on image quality
- Handwritten text recognition may have lower accuracy than printed text 