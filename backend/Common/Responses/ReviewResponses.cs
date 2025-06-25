using Common.Models;
using System.Collections.Generic;
namespace Common.Responses
{
    public class GetDueReviewsResponse
    {
        public List<ReviewAtom> DueAtoms { get; set; } = new List<ReviewAtom>();
        public int TotalCount { get; set; }
        public bool ReviewLimitReached { get; set; }
        public int EstimatedReviewTimeMinutes { get; set; }
        // NextReviewTime removed - using priority-based algorithm

        // Level breakdown for frontend display
        public int Level1Count { get; set; }
        public int Level2Count { get; set; }
        public int Level3Count { get; set; }

        // Timezone context for frontend
        public string ServerTimeUtc { get; set; }
        public string UserTimezone { get; set; } = "UTC";
    }
}