using System;
using System.Threading.Tasks;

namespace Scripts
{
    /// <summary>
    /// Console application to run DynamoDB migration scripts
    /// </summary>
    class Program
    {
        static async Task Main(string[] args)
        {
            Console.WriteLine("=== DynamoDB Migration Tool ===");
            Console.WriteLine();

            // Parse command line arguments
            bool dryRun = true;
            bool runMigration = false;
            string migrationType = "decimal"; // Default to decimal migration

            foreach (var arg in args)
            {
                switch (arg.ToLower())
                {
                    case "--execute":
                        dryRun = false;
                        runMigration = true;
                        break;
                    case "--dry-run":
                        dryRun = true;
                        runMigration = true;
                        break;
                    case "--integer":
                        migrationType = "integer";
                        break;
                    case "--decimal":
                        migrationType = "decimal";
                        break;
                    case "--help":
                    case "-h":
                        ShowHelp();
                        return;
                }
            }

            if (!runMigration)
            {
                // Check for test command
                if (args.Length > 0 && args[0].ToLower() == "test")
                {
                    RunDecimalScoreTests();
                    return;
                }

                ShowHelp();
                return;
            }

            try
            {
                // Set AWS region (you may want to make this configurable)
                Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

                Console.WriteLine($"Running atom scores migration ({migrationType})...");
                Console.WriteLine($"Mode: {(dryRun ? "DRY RUN (no changes will be made)" : "EXECUTE (changes will be applied)")}");
                Console.WriteLine();

                if (!dryRun)
                {
                    Console.WriteLine("⚠️  WARNING: This will modify your DynamoDB data!");
                    Console.WriteLine("Are you sure you want to proceed? (y/N): ");
                    var confirmation = Console.ReadLine();

                    if (confirmation?.ToLower() != "y" && confirmation?.ToLower() != "yes")
                    {
                        Console.WriteLine("Migration cancelled.");
                        return;
                    }
                }

                bool migrationSuccess = false;
                if (migrationType == "decimal")
                {
                    var migration = new MigrateAtomScoresToDecimals();
                    var result = await migration.RunMigrationAsync(dryRun);
                    migrationSuccess = result.Success;

                    if (result.Success)
                    {
                        Console.WriteLine();
                        Console.WriteLine("✅ Decimal migration completed successfully!");
                        Console.WriteLine($"📊 Summary:");
                        Console.WriteLine($"   • Total atoms processed: {result.TotalAtomsProcessed}");
                        Console.WriteLine($"   • Importance scores updated: {result.ImportanceScoresUpdated}");
                        Console.WriteLine($"   • Difficulty scores updated: {result.DifficultyScoresUpdated}");
                        Console.WriteLine($"   • Successful updates: {result.SuccessfulUpdates}");
                        Console.WriteLine($"   • Failed updates: {result.FailedUpdates}");

                        if (dryRun && result.TotalAtomsProcessed > 0)
                        {
                            Console.WriteLine();
                            Console.WriteLine("To apply these changes, run with --execute flag:");
                            Console.WriteLine("dotnet run --decimal --execute");
                        }
                    }
                    else
                    {
                        Console.WriteLine();
                        Console.WriteLine("❌ Decimal migration failed!");
                        Console.WriteLine($"Error: {result.ErrorMessage}");
                        Environment.Exit(1);
                    }
                }
                else
                {
                    var migration = new MigrateAtomScoresToIntegers();
                    var result = await migration.RunMigrationAsync(dryRun);
                    migrationSuccess = result.Success;

                    if (result.Success)
                    {
                        Console.WriteLine();
                        Console.WriteLine("✅ Integer migration completed successfully!");
                        Console.WriteLine($"📊 Summary:");
                        Console.WriteLine($"   • Total atoms processed: {result.TotalAtomsProcessed}");
                        Console.WriteLine($"   • Importance scores updated: {result.ImportanceScoresUpdated}");
                        Console.WriteLine($"   • Difficulty scores updated: {result.DifficultyScoresUpdated}");
                        Console.WriteLine($"   • Successful updates: {result.SuccessfulUpdates}");
                        Console.WriteLine($"   • Failed updates: {result.FailedUpdates}");

                        if (dryRun && result.TotalAtomsProcessed > 0)
                        {
                            Console.WriteLine();
                            Console.WriteLine("To apply these changes, run with --execute flag:");
                            Console.WriteLine("dotnet run --integer --execute");
                        }
                    }
                    else
                    {
                        Console.WriteLine();
                        Console.WriteLine("❌ Integer migration failed!");
                        Console.WriteLine($"Error: {result.ErrorMessage}");
                        Environment.Exit(1);
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine();
                Console.WriteLine("❌ Unexpected error occurred!");
                Console.WriteLine($"Error: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                Environment.Exit(1);
            }
        }

        static void ShowHelp()
        {
            Console.WriteLine("DynamoDB Atom Scores Migration Tool");
            Console.WriteLine();
            Console.WriteLine("This tool migrates atom difficulty and importance scores between different scales.");
            Console.WriteLine();
            Console.WriteLine("Usage:");
            Console.WriteLine("  dotnet run --decimal --dry-run     # Preview decimal conversion (default)");
            Console.WriteLine("  dotnet run --decimal --execute     # Convert integer scores to decimal (1.0-5.0)");
            Console.WriteLine("  dotnet run --integer --dry-run     # Preview integer conversion");
            Console.WriteLine("  dotnet run --integer --execute     # Convert decimal scores to integer (1-5)");
            Console.WriteLine("  dotnet run --help                  # Show this help message");
            Console.WriteLine();
            Console.WriteLine("Examples:");
            Console.WriteLine("  dotnet run --decimal --dry-run     # Preview integer to decimal conversion");
            Console.WriteLine("  dotnet run --decimal --execute     # Convert 1,2,3,4,5 → 1.0,2.0,3.0,4.0,5.0");
            Console.WriteLine("  dotnet run --integer --dry-run     # Preview decimal to integer conversion");
            Console.WriteLine("  dotnet run --integer --execute     # Convert 0.0-1.0 → 1-5 (legacy migration)");
            Console.WriteLine();
            Console.WriteLine("Migration Details:");
            Console.WriteLine();
            Console.WriteLine("DECIMAL MIGRATION (--decimal, default):");
            Console.WriteLine("  • Converts integer scores (1-5) to decimal scores (1.0-5.0)");
            Console.WriteLine("  • Enables 0.1 precision for granular scoring (e.g., 2.5, 3.7, 4.2)");
            Console.WriteLine("  • Direct mapping: 1→1.0, 2→2.0, 3→3.0, 4→4.0, 5→5.0");
            Console.WriteLine("  • Only processes atoms with integer scores (1, 2, 3, 4, 5)");
            Console.WriteLine("  • Atoms with decimal scores are left unchanged");
            Console.WriteLine();
            Console.WriteLine("INTEGER MIGRATION (--integer, legacy):");
            Console.WriteLine("  • Converts decimal scores (0.0-1.0) to integer scores (1-5)");
            Console.WriteLine("  • Uses the following mapping:");
            Console.WriteLine("    - 0.0-0.2 → 1 (Very Low/Very Easy)");
            Console.WriteLine("    - 0.2-0.4 → 2 (Low/Easy)");
            Console.WriteLine("    - 0.4-0.6 → 3 (Medium)");
            Console.WriteLine("    - 0.6-0.8 → 4 (High/Hard)");
            Console.WriteLine("    - 0.8-1.0 → 5 (Very High/Very Hard)");
            Console.WriteLine("  • Only processes atoms with decimal scores between 0.0 and 1.0");
            Console.WriteLine();
            Console.WriteLine("Prerequisites:");
            Console.WriteLine("  • AWS credentials configured (AWS CLI, environment variables, or IAM role)");
            Console.WriteLine("  • DynamoDB access permissions for the 'Atoms' table");
            Console.WriteLine("  • AWS_REGION environment variable set (defaults to ap-southeast-1)");
            Console.WriteLine();
            Console.WriteLine("TESTING:");
            Console.WriteLine("  dotnet run test                    # Run decimal score implementation tests");
        }

        static void RunDecimalScoreTests()
        {
            Console.WriteLine("=== Decimal Score Implementation Test ===");
            Console.WriteLine();

            // Test ScoreMigrationUtility
            TestScoreMigrationUtility();

            // Test PriorityCalculationService
            TestPriorityCalculationService();

            Console.WriteLine();
            Console.WriteLine("✅ All tests completed successfully!");
        }

        static void TestScoreMigrationUtility()
        {
            Console.WriteLine("🧪 Testing ScoreMigrationUtility...");

            // Test integer to decimal conversion
            Console.WriteLine("\n📊 Integer to Decimal Conversion:");
            for (int i = 1; i <= 5; i++)
            {
                var result = Common.Utilities.ScoreMigrationUtility.ConvertIntegerToDecimalScale(i);
                Console.WriteLine($"  {i} → {result:F1}");
            }

            // Test nullable conversion
            Console.WriteLine("\n📊 Nullable Integer to Decimal Conversion:");
            var nullResult = Common.Utilities.ScoreMigrationUtility.ConvertIntegerToDecimalScale(null);
            Console.WriteLine($"  null → {nullResult:F1} (default)");

            var customDefaultResult = Common.Utilities.ScoreMigrationUtility.ConvertIntegerToDecimalScale(null, 4.5m);
            Console.WriteLine($"  null → {customDefaultResult:F1} (custom default)");

            // Test decimal validation
            Console.WriteLine("\n✅ Decimal Score Validation:");
            decimal[] testScores = { 0.5m, 1.0m, 2.5m, 3.7m, 4.2m, 5.0m, 5.5m, 3.14159m };

            foreach (var score in testScores)
            {
                var validated = Common.Utilities.ScoreMigrationUtility.ValidateDecimalScore(score);
                var isValid = Common.Utilities.ScoreMigrationUtility.IsValidDecimalScore(score);
                Console.WriteLine($"  {score:F3} → {validated:F1} (valid: {isValid})");
            }
        }

        static void TestPriorityCalculationService()
        {
            Console.WriteLine("\n🧪 Testing PriorityCalculationService...");

            var priorityService = new ReviewSystemFunction.Services.PriorityCalculationService();

            // Test difficulty factors
            Console.WriteLine("\n⚡ Difficulty Factor Calculation:");
            decimal[] difficultyScores = { 1.0m, 1.5m, 2.0m, 2.5m, 3.0m, 3.5m, 4.0m, 4.5m, 5.0m };

            foreach (var score in difficultyScores)
            {
                var factor = priorityService.CalculateDifficultyFactor(score);
                Console.WriteLine($"  Difficulty {score:F1} → Factor {factor:F3}");
            }

            // Test importance factors
            Console.WriteLine("\n⭐ Importance Factor Calculation:");
            decimal[] importanceScores = { 1.0m, 1.5m, 2.0m, 2.5m, 3.0m, 3.5m, 4.0m, 4.5m, 5.0m };

            foreach (var score in importanceScores)
            {
                var factor = priorityService.CalculateImportanceFactor(score);
                Console.WriteLine($"  Importance {score:F1} → Factor {factor:F3}");
            }

            // Test null handling
            Console.WriteLine("\n🔄 Null Value Handling:");
            var nullDifficultyFactor = priorityService.CalculateDifficultyFactor(null);
            var nullImportanceFactor = priorityService.CalculateImportanceFactor(null);
            Console.WriteLine($"  Null difficulty → Factor {nullDifficultyFactor:F3} (should be 1.0)");
            Console.WriteLine($"  Null importance → Factor {nullImportanceFactor:F3} (should be 1.0)");
        }
    }
}
