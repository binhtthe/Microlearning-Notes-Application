using System;
using System.Threading.Tasks;
using Xunit;
using AtomManagementFunction.Services;
using Common.Repositories;
using Amazon.DynamoDBv2;
using Amazon.Lambda;
using Moq;

namespace AtomManagementFunction.Tests;

public class KnowledgeExtractionTests
{
    [Fact]
    public void KnowledgeExtractionService_Constructor_ShouldInitializeCorrectly()
    {
        // Arrange
        var mockLambdaClient = new Mock<IAmazonLambda>();
        var functionName = "test-function";

        // Act
        var knowledgeService = new KnowledgeExtractionService(mockLambdaClient.Object, functionName);

        // Assert
        Assert.NotNull(knowledgeService);
    }

    [Fact]
    public async Task ExtractAtomsFromTextAsync_WithMockLambdaClient_ShouldCallLambda()
    {
        // Arrange
        var mockLambdaClient = new Mock<IAmazonLambda>();
        var knowledgeService = new KnowledgeExtractionService(mockLambdaClient.Object, "test-function");

        var text = "Test content for extraction";
        var userId = "test-user";

        // Setup mock to return a successful response
        mockLambdaClient.Setup(x => x.InvokeAsync(It.IsAny<Amazon.Lambda.Model.InvokeRequest>(), default))
            .ReturnsAsync(new Amazon.Lambda.Model.InvokeResponse
            {
                StatusCode = 200,
                Payload = new System.IO.MemoryStream(System.Text.Encoding.UTF8.GetBytes(
                    "{\"success\": true, \"totalConcepts\": 5, \"extractedAtoms\": []}"
                ))
            });

        // Act
        var result = await knowledgeService.ExtractAtomsFromTextAsync(text, userId);

        // Assert
        Assert.True(result.Success);
        mockLambdaClient.Verify(x => x.InvokeAsync(It.IsAny<Amazon.Lambda.Model.InvokeRequest>(), default), Times.Once);
    }

    [Fact]
    public void ExtractAtomsRequest_Validation_ShouldRequireUserId()
    {
        // Arrange
        var request = new Common.Requests.AtomRequests.ExtractAtomsRequest
        {
            Content = "Test content",
            // UserId is missing
        };
        
        // Act & Assert
        var validationContext = new System.ComponentModel.DataAnnotations.ValidationContext(request);
        var validationResults = new System.Collections.Generic.List<System.ComponentModel.DataAnnotations.ValidationResult>();
        var isValid = System.ComponentModel.DataAnnotations.Validator.TryValidateObject(request, validationContext, validationResults, true);
        
        Assert.False(isValid);
        Assert.Contains(validationResults, v => v.MemberNames.Contains("UserId"));
    }

    [Fact]
    public void ExtractAtomsRequest_Validation_ShouldRequireContent()
    {
        // Arrange
        var request = new Common.Requests.AtomRequests.ExtractAtomsRequest
        {
            UserId = "test-user",
            // Content is missing
        };
        
        // Act & Assert
        var validationContext = new System.ComponentModel.DataAnnotations.ValidationContext(request);
        var validationResults = new System.Collections.Generic.List<System.ComponentModel.DataAnnotations.ValidationResult>();
        var isValid = System.ComponentModel.DataAnnotations.Validator.TryValidateObject(request, validationContext, validationResults, true);
        
        Assert.False(isValid);
        Assert.Contains(validationResults, v => v.MemberNames.Contains("Content"));
    }

    [Fact]
    public void ExtractAtomsRequest_DefaultValues_ShouldBeSet()
    {
        // Arrange & Act
        var request = new Common.Requests.AtomRequests.ExtractAtomsRequest
        {
            UserId = "test-user",
            Content = "test content"
        };
        
        // Assert
        Assert.Equal(800, request.ChunkSize);
        Assert.Equal(100, request.ChunkOverlap);
    }
}
