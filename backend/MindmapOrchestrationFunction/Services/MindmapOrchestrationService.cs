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

        private readonly string _mindmapWorkerFunctionName;
        private readonly string _aiExtractionFunctionName;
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
        public async Task<string> FullOrchestrationAsync(Note note)
        {
            // 1. Save Note to DynamoDB
            await _noteRepository.CreateAsync(note);

            // 2. Call AI Extraction Lambda
            var atoms = await ExtractAtomsFromAIAsync(note);

           
            foreach (var atom in atoms)
            {
                atom.NoteId = note.NoteId;
                atom.UserId = note.UserId;
                atom.CreatedAt = DateTime.UtcNow;
            }

            // 3. Generate Mindmap from atoms
            var mindmapJson = await GenerateMindmapAsync(atoms);

            // 4. Parse JSON mindmap → Assign Path for each atom -> Get root object
            var outer = JsonHelper.Deserialize<Dictionary<string, object>>(mindmapJson);
            var mindmapBody = JsonHelper.Serialize(outer["mindmap"]);
            var root = JsonHelper.Deserialize<MindmapNodeModel>(mindmapBody);

            // 5. Create map atomId → atom title
            var atomMap = atoms.ToDictionary(a => a.AtomId, a => a);

            // 6. Re-assign title for each node (if it is "Cluster" -> atom title)
            void ReplaceClusterTitles(MindmapNodeModel node)
            {
                if (node.Title.StartsWith("Cluster", StringComparison.OrdinalIgnoreCase) &&
                    node.AtomIds != null &&
                    node.AtomIds.Count > 0 &&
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
            // 7. Build path for each atom

            var atomPathMap = BuildAtomPathMap(root);
            foreach (var atom in atoms)
            {
                if (atomPathMap.TryGetValue(atom.AtomId, out var path))
                {
                    atom.Path = path;
                }

                await _atomRepository.CreateAsync(atom);
            }

            // 8. Re-serialize mindmap to save
            var finalMindmap = new Dictionary<string, object>
            {
                ["mindmap"] = root
            };
            var finalMindmapJson = JsonHelper.Serialize(finalMindmap);

            // 9. Save Mindmap JSON string back to Notes
            await SaveMindmapToNoteAsync(note.NoteId, note.UserId, mindmapJson);

            return finalMindmapJson;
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

        private async Task SaveMindmapToNoteAsync(string noteId, string userId, string mindmapJson)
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
        private Dictionary<string, List<string>> BuildAtomPathMap(MindmapNodeModel node)
        {
            var result = new Dictionary<string, List<string>>();

            void Traverse(MindmapNodeModel current, List<string> path)
            {
                var newPath = new List<string>(path) { current.Title };
                foreach (var atomId in current.AtomIds ?? new())
                {
                    result[atomId] = newPath;
                }
                foreach (var child in current.Children ?? new())
                {
                    Traverse(child, newPath);
                }
            }

            Traverse(node, new List<string>());
            return result;
        }

        private class MindmapNodeModel
        {
            public string Title { get; set; }
            public List<string> AtomIds { get; set; } = new();
            public List<MindmapNodeModel> Children { get; set; } = new();
        }
    }
}
