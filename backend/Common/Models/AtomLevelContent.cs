using System.Collections.Generic;
namespace Common.Models;

/// <summary>
/// Contains level-specific content and assessment data for an atom
/// </summary>
public class AtomLevelContent
{
    // Level 1: Interactive Flashcards
    public Level1Content Level1 { get; set; } = new();

    // Level 2: Rephrasing Feedback
    public Level2Content Level2 { get; set; } = new();

    // Level 3: Real-life Application Scenarios
    public Level3Content Level3 { get; set; } = new();
}

/// <summary>
/// Level 1 content for flashcard-style questions
/// </summary>
public class Level1Content
{
    public string Question { get; set; }
    public string CorrectAnswer { get; set; }
    public List<string> Options { get; set; } = new(); // For multiple choice
    public string QuestionType { get; set; } = "multiple_choice"; // multiple_choice, true_false, fill_blank
    public string Hint { get; set; }
}

/// <summary>
/// Level 2 content for rephrasing and understanding
/// </summary>
public class Level2Content
{
    public string Question { get; set; }
    public List<string> Keywords { get; set; } = new(); // Keywords to check in user response
    public List<string> SampleAnswers { get; set; } = new(); // Example good answers
    public int MinimumScore { get; set; } = 75; // Minimum percentage to pass Level 2 and unlock Level 3
    public string Guidance { get; set; } // Instructions for the user
}

/// <summary>
/// Level 3 content for practical application
/// </summary>
public class Level3Content
{
    public string Scenario { get; set; }
    public string Task { get; set; }
    public string ExpectedOutput { get; set; }
    public string CodeTemplate { get; set; } // For coding exercises
    public string Language { get; set; } = "python"; // Programming language if applicable
    public List<string> TestCases { get; set; } = new(); // Test cases for code validation
    public string EvaluationType { get; set; } = "output_match"; // output_match, keyword_based, manual
    public string Guidance { get; set; }
}
