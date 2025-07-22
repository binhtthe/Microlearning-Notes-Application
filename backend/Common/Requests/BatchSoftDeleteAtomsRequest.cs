namespace Common.Requests
{
    public class BatchSoftDeleteAtomsRequest
    {
        public List<string> AtomIds { get; set; }
        public string UserId { get; set; }
    }
} 