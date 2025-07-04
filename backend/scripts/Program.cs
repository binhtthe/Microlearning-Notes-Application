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
                    case "--help":
                    case "-h":
                        ShowHelp();
                        return;
                }
            }

            if (!runMigration)
            {
                ShowHelp();
                return;
            }

            try
            {
                // Set AWS region (you may want to make this configurable)
                Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

                Console.WriteLine($"Running atom scores migration...");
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

                var migration = new MigrateAtomScoresToIntegers();
                var result = await migration.RunMigrationAsync(dryRun);

                if (result.Success)
                {
                    Console.WriteLine();
                    Console.WriteLine("✅ Migration completed successfully!");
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
                        Console.WriteLine("dotnet run --execute");
                    }
                }
                else
                {
                    Console.WriteLine();
                    Console.WriteLine("❌ Migration failed!");
                    Console.WriteLine($"Error: {result.ErrorMessage}");
                    Environment.Exit(1);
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
            Console.WriteLine("This tool migrates atom difficulty and importance scores from decimal (0.0-1.0) to integer (1-5) scale.");
            Console.WriteLine();
            Console.WriteLine("Usage:");
            Console.WriteLine("  dotnet run --dry-run     # Preview changes without applying them");
            Console.WriteLine("  dotnet run --execute     # Apply the migration changes");
            Console.WriteLine("  dotnet run --help        # Show this help message");
            Console.WriteLine();
            Console.WriteLine("Examples:");
            Console.WriteLine("  dotnet run --dry-run     # Safe preview of what will be changed");
            Console.WriteLine("  dotnet run --execute     # Actually perform the migration");
            Console.WriteLine();
            Console.WriteLine("Migration Details:");
            Console.WriteLine("  • Converts decimal scores (0.0-1.0) to integer scores (1-5)");
            Console.WriteLine("  • Uses the following mapping:");
            Console.WriteLine("    - 0.0-0.2 → 1 (Very Low/Very Easy)");
            Console.WriteLine("    - 0.2-0.4 → 2 (Low/Easy)");
            Console.WriteLine("    - 0.4-0.6 → 3 (Medium)");
            Console.WriteLine("    - 0.6-0.8 → 4 (High/Hard)");
            Console.WriteLine("    - 0.8-1.0 → 5 (Very High/Very Hard)");
            Console.WriteLine("  • Only processes atoms with decimal scores between 0.0 and 1.0");
            Console.WriteLine("  • Atoms with integer scores (1-5) are left unchanged");
            Console.WriteLine();
            Console.WriteLine("Prerequisites:");
            Console.WriteLine("  • AWS credentials configured (AWS CLI, environment variables, or IAM role)");
            Console.WriteLine("  • DynamoDB access permissions for the 'Atoms' table");
            Console.WriteLine("  • AWS_REGION environment variable set (defaults to ap-southeast-1)");
        }
    }
}
