using Xunit;
using Xunit.Abstractions;
using Moq;
using Amazon.Lambda.Core;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using ReviewSystemFunction.Services;
using ReviewSystemFunction.Services.Level1;
using Common.Models;
using Common.Enums;
using Common.Repositories;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Tests to verify that atoms reviewed today are excluded from new review sessions
    /// while still being displayed with their status on the review page
    /// </summary>
    public class DailyReviewExclusionTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<IAmazonDynamoDB> _mockDynamoDb;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly Mock<IReviewSessionRepository> _mockReviewSessionRepository;
        private readonly Mock<IPriorityCalculationService> _mockPriorityService;
        private readonly Mock<IReviewQuotaService> _mockQuotaService;
        private readonly string _testUserId = "test-user-123";

        public DailyReviewExclusionTests(ITestOutputHelper output)
        {
            _output = output;
            _mockContext = new Mock<ILambdaContext>();
            _mockDynamoDb = new Mock<IAmazonDynamoDB>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _mockReviewSessionRepository = new Mock<IReviewSessionRepository>();
            _mockPriorityService = new Mock<IPriorityCalculationService>();
            _mockQuotaService = new Mock<IReviewQuotaService>();

            // Setup mock context
            var mockLogger = new Mock<ILambdaLogger>();
            _mockContext.Setup(x => x.Logger).Returns(mockLogger.Object);

            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "Atoms");
        }

        [Fact]
        public async Task GetDueReviewsDataAsync_ShouldExcludeAtomsReviewedToday()
        {
            // Arrange
            var today = DateTime.UtcNow.ToString("yyyy-MM-dd");
            var yesterday = DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd");

            var allAtoms = new List<ReviewAtom>
            {
                CreateTestAtom("atom1", "Atom 1", lastReviewedToday: null), // Not reviewed today
                CreateTestAtom("atom2", "Atom 2", lastReviewedToday: today), // Reviewed today - should be excluded
                CreateTestAtom("atom3", "Atom 3", lastReviewedToday: yesterday), // Reviewed yesterday - should be included
                CreateTestAtom("atom4", "Atom 4", lastReviewedToday: null), // Not reviewed today
                CreateTestAtom("atom5", "Atom 5", lastReviewedToday: today) // Reviewed today - should be excluded
            };

            // Setup mocks
            SetupMockDynamoDbQuery(allAtoms);
            SetupMockServices();

            var reviewService = new ThreeLevelReviewService(_mockDynamoDb.Object, _mockPriorityService.Object, _mockQuotaService.Object);

            // Act
            var result = await reviewService.GetDueReviewsDataAsync(_testUserId, 10, _mockContext.Object);

            // Assert
            _output.WriteLine($"Total atoms returned: {result.SortedAtoms.Count}");
            foreach (var atom in result.SortedAtoms)
            {
                _output.WriteLine($"Atom: {atom.AtomId}, LastReviewedToday: {atom.LastReviewedToday}");
            }

            // Should only include atoms that haven't been reviewed today
            Assert.Equal(3, result.SortedAtoms.Count); // atom1, atom3, atom4
            Assert.Contains(result.SortedAtoms, a => a.AtomId == "atom1");
            Assert.Contains(result.SortedAtoms, a => a.AtomId == "atom3");
            Assert.Contains(result.SortedAtoms, a => a.AtomId == "atom4");
            Assert.DoesNotContain(result.SortedAtoms, a => a.AtomId == "atom2");
            Assert.DoesNotContain(result.SortedAtoms, a => a.AtomId == "atom5");
        }

        [Fact]
        public async Task GetDueReviewsForDisplayAsync_ShouldIncludeAllAtoms()
        {
            // Arrange
            var today = DateTime.UtcNow.ToString("yyyy-MM-dd");
            var yesterday = DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd");

            var allAtoms = new List<ReviewAtom>
            {
                CreateTestAtom("atom1", "Atom 1", lastReviewedToday: null), // Not reviewed today
                CreateTestAtom("atom2", "Atom 2", lastReviewedToday: today), // Reviewed today
                CreateTestAtom("atom3", "Atom 3", lastReviewedToday: yesterday), // Reviewed yesterday
                CreateTestAtom("atom4", "Atom 4", lastReviewedToday: null), // Not reviewed today
                CreateTestAtom("atom5", "Atom 5", lastReviewedToday: today) // Reviewed today
            };

            // Setup mocks
            SetupMockDynamoDbQuery(allAtoms);
            SetupMockServices();

            var reviewService = new ThreeLevelReviewService(_mockDynamoDb.Object, _mockPriorityService.Object, _mockQuotaService.Object);

            // Act
            var result = await reviewService.GetDueReviewsForDisplayAsync(_testUserId, 10, _mockContext.Object);

            // Assert
            _output.WriteLine($"Total atoms returned for display: {result.SortedAtoms.Count}");
            foreach (var atom in result.SortedAtoms)
            {
                _output.WriteLine($"Atom: {atom.AtomId}, LastReviewedToday: {atom.LastReviewedToday}");
            }

            // Should include all atoms for display purposes
            Assert.Equal(5, result.SortedAtoms.Count); // All atoms
            Assert.Contains(result.SortedAtoms, a => a.AtomId == "atom1");
            Assert.Contains(result.SortedAtoms, a => a.AtomId == "atom2");
            Assert.Contains(result.SortedAtoms, a => a.AtomId == "atom3");
            Assert.Contains(result.SortedAtoms, a => a.AtomId == "atom4");
            Assert.Contains(result.SortedAtoms, a => a.AtomId == "atom5");
        }

        private ReviewAtom CreateTestAtom(string atomId, string title, string lastReviewedToday = null)
        {
            return new ReviewAtom
            {
                AtomId = atomId,
                UserId = _testUserId,
                Title = title,
                Content = $"Content for {title}",
                Type = "concept",
                CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                LastReviewDate = DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                LastReviewedToday = lastReviewedToday,
                NoteId = "test-note-123",
                Level = 1,
                ReviewLevel = 1,
                Priority = 0.5,
                Level1Status = AtomLevelStatus.Active,
                Level2Status = AtomLevelStatus.Locked,
                Level3Status = AtomLevelStatus.Locked,
                MasteryStatus = AtomMasteryStatus.NotStarted,
                LevelContent = new AtomLevelContent(),
                ReviewSchedule = new ReviewSchedule(),
                ReviewData = new ReviewData()
            };
        }

        private void SetupMockDynamoDbQuery(List<ReviewAtom> atoms)
        {
            var items = atoms.Select(atom => new Dictionary<string, AttributeValue>
            {
                ["AtomId"] = new AttributeValue { S = atom.AtomId },
                ["UserId"] = new AttributeValue { S = atom.UserId },
                ["Title"] = new AttributeValue { S = atom.Title },
                ["Content"] = new AttributeValue { S = atom.Content },
                ["Type"] = new AttributeValue { S = atom.Type },
                ["CreatedAt"] = new AttributeValue { S = atom.CreatedAt },
                ["UpdatedAt"] = new AttributeValue { S = atom.UpdatedAt },
                ["LastReviewDate"] = new AttributeValue { S = atom.LastReviewDate },
                ["LastReviewedToday"] = atom.LastReviewedToday != null ? new AttributeValue { S = atom.LastReviewedToday } : null,
                ["NoteId"] = new AttributeValue { S = atom.NoteId },
                ["Level"] = new AttributeValue { N = atom.Level.ToString() },
                ["Priority"] = new AttributeValue { N = atom.Priority.ToString() },
                ["Level1Status"] = new AttributeValue { S = atom.Level1Status.ToString() },
                ["Level2Status"] = new AttributeValue { S = atom.Level2Status.ToString() },
                ["Level3Status"] = new AttributeValue { S = atom.Level3Status.ToString() },
                ["MasteryStatus"] = new AttributeValue { S = atom.MasteryStatus.ToString() }
            }.Where(kvp => kvp.Value != null).ToDictionary(kvp => kvp.Key, kvp => kvp.Value)).ToList();

            _mockDynamoDb.Setup(x => x.QueryAsync(It.IsAny<QueryRequest>(), default))
                .ReturnsAsync(new QueryResponse
                {
                    Items = items,
                    LastEvaluatedKey = null
                });
        }

        private void SetupMockServices()
        {
            // Setup priority calculation service
            _mockPriorityService.Setup(x => x.CalculateAtomPriority(It.IsAny<ReviewAtom>(), It.IsAny<DateTime>(), It.IsAny<int>()))
                .Returns(1.0);

            // Setup quota service
            _mockQuotaService.Setup(x => x.CalculateQuotas(It.IsAny<List<ReviewAtom>>(), It.IsAny<int>()))
                .Returns(new ReviewQuotaDistribution
                {
                    Level1Quota = 10,
                    Level2Quota = 10,
                    Level3Quota = 10
                });
        }
    }
}
