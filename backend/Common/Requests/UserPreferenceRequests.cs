namespace Common.Requests
{
    public class CreateUserPreferenceRequest
    {
        public int OptimalStudyTimes { get; set; }
        public string ReviewDifficulty { get; set; }
        public int DailyReviewGoal { get; set; }
        public string NotificationSettings { get; set; }
        public string LearningStyle { get; set; }
        public string ReviewMode { get; set; }
        public bool AutoExtractAtoms { get; set; }
        public string Theme { get; set; } = "auto";
    }

    public class UpdateUserPreferenceRequest
    {
        public int OptimalStudyTimes { get; set; }
        public string ReviewDifficulty { get; set; }
        public int DailyReviewGoal { get; set; }
        public string NotificationSettings { get; set; }
        public string LearningStyle { get; set; }
        public string ReviewMode { get; set; }
        public bool AutoExtractAtoms { get; set; }
        public string Theme { get; set; } = "auto";
    }
}