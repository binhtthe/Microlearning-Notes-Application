# DynamoDB Migration Scripts

This directory contains migration scripts for updating the DynamoDB database schema and data.

## Atom Scores Migration

### Overview

The `MigrateAtomScoresToIntegers` script converts atom difficulty and importance scores from the old decimal scale (0.0-1.0) to the new 5-point integer scale (1-5).

### Migration Mapping

| Decimal Range | Integer Value | Description |
|---------------|---------------|-------------|
| 0.0 - 0.2     | 1            | Very Low/Very Easy |
| 0.2 - 0.4     | 2            | Low/Easy |
| 0.4 - 0.6     | 3            | Medium |
| 0.6 - 0.8     | 4            | High/Hard |
| 0.8 - 1.0     | 5            | Very High/Very Hard |

### Prerequisites

1. **AWS Credentials**: Ensure AWS credentials are configured via:
   - AWS CLI (`aws configure`)
   - Environment variables (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`)
   - IAM role (if running on EC2)

2. **Permissions**: The AWS credentials must have DynamoDB permissions for:
   - `dynamodb:Scan` on the Atoms table
   - `dynamodb:UpdateItem` on the Atoms table

3. **AWS Region**: Set the `AWS_REGION` environment variable (defaults to `ap-southeast-1`)

### Running the Migration

#### 1. Preview Changes (Dry Run)

First, run a dry run to see what changes will be made without actually modifying the database:

```bash
cd backend/Scripts
dotnet run --dry-run
```

This will:
- Scan all atoms in the database
- Identify atoms with decimal scores that need conversion
- Show a summary of planned changes
- Display sample conversions
- **NOT modify any data**

#### 2. Execute Migration

After reviewing the dry run results, execute the actual migration:

```bash
cd backend/Scripts
dotnet run --execute
```

This will:
- Prompt for confirmation before making changes
- Apply the score conversions to the database
- Show progress updates during execution
- Provide a final summary of changes made

#### 3. Help

To see all available options:

```bash
cd backend/Scripts
dotnet run --help
```

### Safety Features

1. **Dry Run Mode**: Always test with `--dry-run` first
2. **Confirmation Prompt**: Requires explicit confirmation before making changes
3. **Batch Processing**: Updates atoms in small batches to avoid overwhelming DynamoDB
4. **Error Handling**: Continues processing even if individual updates fail
5. **Detailed Logging**: Provides comprehensive feedback on what's happening
6. **Selective Updates**: Only modifies atoms that actually need conversion

### Example Output

#### Dry Run Example:
```
=== DynamoDB Migration Tool ===

Running atom scores migration...
Mode: DRY RUN (no changes will be made)

Starting atom scores migration (DryRun: True)...
Found 150 atoms that need score updates
DRY RUN - No actual updates performed

Sample updates (first 5):
Atom atom-123:
  ImportanceScore: 0.4 → 2
  DifficultyScore: 0.8 → 4
Atom atom-456:
  ImportanceScore: 0.6 → 3
  DifficultyScore: 0.2 → 1

Migration completed successfully!
Total atoms processed: 150
Importance scores updated: 150
Difficulty scores updated: 150
Failed updates: 0

To apply these changes, run with --execute flag:
dotnet run --execute
```

#### Execute Example:
```
=== DynamoDB Migration Tool ===

Running atom scores migration...
Mode: EXECUTE (changes will be applied)

⚠️  WARNING: This will modify your DynamoDB data!
Are you sure you want to proceed? (y/N): y

Starting atom scores migration (DryRun: False)...
Found 150 atoms that need score updates
Updated batch 1, processed 25/150 atoms
Updated batch 2, processed 50/150 atoms
Updated batch 3, processed 75/150 atoms
Updated batch 4, processed 100/150 atoms
Updated batch 5, processed 125/150 atoms
Updated batch 6, processed 150/150 atoms

✅ Migration completed successfully!
📊 Summary:
   • Total atoms processed: 150
   • Importance scores updated: 150
   • Difficulty scores updated: 150
   • Successful updates: 150
   • Failed updates: 0
```

### Troubleshooting

#### Common Issues:

1. **AWS Credentials Not Found**
   ```
   Error: Unable to get IAM security credentials from EC2 Instance Metadata Service.
   ```
   **Solution**: Configure AWS credentials using `aws configure` or environment variables.

2. **Access Denied**
   ```
   Error: User: arn:aws:iam::123456789012:user/username is not authorized to perform: dynamodb:Scan
   ```
   **Solution**: Ensure your AWS user/role has DynamoDB permissions.

3. **Table Not Found**
   ```
   Error: Requested resource not found
   ```
   **Solution**: Verify the table name is correct and exists in the specified region.

4. **Region Issues**
   ```
   Error: The security token included in the request is invalid
   ```
   **Solution**: Set the correct AWS region using `export AWS_REGION=your-region`.

### Rollback

This migration is generally safe and doesn't require rollback since:
- It only converts decimal values to integers
- The conversion is deterministic and reversible
- It doesn't delete any data

However, if you need to rollback for any reason, you would need to:
1. Restore from a DynamoDB backup taken before the migration
2. Or manually convert the integer values back to decimals using the reverse mapping

### Performance Considerations

- The migration processes atoms in batches of 25 (DynamoDB's batch write limit)
- Includes small delays between batches to avoid throttling
- Scans the entire table, so runtime depends on total number of atoms
- Estimated time: ~1-2 seconds per 100 atoms

### Monitoring

During execution, monitor:
- DynamoDB CloudWatch metrics for throttling
- The console output for error messages
- The final summary for any failed updates

If you see throttling errors, the script will continue but may take longer to complete.
