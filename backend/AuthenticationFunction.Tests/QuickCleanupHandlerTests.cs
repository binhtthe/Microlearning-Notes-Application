using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using AuthenticationFunction.Handlers;
using Common.Helpers;
using Common.Models;
using Moq;
using System.Text.Json;
using Xunit;

namespace AuthenticationFunction.Tests
{
    public class QuickCleanupHandlerTests
    {
        private readonly Mock<DynamoDBContext> _mockDbContext;
        private readonly QuickCleanupHandler _handler;
        private readonly Dictionary<string, string> _corsHeaders;

        public QuickCleanupHandlerTests()
        {
            _mockDbContext = new Mock<DynamoDBContext>();
            _handler = new QuickCleanupHandler(_mockDbContext.Object);
            _corsHeaders = new Dictionary<string, string>
            {
                { "Access-Control-Allow-Origin", "*" }
            };
        }

        [Fact]
        public async Task HandleAsync_NoUnverifiedUsers_ReturnsNoAccountsFound()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest();

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User>());

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.True(bodyJson.GetProperty("success").GetBoolean());
            Assert.Equal("No expired accounts found", bodyJson.GetProperty("message").GetString());
            Assert.Equal(0, bodyJson.GetProperty("totalUnverified").GetInt32());
            Assert.Equal(0, bodyJson.GetProperty("deleted").GetInt32());
        }

        [Fact]
        public async Task HandleAsync_ExpiredUsers_DeletesSuccessfully()
        {
            // Arrange
            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var expiredUser1 = new User
            {
                UserId = "expired-user-1",
                Email = "expired1@example.com",
                IsVerified = false,
                VerificationExpiry = now - 3600 // Expired 1 hour ago
            };

            var expiredUser2 = new User
            {
                UserId = "expired-user-2",
                Email = "expired2@example.com",
                IsVerified = false,
                VerificationExpiry = now - 1800 // Expired 30 minutes ago
            };

            var request = new APIGatewayHttpApiV2ProxyRequest();

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { expiredUser1, expiredUser2 });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            _mockDbContext.Setup(x => x.DeleteAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.True(bodyJson.GetProperty("success").GetBoolean());
            Assert.Contains("Deleted 2 expired accounts", bodyJson.GetProperty("message").GetString());

            var summary = bodyJson.GetProperty("summary");
            Assert.Equal(2, summary.GetProperty("totalUnverified").GetInt32());
            Assert.Equal(2, summary.GetProperty("totalExpired").GetInt32());
            Assert.Equal(2, summary.GetProperty("deleted").GetInt32());
            Assert.Equal(0, summary.GetProperty("failed").GetInt32());

            // Verify delete was called for each expired user
            _mockDbContext.Verify(x => x.DeleteAsync(It.IsAny<User>(), default), Times.Exactly(2));
        }

        [Fact]
        public async Task HandleAsync_MixedUsers_OnlyDeletesExpired()
        {
            // Arrange
            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();

            var expiredUser = new User
            {
                UserId = "expired-user",
                Email = "expired@example.com",
                IsVerified = false,
                VerificationExpiry = now - 3600 // Expired
            };

            var activeUser = new User
            {
                UserId = "active-user",
                Email = "active@example.com",
                IsVerified = false,
                VerificationExpiry = now + 1800 // Still active
            };

            var noExpiryUser = new User
            {
                UserId = "no-expiry-user",
                Email = "noexpiry@example.com",
                IsVerified = false,
                VerificationExpiry = null // No expiry set
            };

            var request = new APIGatewayHttpApiV2ProxyRequest();

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { expiredUser, activeUser, noExpiryUser });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            _mockDbContext.Setup(x => x.DeleteAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            var summary = bodyJson.GetProperty("summary");
            Assert.Equal(3, summary.GetProperty("totalUnverified").GetInt32());
            Assert.Equal(1, summary.GetProperty("totalExpired").GetInt32());
            Assert.Equal(1, summary.GetProperty("deleted").GetInt32());

            // Verify delete was called only once (for expired user)
            _mockDbContext.Verify(x => x.DeleteAsync(It.IsAny<User>(), default), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_DeleteFails_ContinuesWithOthers()
        {
            // Arrange
            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var expiredUser1 = new User
            {
                UserId = "expired-user-1",
                Email = "expired1@example.com",
                IsVerified = false,
                VerificationExpiry = now - 3600
            };

            var expiredUser2 = new User
            {
                UserId = "expired-user-2",
                Email = "expired2@example.com",
                IsVerified = false,
                VerificationExpiry = now - 1800
            };

            var request = new APIGatewayHttpApiV2ProxyRequest();

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { expiredUser1, expiredUser2 });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            // Setup first delete to fail, second to succeed
            _mockDbContext.SetupSequence(x => x.DeleteAsync(It.IsAny<User>(), default))
                         .ThrowsAsync(new Exception("Delete failed"))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(200, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            var summary = bodyJson.GetProperty("summary");
            Assert.Equal(2, summary.GetProperty("totalExpired").GetInt32());
            Assert.Equal(1, summary.GetProperty("deleted").GetInt32());
            Assert.Equal(1, summary.GetProperty("failed").GetInt32());

            // Verify both deletes were attempted
            _mockDbContext.Verify(x => x.DeleteAsync(It.IsAny<User>(), default), Times.Exactly(2));
        }

        [Fact]
        public async Task HandleAsync_DatabaseException_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest();

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Throws(new Exception("Database connection failed"));

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            Assert.Equal(500, (int)response.statusCode);

            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);
            Assert.False(bodyJson.GetProperty("success").GetBoolean());
            Assert.Equal("Cleanup failed", bodyJson.GetProperty("message").GetString());
            Assert.Equal("Database connection failed", bodyJson.GetProperty("error").GetString());
        }

        [Fact]
        public async Task HandleAsync_VerifiedUsers_NotIncludedInScan()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest();

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User>()); // No unverified users

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            // Verify that scan was called with IsVerified = false condition
            _mockDbContext.Verify(x => x.ScanAsync<User>(
                It.Is<ScanCondition[]>(conditions =>
                    conditions.Any(c => c.PropertyName == "IsVerified" && c.Values.Contains(false)))),
                Times.Once);

            var response = result as dynamic;
            Assert.Equal(200, (int)response.statusCode);
        }

        [Fact]
        public async Task HandleAsync_ReturnsDetailedAccountInfo()
        {
            // Arrange
            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var expiredUser = new User
            {
                UserId = "expired-user",
                Email = "expired@example.com",
                IsVerified = false,
                VerificationExpiry = now - 3600
            };

            var request = new APIGatewayHttpApiV2ProxyRequest();

            var mockAsyncSearch = new Mock<AsyncSearch<User>>();
            mockAsyncSearch.Setup(x => x.GetRemainingAsync(default))
                          .ReturnsAsync(new List<User> { expiredUser });

            _mockDbContext.Setup(x => x.ScanAsync<User>(It.IsAny<ScanCondition[]>()))
                         .Returns(mockAsyncSearch.Object);

            _mockDbContext.Setup(x => x.DeleteAsync(It.IsAny<User>(), default))
                         .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request, _corsHeaders);

            // Assert
            var response = result as dynamic;
            var bodyJson = JsonSerializer.Deserialize<JsonElement>((string)response.body);

            Assert.True(bodyJson.TryGetProperty("deletedAccounts", out var deletedAccounts));
            Assert.Equal(1, deletedAccounts.GetArrayLength());

            var deletedAccount = deletedAccounts[0];
            Assert.Equal("expired@example.com", deletedAccount.GetProperty("email").GetString());
            Assert.Equal("expired-user", deletedAccount.GetProperty("userId").GetString());
            Assert.True(deletedAccount.TryGetProperty("expiryDateTime", out _));
        }
    }
}