using Xunit;
using Xunit.Abstractions;
using Common.Utilities;

namespace ReviewSystemFunction.Tests
{
    public class ScoreMigrationUtilityTests
    {
        private readonly ITestOutputHelper _output;

        public ScoreMigrationUtilityTests(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public void ConvertDecimalToFivePointScale_ShouldMapCorrectly()
        {
            _output.WriteLine("🧪 Testing Decimal to 5-Point Scale Conversion");

            // Test boundary values and midpoints
            var testCases = new[]
            {
                (0.0m, 1), // Very Easy/Low
                (0.1m, 1), // Very Easy/Low
                (0.19m, 1), // Very Easy/Low
                (0.2m, 2), // Easy/Below Average
                (0.3m, 2), // Easy/Below Average
                (0.39m, 2), // Easy/Below Average
                (0.4m, 3), // Medium
                (0.5m, 3), // Medium (default value)
                (0.59m, 3), // Medium
                (0.6m, 4), // Hard/Above Average
                (0.7m, 4), // Hard/Above Average
                (0.79m, 4), // Hard/Above Average
                (0.8m, 5), // Very Hard/High
                (0.9m, 5), // Very Hard/High
                (1.0m, 5), // Very Hard/High
            };

            foreach (var (decimalValue, expectedInteger) in testCases)
            {
                var result = ScoreMigrationUtility.ConvertDecimalToFivePointScale(decimalValue);
                _output.WriteLine($"Decimal {decimalValue:F2} → Integer {result} (Expected: {expectedInteger})");
                Assert.Equal(expectedInteger, result);
            }

            _output.WriteLine("✅ All decimal to 5-point conversions are correct!");
        }

        [Fact]
        public void ConvertDecimalToFivePointScale_ShouldHandleOutOfRangeValues()
        {
            _output.WriteLine("🧪 Testing Out-of-Range Decimal Values");

            // Test values outside 0.0-1.0 range
            var outOfRangeTests = new[]
            {
                (-0.5m, 1), // Below minimum should clamp to 1
                (-0.1m, 1), // Below minimum should clamp to 1
                (1.1m, 5),  // Above maximum should clamp to 5
                (2.0m, 5),  // Above maximum should clamp to 5
            };

            foreach (var (decimalValue, expectedInteger) in outOfRangeTests)
            {
                var result = ScoreMigrationUtility.ConvertDecimalToFivePointScale(decimalValue);
                _output.WriteLine($"Out-of-range {decimalValue:F2} → Integer {result} (Expected: {expectedInteger})");
                Assert.Equal(expectedInteger, result);
            }

            _output.WriteLine("✅ Out-of-range value handling is correct!");
        }

        [Fact]
        public void ConvertFivePointScaleToDecimal_ShouldMapCorrectly()
        {
            _output.WriteLine("🧪 Testing 5-Point Scale to Decimal Conversion");

            var testCases = new[]
            {
                (1, 0.1m), // Very Easy/Low → midpoint of 0.0-0.2
                (2, 0.3m), // Easy/Below Average → midpoint of 0.2-0.4
                (3, 0.5m), // Medium → midpoint of 0.4-0.6
                (4, 0.7m), // Hard/Above Average → midpoint of 0.6-0.8
                (5, 0.9m), // Very Hard/High → midpoint of 0.8-1.0
            };

            foreach (var (integerValue, expectedDecimal) in testCases)
            {
                var result = ScoreMigrationUtility.ConvertFivePointScaleToDecimal(integerValue);
                _output.WriteLine($"Integer {integerValue} → Decimal {result:F1} (Expected: {expectedDecimal:F1})");
                Assert.Equal(expectedDecimal, result);
            }

            _output.WriteLine("✅ All 5-point to decimal conversions are correct!");
        }

        [Fact]
        public void ConvertFivePointScaleToDecimal_ShouldHandleInvalidValues()
        {
            _output.WriteLine("🧪 Testing Invalid 5-Point Scale Values");

            var invalidTests = new[]
            {
                (0, 0.5m),  // Below minimum should default to medium
                (-1, 0.5m), // Below minimum should default to medium
                (6, 0.5m),  // Above maximum should default to medium
                (10, 0.5m), // Above maximum should default to medium
            };

            foreach (var (integerValue, expectedDecimal) in invalidTests)
            {
                var result = ScoreMigrationUtility.ConvertFivePointScaleToDecimal(integerValue);
                _output.WriteLine($"Invalid {integerValue} → Decimal {result:F1} (Expected: {expectedDecimal:F1})");
                Assert.Equal(expectedDecimal, result);
            }

            _output.WriteLine("✅ Invalid value handling is correct!");
        }

        [Fact]
        public void IsValidFivePointScore_ShouldValidateCorrectly()
        {
            _output.WriteLine("🧪 Testing 5-Point Score Validation");

            // Valid scores
            for (int i = 1; i <= 5; i++)
            {
                Assert.True(ScoreMigrationUtility.IsValidFivePointScore(i));
                _output.WriteLine($"Score {i}: Valid ✅");
            }

            // Invalid scores
            var invalidScores = new int?[] { null, 0, -1, 6, 10 };
            foreach (var score in invalidScores)
            {
                Assert.False(ScoreMigrationUtility.IsValidFivePointScore(score));
                _output.WriteLine($"Score {score?.ToString() ?? "null"}: Invalid ❌");
            }

            _output.WriteLine("✅ Score validation is correct!");
        }

        [Fact]
        public void NormalizeFivePointScore_ShouldNormalizeCorrectly()
        {
            _output.WriteLine("🧪 Testing 5-Point Score Normalization");

            var testCases = new[]
            {
                ((int?)null, 3), // Null should become medium (3)
                (0, 1),          // Below minimum should become 1
                (-5, 1),         // Below minimum should become 1
                (1, 1),          // Valid score should remain unchanged
                (3, 3),          // Valid score should remain unchanged
                (5, 5),          // Valid score should remain unchanged
                (6, 5),          // Above maximum should become 5
                (10, 5),         // Above maximum should become 5
            };

            foreach (var (inputScore, expectedScore) in testCases)
            {
                var result = ScoreMigrationUtility.NormalizeFivePointScore(inputScore);
                _output.WriteLine($"Input {inputScore?.ToString() ?? "null"} → Normalized {result} (Expected: {expectedScore})");
                Assert.Equal(expectedScore, result);
            }

            _output.WriteLine("✅ Score normalization is correct!");
        }

        [Fact]
        public void RoundTripConversion_ShouldMaintainConsistency()
        {
            _output.WriteLine("🧪 Testing Round-Trip Conversion Consistency");

            // Test that converting from 5-point to decimal and back maintains the original value
            for (int originalScore = 1; originalScore <= 5; originalScore++)
            {
                var decimal_value = ScoreMigrationUtility.ConvertFivePointScaleToDecimal(originalScore);
                var backToInteger = ScoreMigrationUtility.ConvertDecimalToFivePointScale(decimal_value);
                
                _output.WriteLine($"Round-trip: {originalScore} → {decimal_value:F1} → {backToInteger}");
                Assert.Equal(originalScore, backToInteger);
            }

            _output.WriteLine("✅ Round-trip conversion consistency verified!");
        }
    }
}
