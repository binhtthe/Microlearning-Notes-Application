namespace Common.Enums;

/// <summary>
/// Represents the overall mastery status of an atom across all levels
/// </summary>
public enum AtomMasteryStatus
{
    /// <summary>
    /// Atom has not been started (Level 1 not attempted)
    /// </summary>
    NotStarted = 0,
    
    /// <summary>
    /// User is currently working through the levels
    /// </summary>
    InProgress = 1,
    
    /// <summary>
    /// User has completed some levels but not mastered the atom
    /// </summary>
    Remembering = 2,
    
    /// <summary>
    /// User has completed all 3 levels successfully
    /// </summary>
    Mastered = 3,
    
    /// <summary>
    /// User has not remembered the atom (failed multiple attempts)
    /// </summary>
    NotRemembered = 4,
    
    /// <summary>
    /// Atom needs review (scheduled for review)
    /// </summary>
    NeedsReview = 5
}
