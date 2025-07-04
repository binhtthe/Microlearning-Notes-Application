using System;

namespace Common.Utilities
{
    /// <summary>
    /// Utility class for migrating difficulty and importance scores from decimal (0.0-1.0) to 5-point integer scale (1-5)
    /// This provides backward compatibility for existing data when upgrading to the new scoring system
    /// </summary>
    public static class ScoreMigrationUtility
    {
        /// <summary>
        /// Convert decimal difficulty score (0.0-1.0) to 5-point integer scale (1-5)
        /// Mapping: 0.0-0.2→1, 0.2-0.4→2, 0.4-0.6→3, 0.6-0.8→4, 0.8-1.0→5
        /// </summary>
        /// <param name="decimalScore">Original decimal score (0.0 to 1.0)</param>
        /// <returns>Converted integer score (1 to 5)</returns>
        public static int ConvertDecimalToFivePointScale(decimal decimalScore)
        {
            // Clamp the input to valid range
            var clampedScore = Math.Max(0.0m, Math.Min(1.0m, decimalScore));

            return clampedScore switch
            {
                >= 0.0m and < 0.2m => 1,  // Very Easy / Low Importance
                >= 0.2m and < 0.4m => 2,  // Easy / Below Average Importance
                >= 0.4m and < 0.6m => 3,  // Medium / Medium Importance
                >= 0.6m and < 0.8m => 4,  // Hard / Above Average Importance
                >= 0.8m and <= 1.0m => 5, // Very Hard / High Importance
                _ => 3 // Default to medium if somehow outside range
            };
        }

        /// <summary>
        /// Convert 5-point integer scale (1-5) back to decimal (0.0-1.0) for backward compatibility
        /// This uses the midpoint of each range for conversion
        /// </summary>
        /// <param name="fivePointScore">5-point integer score (1 to 5)</param>
        /// <returns>Equivalent decimal score (0.0 to 1.0)</returns>
        public static decimal ConvertFivePointScaleToDecimal(int fivePointScore)
        {
            return fivePointScore switch
            {
                1 => 0.1m,  // Midpoint of 0.0-0.2 range
                2 => 0.3m,  // Midpoint of 0.2-0.4 range
                3 => 0.5m,  // Midpoint of 0.4-0.6 range
                4 => 0.7m,  // Midpoint of 0.6-0.8 range
                5 => 0.9m,  // Midpoint of 0.8-1.0 range
                _ => 0.5m   // Default to medium if invalid input
            };
        }

        /// <summary>
        /// Migrate a ReviewAtom's difficulty and importance scores from decimal to 5-point scale
        /// This method handles null values and provides safe conversion
        /// </summary>
        /// <param name="atom">The ReviewAtom to migrate</param>
        /// <returns>True if migration was performed, false if no migration needed</returns>
        public static bool MigrateAtomScores(Common.Models.ReviewAtom atom)
        {
            bool migrationPerformed = false;

            // Note: This method is designed for future use when we need to migrate existing data
            // Currently, the ReviewAtom model already uses int? for scores, so this would be used
            // in a data migration script that reads old decimal values and converts them

            // Example usage in a migration script:
            // if (oldDecimalDifficulty.HasValue)
            // {
            //     atom.DifficultyScore = ConvertDecimalToFivePointScale(oldDecimalDifficulty.Value);
            //     migrationPerformed = true;
            // }
            // 
            // if (oldDecimalImportance.HasValue)
            // {
            //     atom.ImportanceScore = ConvertDecimalToFivePointScale(oldDecimalImportance.Value);
            //     migrationPerformed = true;
            // }

            return migrationPerformed;
        }

        /// <summary>
        /// Validate that a score is within the valid 5-point scale range
        /// </summary>
        /// <param name="score">Score to validate</param>
        /// <returns>True if score is between 1 and 5 (inclusive), false otherwise</returns>
        public static bool IsValidFivePointScore(int? score)
        {
            return score.HasValue && score.Value >= 1 && score.Value <= 5;
        }

        /// <summary>
        /// Normalize an invalid score to the valid 5-point scale range
        /// Values below 1 become 1, values above 5 become 5, null becomes 3 (medium)
        /// </summary>
        /// <param name="score">Score to normalize</param>
        /// <returns>Normalized score within 1-5 range</returns>
        public static int NormalizeFivePointScore(int? score)
        {
            if (!score.HasValue) return 3; // Default to medium
            
            return Math.Max(1, Math.Min(5, score.Value));
        }
    }
}
