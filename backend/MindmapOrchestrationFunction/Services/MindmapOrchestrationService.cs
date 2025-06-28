using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DocumentModel;
using Amazon.Lambda;
using Amazon.Lambda.Model;
using Microsoft.Extensions.Logging;
using Common.Repositories;
using Common.Models;
using System.Text;
using Common.Helpers;

namespace MindmapOrchestrationFunction.Services
{
    public class MindmapOrchestrationService
    {
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly AmazonLambdaClient _lambdaClient;
        private readonly ILogger<MindmapOrchestrationService> _logger;
        private readonly string _notesTable;
        private readonly string _atomsTable;
        private readonly NoteRepository _noteRepository;
        private readonly AtomRepository _atomRepository;
        public NoteRepository NoteRepository => _noteRepository;

        private readonly string _mindmapWorkerFunctionName;
        private readonly string _aiExtractionFunctionName;
        public AmazonLambdaClient LambdaClient => _lambdaClient;

        public MindmapOrchestrationService(
            IAmazonDynamoDB dynamoDb,
            ILogger<MindmapOrchestrationService> logger,
            NoteRepository noteRepository,
            AtomRepository atomRepository,
            string aiExtractionFunctionName,
            string mindmapWorkerFunctionName)
        {
            _dynamoDb = dynamoDb;
            _lambdaClient = new AmazonLambdaClient();
            _logger = logger;
            _noteRepository = noteRepository;
            _atomRepository = atomRepository;
            _aiExtractionFunctionName = aiExtractionFunctionName;
            _mindmapWorkerFunctionName = mindmapWorkerFunctionName;
        }
        public async Task<string> CallMindmapPipelineAsync(string noteContent)
        {
            var payloadJson = JsonHelper.Serialize(new { note = noteContent });
            var payloadStream = new MemoryStream(Encoding.UTF8.GetBytes(payloadJson));

            var request = new InvokeRequest
            {
                FunctionName = "MindmapPipelineFunction",
                PayloadStream = payloadStream
            };

            var response = await _lambdaClient.InvokeAsync(request);
            using var reader = new StreamReader(response.Payload);
            var raw = await reader.ReadToEndAsync();

            _logger.LogInformation("[DEBUG] Pipeline response: {0}", raw);
            return raw;
        }
        public async Task<string?> FullOrchestrationAsync(Note note)
        {
            _logger.LogInformation("[Pipeline] Starting orchestration for noteId={NoteId}, userId={UserId}", note?.NoteId ?? "(null)", note?.UserId ?? "(null)");
            _logger.LogInformation("[DEBUG] Entered FullOrchestrationAsync with note: {NoteJson}", JsonHelper.Serialize(note));

            if (note == null)
            {
                _logger.LogError("[Pipeline] Note is null — cannot proceed.");
                return null;
            }

            if (string.IsNullOrEmpty(note.NoteId) || string.IsNullOrEmpty(note.Content) || string.IsNullOrEmpty(note.UserId))
            {
                _logger.LogError("[Pipeline] Missing required fields: NoteId={NoteId}, ContentLength={ContentLength}, UserId={UserId}",
                    note.NoteId ?? "(null)", note.Content?.Length ?? -1, note.UserId ?? "(null)");
                return null;
            }

            try
            {
                var atoms = await ExtractAtomsFromAIAsync(note);
                _logger.LogInformation("[Pipeline] Extracted {Count} atoms", atoms.Count);

                foreach (var atom in atoms)
                {
                    atom.NoteId = note.NoteId;
                    atom.UserId = note.UserId;
                    atom.CreatedAt = DateTime.UtcNow;
                }

                var mindmapJson = await GenerateMindmapAsync(atoms);

                var outer = JsonHelper.Deserialize<Dictionary<string, object>>(mindmapJson);
                var mindmapBody = JsonHelper.Serialize(outer["mindmap"]);
                var root = JsonHelper.Deserialize<MindmapNodeModel>(mindmapBody);

                var atomMap = atoms.ToDictionary(a => a.AtomId, a => a);

                void ReplaceClusterTitles(MindmapNodeModel node)
                {
                    if (node.Title.StartsWith("Cluster", StringComparison.OrdinalIgnoreCase) &&
                        node.AtomIds != null && node.AtomIds.Count > 0 &&
                        atomMap.ContainsKey(node.AtomIds[0]))
                    {
                        node.Title = atomMap[node.AtomIds[0]].Title ?? node.Title;
                    }

                    foreach (var child in node.Children ?? new())
                    {
                        ReplaceClusterTitles(child);
                    }
                }

                ReplaceClusterTitles(root);

                var finalMindmap = new Dictionary<string, object>
                {
                    ["mindmap"] = root
                };

                var finalMindmapJson = JsonHelper.Serialize(finalMindmap);

                _logger.LogInformation("[Pipeline] Finished successfully for noteId={NoteId}, atoms={AtomCount}, mindmapLength={Length}",
                    note.NoteId, atoms.Count, finalMindmapJson.Length);
                return finalMindmapJson;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[Pipeline] Exception during orchestration for noteId={NoteId}", note.NoteId);
                return null;
            }
        }
        public async Task<string> GenerateMindmapByNoteIdAsync(string noteId)
        {
            _logger.LogInformation("Loading atoms from repository for NoteId: {NoteId}", noteId);
            var atoms = await _atomRepository.GetByNoteIdAsync(noteId);
            if (atoms == null || atoms.Count == 0)
            {
                throw new Exception($"No atoms found for NoteId: {noteId}");
            }

            return await GenerateMindmapAsync(atoms);
        }

