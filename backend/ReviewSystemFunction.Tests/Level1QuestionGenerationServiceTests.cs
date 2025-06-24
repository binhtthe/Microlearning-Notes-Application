using Xunit;
using Xunit.Abstractions;
using ReviewSystemFunction.Services.Level1;
using Common.Models;
using Common.Responses;
using System.Collections.Generic;
using System.Linq;
using Amazon.Lambda.Core;
using Moq;

namespace ReviewSystemFunction.Tests
{
    public class Level1QuestionGenerationServiceTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Level1QuestionGenerationService _service;

        public Level1QuestionGenerationServiceTests(ITestOutputHelper output)
        {
            _output = output;
            _service = new Level1QuestionGenerationService();
        }

        [Fact]
        public void GenerateMultipleChoiceQuestion_ShouldNotContainMainConceptPattern()
        {
            // Arrange
            var atomId = "test_atom_1";
            var atomContent = "The print() function in Python displays output to the console. It's a fundamental function for debugging.";
            var preferences = new Level1QuestionPreferences { ShowHints = true };

            // Create mock context
            var mockContext = new Mock<ILambdaContext>();
            var mockLogger = new Mock<ILambdaLogger>();
            mockContext.Setup(c => c.Logger).Returns(mockLogger.Object);

            // Act
            var result = _service.GenerateLevel1QuestionAsync(atomId, atomContent, preferences, mockContext.Object).Result;

            // Assert
            Assert.NotNull(result);
            _output.WriteLine($"Generated Question: {result.Question}");
            
            // Check that the question doesn't contain problematic patterns
            var questionLower = result.Question.ToLower();
            Assert.DoesNotContain("main concept mentioned in this content", questionLower);
            Assert.DoesNotContain("what is the main concept", questionLower);
            
            // Should be more specific
            Assert.True(questionLower.Contains("which") || questionLower.Contains("what") || questionLower.Contains("term"));
            
            _output.WriteLine("✅ Multiple choice question avoids 'main concept' patterns");
        }

        [Fact]
        public void GenerateFlashcardQuestion_ShouldNotContainMainConceptPattern()
        {
            // Arrange
            var atomId = "test_atom_2";
            var atomContent = "Variables in programming are containers that store data values. They can hold numbers, text, or other information.";
            var preferences = new Level1QuestionPreferences { ShowHints = true };

            // Force flashcard generation by testing the specific method
            var keywords = _service.ExtractKeywordsFromAtom(atomContent);
            var result = TestGenerateFlashcardQuestion(atomId, atomContent, keywords, preferences);

            // Assert
            Assert.NotNull(result);
            _output.WriteLine($"Generated Flashcard Front: {result.Front}");
            _output.WriteLine($"Generated Flashcard Back: {result.Back}");
            
            // Check that the flashcard doesn't contain problematic patterns
            var frontLower = result.Front.ToLower();
            Assert.DoesNotContain("main concept in this content", frontLower);
            Assert.DoesNotContain("what is the main concept", frontLower);
            
            // Should be more specific
            Assert.True(frontLower.Contains("what is") || frontLower.Contains("define"));
            
            _output.WriteLine("✅ Flashcard question avoids 'main concept' patterns");
        }

        [Theory]
        [InlineData("The print() function displays output", "print")]
        [InlineData("Nuclear fusion combines atomic nuclei", "Nuclear")]
        [InlineData("Variables store data in programming", "Variables")]
        public void ExtractKeywords_ShouldIdentifyRelevantTerms(string content, string expectedKeyword)
        {
            // Act
            var keywords = _service.ExtractKeywordsFromAtom(content);

            // Assert
            Assert.NotEmpty(keywords);
            Assert.Contains(keywords, k => k.Contains(expectedKeyword, System.StringComparison.OrdinalIgnoreCase));
            
            _output.WriteLine($"Content: {content}");
            _output.WriteLine($"Extracted keywords: {string.Join(", ", keywords)}");
            _output.WriteLine($"✅ Successfully identified '{expectedKeyword}' in keywords");
        }

        [Fact]
        public void GenerateSpecificQuestion_ShouldCreateBetterQuestions()
        {
            // Test the new GenerateSpecificQuestion method indirectly through multiple choice generation
            var atomId = "test_atom_3";
            var atomContent = "The len() function returns the number of items in an object like a string or list.";
            var preferences = new Level1QuestionPreferences { ShowHints = true };

            // Act
            var keywords = _service.ExtractKeywordsFromAtom(atomContent);
            var result = TestGenerateMultipleChoiceQuestion(atomId, atomContent, keywords, preferences);

            // Assert
            Assert.NotNull(result);
            _output.WriteLine($"Generated Question: {result.Question}");
            
            // Should not contain generic patterns
            var questionLower = result.Question.ToLower();
            Assert.DoesNotContain("main concept mentioned in this content", questionLower);
            
            // Should be more specific and testable
            Assert.True(
                questionLower.Contains("which term") || 
                questionLower.Contains("what") || 
                questionLower.Contains("specific") ||
                questionLower.Contains("mentioned") ||
                questionLower.Contains("discussed")
            );
            
            _output.WriteLine("✅ Generated more specific question pattern");
        }

        [Fact]
        public void GenerateSpecificFlashcard_ShouldCreateBetterFlashcards()
        {
            // Test flashcard generation with function content
            var atomId = "test_atom_4";
            var atomContent = "The input() function reads a line from input, converts it to a string, and returns it.";
            var preferences = new Level1QuestionPreferences { ShowHints = true };

            // Act
            var keywords = _service.ExtractKeywordsFromAtom(atomContent);
            var result = TestGenerateFlashcardQuestion(atomId, atomContent, keywords, preferences);

            // Assert
            Assert.NotNull(result);
            _output.WriteLine($"Generated Flashcard Front: {result.Front}");
            _output.WriteLine($"Generated Flashcard Back: {result.Back}");
            
            // Should not contain generic patterns
            var frontLower = result.Front.ToLower();
            Assert.DoesNotContain("main concept in this content", frontLower);
            
            // Should be more specific
            Assert.True(
                frontLower.Contains("what is") || 
                frontLower.Contains("define") ||
                frontLower.Contains("input")
            );
            
            _output.WriteLine("✅ Generated more specific flashcard");
        }

        // Helper methods to test private methods
        private LevelQuestionData TestGenerateMultipleChoiceQuestion(string atomId, string atomContent, List<string> keywords, Level1QuestionPreferences preferences)
        {
            // Use reflection or create a test-specific method to access the private method
            var method = typeof(Level1QuestionGenerationService).GetMethod("GenerateMultipleChoiceQuestion", 
                System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
            
            return (LevelQuestionData)method.Invoke(_service, new object[] { atomId, atomContent, keywords, preferences });
        }

        private LevelQuestionData TestGenerateFlashcardQuestion(string atomId, string atomContent, List<string> keywords, Level1QuestionPreferences preferences)
        {
            // Use reflection to access the private method
            var method = typeof(Level1QuestionGenerationService).GetMethod("GenerateFlashcardQuestion", 
                System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
            
            return (LevelQuestionData)method.Invoke(_service, new object[] { atomId, atomContent, keywords, preferences });
        }
    }
}
