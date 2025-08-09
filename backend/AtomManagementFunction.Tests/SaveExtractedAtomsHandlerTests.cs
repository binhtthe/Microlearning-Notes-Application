using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Handlers;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;
using static Common.Requests.AtomRequests;
using Moq;
using Xunit;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    // Interface để mock AtomService
    public interface IAtomServiceWrapper
    {
        Task<CreateAtomResponse> CreateAtomAsync(CreateAtomRequest request);
    }

    // Wrapper class để wrap AtomService
    public class SaveExtractedAtomsAtomServiceWrapper : IAtomServiceWrapper
    {
        private readonly AtomService _atomService;

        public SaveExtractedAtomsAtomServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<CreateAtomResponse> CreateAtomAsync(CreateAtomRequest request)
        {
            return await _atomService.CreateAtomAsync(request);
        }
    }

    // Wrapper cho SaveExtractedAtomsHandler để inject IAtomServiceWrapper
    public class SaveExtractedAtomsHandlerWrapper
    {
        private readonly IAtomServiceWrapper _atomServiceWrapper;

        public SaveExtractedAtomsHandlerWrapper(IAtomServiceWrapper atomServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("SaveExtractedAtomsHandler: Starting to save extracted atoms");

                // Parse the request body
                if (string.IsNullOrEmpty(request.Body))
                {
                    context.Logger.LogError("SaveExtractedAtomsHandler: Request body is empty");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Request body is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var saveRequest = JsonHelper.Deserialize<AtomRequests.SaveExtractedAtomsRequest>(request.Body);

                if (saveRequest == null)
                {
                    context.Logger.LogError("SaveExtractedAtomsHandler: Failed to deserialize request");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid request format" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Validate required fields
                if (string.IsNullOrEmpty(saveRequest.UserId))
                {
                    context.Logger.LogError("SaveExtractedAtomsHandler: UserId is required");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "UserId is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                if (saveRequest.Atoms == null || saveRequest.Atoms.Count == 0)
                {
                    context.Logger.LogError("SaveExtractedAtomsHandler: No atoms to save");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "At least one atom is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"SaveExtractedAtomsHandler: Saving {saveRequest.Atoms.Count} atoms for user {saveRequest.UserId}");

                var savedAtoms = new List<AtomResponse>();
                var failedAtoms = new List<string>();

                // Save each atom
                foreach (var atomData in saveRequest.Atoms)
                {
                    context.Logger.LogInformation($"SaveExtractedAtomsHandler: Processing atom: {atomData.AtomId}, NoteId: {atomData.NoteId}");
                    try
                    {
                        var createRequest = new CreateAtomRequest
                        {
                            UserId = saveRequest.UserId,
                            NoteId = atomData.NoteId,
                            Title = atomData.Title,
                            Content = atomData.Content,
                            Type = atomData.Type ?? "concept",
                            ImportanceScore = atomData.ImportanceScore ?? 3.0m,
                            DifficultyScore = atomData.DifficultyScore ?? 3.0m,
                            Tags = atomData.Tags ?? new List<string>()
                        };

                        context.Logger.LogInformation($"SaveExtractedAtomsHandler: Created CreateAtomRequest - NoteId: {createRequest.NoteId}");

                        var createResponse = await _atomServiceWrapper.CreateAtomAsync(createRequest);

                        if (createResponse?.Atom != null)
                        {
                            context.Logger.LogInformation($"SaveExtractedAtomsHandler: Successfully saved atom: {createResponse.Atom.AtomId}, NoteId: {createResponse.Atom.NoteId}");
                            savedAtoms.Add(createResponse.Atom);
                        }
                        else
                        {
                            failedAtoms.Add($"Failed to save atom: {createResponse?.Message ?? "Unknown error"}");
                            context.Logger.LogError($"SaveExtractedAtomsHandler: Failed to save atom: {createResponse?.Message ?? "Unknown error"}");
                        }
                    }
                    catch (Exception ex)
                    {
                        failedAtoms.Add($"Exception saving atom: {ex.Message}");
                        context.Logger.LogError($"SaveExtractedAtomsHandler: Exception saving atom: {ex.Message}");
                    }
                }

                // Prepare response
                var response = new SaveExtractedAtomsResponse
                {
                    Success = savedAtoms.Count > 0,
                    SavedAtoms = savedAtoms,
                    TotalRequested = saveRequest.Atoms.Count,
                    TotalSaved = savedAtoms.Count,
                    TotalFailed = failedAtoms.Count,
                    FailedReasons = failedAtoms,
                    Message = $"Successfully saved {savedAtoms.Count} out of {saveRequest.Atoms.Count} atoms"
                };

                if (failedAtoms.Count > 0)
                {
                    response.Message += $". {failedAtoms.Count} atoms failed to save.";
                }

                context.Logger.LogInformation($"SaveExtractedAtomsHandler: Completed. Saved: {savedAtoms.Count}, Failed: {failedAtoms.Count}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = savedAtoms.Count > 0 ? 200 : 500,
                    Body = JsonHelper.Serialize(response),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"SaveExtractedAtomsHandler: Unexpected error: {ex.Message}");
                context.Logger.LogError($"SaveExtractedAtomsHandler: Stack trace: {ex.StackTrace}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new SaveExtractedAtomsResponse
                    {
                        Success = false,
                        Message = "Internal server error while saving atoms",
                        FailedReasons = new List<string> { ex.Message }
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    public class SaveExtractedAtomsHandlerTests
    {
        private readonly Mock<IAtomServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly SaveExtractedAtomsHandlerWrapper _handler;

        public SaveExtractedAtomsHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IAtomServiceWrapper>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new SaveExtractedAtomsHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_RequestBodyEmpty_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Request body is required", result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
        }

        [Fact]
        public async Task HandleAsync_RequestBodyEmptyString_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = ""
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Request body is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_InvalidJson_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json format }"
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Contains("Internal server error while saving atoms", result.Body);
        }

        [Fact]
        public async Task HandleAsync_MissingUserId_ReturnsBadRequest()
        {
            // Arrange
            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = null,
                Atoms = new List<AtomRequests.ExtractedAtomData>
                {
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom",
                        Content = "Test content"
                    }
                }
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_EmptyUserId_ReturnsBadRequest()
        {
            // Arrange
            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "",
                Atoms = new List<AtomRequests.ExtractedAtomData>
                {
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom",
                        Content = "Test content"
                    }
                }
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_NullAtoms_ReturnsBadRequest()
        {
            // Arrange
            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "user-123",
                Atoms = null
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("At least one atom is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_EmptyAtomsList_ReturnsBadRequest()
        {
            // Arrange
            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "user-123",
                Atoms = new List<AtomRequests.ExtractedAtomData>()
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("At least one atom is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_SaveAllAtomsSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "user-123",
                NoteId = "note-456",
                Atoms = new List<AtomRequests.ExtractedAtomData>
                {
                    new AtomRequests.ExtractedAtomData
                    {
                        AtomId = "atom-1",
                        Title = "Test Atom 1",
                        Content = "Test content 1",
                        Type = "concept",
                        ImportanceScore = 4.0m,
                        DifficultyScore = 3.0m,
                        Tags = new List<string> { "tag1", "tag2" }
                    },
                    new AtomRequests.ExtractedAtomData
                    {
                        AtomId = "atom-2",
                        Title = "Test Atom 2",
                        Content = "Test content 2",
                        Type = "formula",
                        ImportanceScore = 5.0m,
                        DifficultyScore = 4.0m,
                        Tags = new List<string> { "tag3" }
                    }
                }
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            var expectedResponse1 = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "saved-atom-1",
                    Title = "Test Atom 1",
                    Content = "Test content 1",
                    UserId = "user-123",
                    NoteId = "note-456"
                },
                Message = "Atom created successfully"
            };

            var expectedResponse2 = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "saved-atom-2",
                    Title = "Test Atom 2",
                    Content = "Test content 2",
                    UserId = "user-123",
                    NoteId = "note-456"
                },
                Message = "Atom created successfully"
            };

            _mockAtomServiceWrapper
                .SetupSequence(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ReturnsAsync(expectedResponse1)
                .ReturnsAsync(expectedResponse2);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<SaveExtractedAtomsResponse>(result.Body);
            Assert.True(responseBody.Success);
            Assert.Equal(2, responseBody.TotalRequested);
            Assert.Equal(2, responseBody.TotalSaved);
            Assert.Equal(0, responseBody.TotalFailed);
            Assert.Equal(2, responseBody.SavedAtoms.Count);
            Assert.Empty(responseBody.FailedReasons);
            Assert.Contains("Successfully saved 2 out of 2 atoms", responseBody.Message);
        }

        [Fact]
        public async Task HandleAsync_PartialSaveSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "user-123",
                Atoms = new List<AtomRequests.ExtractedAtomData>
                {
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom 1",
                        Content = "Test content 1"
                    },
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom 2",
                        Content = "Test content 2"
                    },
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom 3",
                        Content = "Test content 3"
                    }
                }
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            var expectedResponse = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "saved-atom-1",
                    Title = "Test Atom 1",
                    Content = "Test content 1",
                    UserId = "user-123"
                },
                Message = "Atom created successfully"
            };

            _mockAtomServiceWrapper
                .SetupSequence(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ReturnsAsync(expectedResponse)
                .ReturnsAsync((CreateAtomResponse)null)
                .ReturnsAsync(new CreateAtomResponse { Atom = null });

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<SaveExtractedAtomsResponse>(result.Body);
            Assert.True(responseBody.Success);
            Assert.Equal(3, responseBody.TotalRequested);
            Assert.Equal(1, responseBody.TotalSaved);
            Assert.Equal(2, responseBody.TotalFailed);
            Assert.Single(responseBody.SavedAtoms);
            Assert.Equal(2, responseBody.FailedReasons.Count);
            Assert.Contains("Successfully saved 1 out of 3 atoms", responseBody.Message);
            Assert.Contains("2 atoms failed to save", responseBody.Message);
        }

        [Fact]
        public async Task HandleAsync_AllAtomsFail_ReturnsInternalServerError()
        {
            // Arrange
            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "user-123",
                Atoms = new List<AtomRequests.ExtractedAtomData>
                {
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom 1",
                        Content = "Test content 1"
                    },
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom 2",
                        Content = "Test content 2"
                    }
                }
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            _mockAtomServiceWrapper
                .Setup(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ReturnsAsync((CreateAtomResponse)null);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<SaveExtractedAtomsResponse>(result.Body);
            Assert.False(responseBody.Success);
            Assert.Equal(2, responseBody.TotalRequested);
            Assert.Equal(0, responseBody.TotalSaved);
            Assert.Equal(2, responseBody.TotalFailed);
            Assert.Empty(responseBody.SavedAtoms);
            Assert.Equal(2, responseBody.FailedReasons.Count);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ContinuesProcessing()
        {
            // Arrange
            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "user-123",
                Atoms = new List<AtomRequests.ExtractedAtomData>
                {
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom 1",
                        Content = "Test content 1"
                    },
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom 2",
                        Content = "Test content 2"
                    },
                    new AtomRequests.ExtractedAtomData
                    {
                        Title = "Test Atom 3",
                        Content = "Test content 3"
                    }
                }
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            var expectedResponse = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "saved-atom-2",
                    Title = "Test Atom 2",
                    Content = "Test content 2",
                    UserId = "user-123"
                }
            };

            _mockAtomServiceWrapper
                .SetupSequence(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ThrowsAsync(new Exception("Database connection failed"))
                .ReturnsAsync(expectedResponse)
                .ThrowsAsync(new Exception("Network timeout"));

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<SaveExtractedAtomsResponse>(result.Body);
            Assert.True(responseBody.Success);
            Assert.Equal(3, responseBody.TotalRequested);
            Assert.Equal(1, responseBody.TotalSaved);
            Assert.Equal(2, responseBody.TotalFailed);
            Assert.Single(responseBody.SavedAtoms);
            Assert.Equal(2, responseBody.FailedReasons.Count);
            
            // Verify that exceptions are caught and added to failed reasons
            Assert.Contains("Exception saving atom", responseBody.FailedReasons[0]);
            Assert.Contains("Database connection failed", responseBody.FailedReasons[0]);
            Assert.Contains("Exception saving atom", responseBody.FailedReasons[1]);
            Assert.Contains("Network timeout", responseBody.FailedReasons[1]);
        }
    }
}