        private async Task<List<Atom>> ExtractAtomsFromAIAsync(Note note)
        {
            _logger.LogInformation($"Invoking Extraction Lambda for NoteId: {note.NoteId}");

            var payloadJson = JsonHelper.Serialize(new { content = note.Content });
            var payloadStream = new MemoryStream(Encoding.UTF8.GetBytes(payloadJson));

            var request = new InvokeRequest
            {
                FunctionName = _aiExtractionFunctionName,
                PayloadStream = payloadStream
            };

            var response = await _lambdaClient.InvokeAsync(request);
            using var reader = new StreamReader(response.Payload);
            var rawResponse = await reader.ReadToEndAsync();

            _logger.LogInformation("Extraction Lambda Response: \n{0}", rawResponse);

            // Parse outer JSON (statusCode, body)
            var outer = JsonHelper.Deserialize<Dictionary<string, object>>(rawResponse);
            var bodyString = outer["body"]?.ToString();

            // Parse inner JSON (atoms)
            var inner = JsonHelper.Deserialize<Dictionary<string, object>>(bodyString);
            if (!inner.TryGetValue("atoms", out var atomsToken))
            {
                var error = inner.ContainsKey("error") ? inner["error"]?.ToString() : "Unknown error from extraction";
                throw new Exception($"[Atom Extraction Error] {error}");
            }
            var atomsJson = atomsToken.ToString();

            var atoms = JsonHelper.Deserialize<List<Atom>>(atomsJson) ?? new List<Atom>();

            //Debug log for each atom to verify if the atoms list is get correctly
            foreach (var atom in atoms)
            {
                _logger.LogInformation($"[DEBUG] Atom parsed: {atom.AtomId} → {atom.Content} / {atom.Type} / {string.Join(", ", atom.Tags ?? [])}");
            }

            return atoms;
        }

        public async Task<string> GenerateMindmapAsync(List<Atom> atoms)
        {
            _logger.LogInformation($"Invoking Mindmap Worker Lambda with {atoms.Count} atoms");

            var inputAtoms = atoms.Select(a => new { id = a.AtomId, content = a.Content }).ToList();
            var payloadJson = JsonHelper.Serialize(new { atoms = inputAtoms });
            var payloadStream = new MemoryStream(Encoding.UTF8.GetBytes(payloadJson));

            var request = new InvokeRequest
            {
                FunctionName = _mindmapWorkerFunctionName,
                PayloadStream = payloadStream // AWS SDK v4
            };

            var response = await _lambdaClient.InvokeAsync(request);
            using var reader = new StreamReader(response.Payload);
            var responseBody = await reader.ReadToEndAsync();

            _logger.LogInformation("Mindmap Worker Response: {Response}", responseBody);

            var outer = JsonHelper.Deserialize<Dictionary<string, object>>(responseBody);
            var bodyString = outer["body"].ToString();
            return bodyString;
        }

        public async Task SaveMindmapToNoteAsync(string noteId, string userId, string mindmapJson)
        {
            var table = Table.LoadTable(_dynamoDb, "Notes");
            var document = await table.GetItemAsync(noteId, userId);
            if (document == null)
            {
                throw new Exception($"Note not found for NoteId: {noteId}, UserId: {userId}");
            }
            document["Mindmap"] = mindmapJson;
            await table.PutItemAsync(document);
        }
        public async Task TriggerMindmapPipelineAsync(string noteId, string userId)
        {
            var note = await _noteRepository.GetByIdAsync(noteId, userId);
            if (note == null)
            {
                _logger.LogError("Note not found: {NoteId}", noteId);
                return;
            }

            var payload = new
            {
                noteId,
                userId,
                note = note.Content
            };

            var jsonPayload = JsonHelper.Serialize(payload);
            var request = new InvokeRequest
            {
                FunctionName = "MindmapPipelineFunction", // hoặc lấy từ biến môi trường
                InvocationType = InvocationType.Event,
                PayloadStream = new MemoryStream(Encoding.UTF8.GetBytes(jsonPayload))
            };

            _logger.LogInformation("Triggering MindmapPipelineFunction for noteId={NoteId}, userId={UserId}", noteId, userId);
            await _lambdaClient.InvokeAsync(request);
        }



        public class MindmapNodeModel
        {
            public string Title { get; set; }
            public List<string> AtomIds { get; set; } = new();
            public List<MindmapNodeModel> Children { get; set; } = new();
        }
    }
}
