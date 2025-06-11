namespace Common.Enums;

/// <summary>
/// Represents the status of a specific level for an atom in the 3-level review system
/// </summary>
public enum AtomLevelStatus
{
    /// <summary>
    /// Level is not yet available for review (previous level not completed)
    /// </summary>
    Locked = 0,
    
    /// <summary>
    /// Level is available and ready for review
    /// </summary>
    Active = 1,
    
    /// <summary>
    /// Level has been completed successfully
    /// </summary>
    Completed = 2,
    
    /// <summary>
    /// Level was attempted but failed (needs retry)
    /// </summary>
    Failed = 3,
    
    /// <summary>
    /// Level was partially completed (Level 2 with 50-80% score)
    /// </summary>
    PartiallyCompleted = 4,
    
    /// <summary>
    /// User gave up on this level
    /// </summary>
    GaveUp = 5
}
