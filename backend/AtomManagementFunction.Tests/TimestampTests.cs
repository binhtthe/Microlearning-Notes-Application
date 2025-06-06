using System;
using System.Threading.Tasks;
using AtomManagementFunction.Services;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Moq;
using Xunit;

namespace AtomManagementFunction.Tests
{
    public class TimestampTests
    {
        [Fact]
        public async Task CreateAtom_ShouldSetCreatedAtAndLeaveUpdatedAtNull()
        {
            // Arrange
            var mockRepository = new Mock<IAtomRepository>();
            var atomService = new AtomService(mockRepository.Object);
            
            var testAtom = new Atom
            {
                AtomId = "test-atom-id",
                UserId = "test-user",
                NoteId = "test-note",
                Title = "Test Atom",
                Content = "Test content",
                Type = "concept",
                ImportanceScore = 0.5m,
                DifficultyScore = 0.5m,
                CurrentInterval = 1,
                EaseFactor = 2.5m,
                ReviewCount = 0,
                NextReviewDate = DateTime.UtcNow.AddDays(1).ToString("o"),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = null // Should be null for new atoms
            };

            mockRepository.Setup(r => r.CreateAsync(It.IsAny<Atom>()))
                         .ReturnsAsync((Atom atom) => atom);

            var request = new AtomRequests.CreateAtomRequest
            {
                UserId = "test-user",
                NoteId = "test-note",
                Title = "Test Atom",
                Content = "Test content",
                Type = "concept",
                ImportanceScore = 0.5m,
                DifficultyScore = 0.5m
            };

            // Act
            var result = await atomService.CreateAtomAsync(request);

            // Assert
            Assert.NotNull(result);
            Assert.NotNull(result.Atom);
            
            // Verify that the repository was called with an atom that has proper timestamps
            mockRepository.Verify(r => r.CreateAsync(It.Is<Atom>(a => 
                a.CreatedAt != default(DateTime) && 
                a.UpdatedAt == null &&
                !string.IsNullOrEmpty(a.NextReviewDate)
            )), Times.Once);
        }

        [Fact]
        public async Task UpdateAtom_WithChanges_ShouldSetUpdatedAt()
        {
            // Arrange
            var mockRepository = new Mock<IAtomRepository>();
            var atomService = new AtomService(mockRepository.Object);
            
            var existingAtom = new Atom
            {
                AtomId = "test-atom-id",
                UserId = "test-user",
                NoteId = "test-note",
                Title = "Original Title",
                Content = "Original content",
                Type = "concept",
                ImportanceScore = 0.5m,
                DifficultyScore = 0.5m,
                CurrentInterval = 1,
                EaseFactor = 2.5m,
                ReviewCount = 0,
                NextReviewDate = DateTime.UtcNow.AddDays(1).ToString("o"),
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                UpdatedAt = null
            };

            mockRepository.Setup(r => r.GetByIdAsync("test-atom-id"))
                         .ReturnsAsync(existingAtom);
            
            mockRepository.Setup(r => r.UpdateAsync(It.IsAny<Atom>()))
                         .ReturnsAsync((Atom atom) => atom);

            var updateRequest = new AtomRequests.UpdateAtomRequest
            {
                AtomId = "test-atom-id",
                Title = "Updated Title" // This is a change
            };

            // Act
            var result = await atomService.UpdateAtomAsync(updateRequest);

            // Assert
            Assert.NotNull(result);
            Assert.NotNull(result.Atom);
            
            // Verify that UpdatedAt was set because there was a change
            mockRepository.Verify(r => r.UpdateAsync(It.Is<Atom>(a => 
                a.UpdatedAt.HasValue &&
                a.UpdatedAt.Value > existingAtom.CreatedAt
            )), Times.Once);
        }

        [Fact]
        public async Task UpdateAtom_WithoutChanges_ShouldNotSetUpdatedAt()
        {
            // Arrange
            var mockRepository = new Mock<IAtomRepository>();
            var atomService = new AtomService(mockRepository.Object);
            
            var existingAtom = new Atom
            {
                AtomId = "test-atom-id",
                UserId = "test-user",
                NoteId = "test-note",
                Title = "Same Title",
                Content = "Same content",
                Type = "concept",
                ImportanceScore = 0.5m,
                DifficultyScore = 0.5m,
                CurrentInterval = 1,
                EaseFactor = 2.5m,
                ReviewCount = 0,
                NextReviewDate = DateTime.UtcNow.AddDays(1).ToString("o"),
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                UpdatedAt = null
            };

            mockRepository.Setup(r => r.GetByIdAsync("test-atom-id"))
                         .ReturnsAsync(existingAtom);
            
            mockRepository.Setup(r => r.UpdateAsync(It.IsAny<Atom>()))
                         .ReturnsAsync((Atom atom) => atom);

            var updateRequest = new AtomRequests.UpdateAtomRequest
            {
                AtomId = "test-atom-id",
                Title = "Same Title" // No actual change
            };

            // Act
            var result = await atomService.UpdateAtomAsync(updateRequest);

            // Assert
            Assert.NotNull(result);
            Assert.NotNull(result.Atom);
            
            // Verify that UpdatedAt was NOT set because there were no changes
            mockRepository.Verify(r => r.UpdateAsync(It.Is<Atom>(a => 
                a.UpdatedAt == null
            )), Times.Once);
        }

        [Fact]
        public void AtomModel_DefaultValues_ShouldBeCorrect()
        {
            // Arrange & Act
            var atom = new Atom();

            // Assert
            Assert.Equal(default(DateTime), atom.CreatedAt); // Should not have default value
            Assert.Null(atom.UpdatedAt); // Should be null by default
            Assert.Null(atom.NextReviewDate); // Should not have default value
        }

        [Fact]
        public async Task CreateAtom_UsingSuperMemoAlgorithm_ShouldCalculateCorrectInterval()
        {
            // Arrange
            var mockRepository = new Mock<IAtomRepository>();
            var atomService = new AtomService(mockRepository.Object);

            mockRepository.Setup(r => r.CreateAsync(It.IsAny<Atom>()))
                         .ReturnsAsync((Atom atom) => atom);

            var request = new AtomRequests.CreateAtomRequest
            {
                UserId = "test-user",
                NoteId = "test-note",
                Title = "Test Atom",
                Content = "Test content",
                Type = "concept",
                ImportanceScore = 0.5m,
                DifficultyScore = 0.5m // Medium difficulty
            };

            // Act
            var result = await atomService.CreateAtomAsync(request);

            // Assert
            Assert.NotNull(result);
            Assert.NotNull(result.Atom);

            // Verify that NextReviewDate was calculated (not null/empty)
            Assert.NotNull(result.Atom.NextReviewDate);
            Assert.NotEmpty(result.Atom.NextReviewDate);

            // Verify that the review date is in the future
            Assert.True(DateTime.TryParse(result.Atom.NextReviewDate, out var reviewDate));
            Assert.True(reviewDate > DateTime.UtcNow);

            // For a new atom with medium difficulty, the interval should be reasonable (1-3 days)
            var intervalHours = (reviewDate - DateTime.UtcNow).TotalHours;
            Assert.True(intervalHours >= 24 && intervalHours <= 72,
                $"Expected interval between 24-72 hours, got {intervalHours:F2} hours");

            // Verify timestamps are correct
            Assert.NotEqual(default(DateTime), result.Atom.CreatedAt);
            Assert.Null(result.Atom.UpdatedAt);
        }
    }
}
