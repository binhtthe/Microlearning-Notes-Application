using Amazon.Lambda.APIGatewayEvents;
using Common.Helpers;
using Common.Requests;
using NoteManagementFunction.Services;
using System.Text.Json;
using System.Net;

public class CommentHandler
{
    private readonly NoteService _noteService;

    public CommentHandler(NoteService noteService)
    {
        _noteService = noteService;
    }

    private APIGatewayHttpApiV2ProxyResponse ToResponse(object result, int statusCode = 200)
    {
        return new APIGatewayHttpApiV2ProxyResponse
        {
            StatusCode = statusCode,
            Body = JsonSerializer.Serialize(result),
            Headers = new Dictionary<string, string>
            {
                { "Content-Type", "application/json" }
            }
        };
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> AddComment(APIGatewayHttpApiV2ProxyRequest req)
    {
        Console.WriteLine("===== [AddComment] Incoming Request =====");

        // Log headers
        Console.WriteLine("[Headers]");
        foreach (var kv in req.Headers)
        {
            Console.WriteLine($"  {kv.Key} = {kv.Value}");
        }

        // Log body
        Console.WriteLine($"[Body] {req.Body}");

        // Log path parameter
        if (req.PathParameters != null && req.PathParameters.TryGetValue("publicId", out var pathPublicId))
        {
            Console.WriteLine($"[Path] publicId = {pathPublicId}");
        }
        else
        {
            Console.WriteLine("[Path] publicId is missing from path parameters");
        }

        Console.WriteLine("=========================================");

        var user = AuthHelper.GetFullUserInfoFromRequest(req);
        if (user == null)
        {
            Console.WriteLine("[Auth] ❌ Authorization header missing or invalid");
            return ToResponse(new { message = "Missing or invalid Authorization header" }, 401);
        }

        Console.WriteLine($"[Auth] ✅ Authenticated user: {user.FullName} <{user.Email}>");

        var body = JsonHelper.Deserialize<AddCommentRequest>(req.Body);
        var publicId = req.PathParameters["publicId"];

        // Defensive: Remove empty AttachmentUrls before saving
        if (body.AttachmentUrls == null || !body.AttachmentUrls.Any())
        {
            Console.WriteLine("[AttachmentUrls] Empty or null, setting to null to avoid DynamoDB error.");
            body.AttachmentUrls = null;
        }
        else
        {
            Console.WriteLine($"[AttachmentUrls] Value: {string.Join(",", body.AttachmentUrls)}");
        }
        Console.WriteLine($"[AddCommentRequest] Serialized: {JsonSerializer.Serialize(body)}");

        try
        {
            await _noteService.AddCommentAsync(body, publicId, user.FullName, user.Email);
            return ToResponse(new { message = "Comment added" });
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[AddComment] Exception: {ex.Message}\n{ex.StackTrace}");
            return ToResponse(new { message = "Failed to add comment", error = ex.Message }, 500);
        }
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> GetComments(string publicId, string? atomId)
    {
        var comments = await _noteService.GetCommentsAsync(publicId, atomId);
        return ToResponse(comments);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> GetCommentById(string commentId)
    {
        var comment = await _noteService.GetCommentByIdAsync(commentId);
        if (comment == null)
            return ToResponse(new { message = "Not found" }, (int)HttpStatusCode.NotFound);
        return ToResponse(comment);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> ResolveComment(string commentId, APIGatewayHttpApiV2ProxyRequest req)
    {
        var user = AuthHelper.GetFullUserInfoFromRequest(req);
        if (user == null)
            return ToResponse(new { message = "Missing or invalid Authorization header" }, 401);

        var success = await _noteService.ResolveCommentAsync(commentId, user.Email);
        return success ? ToResponse(new { resolved = true }) : ToResponse(new { resolved = false }, (int)HttpStatusCode.BadRequest);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> UpdateComment(string commentId, APIGatewayHttpApiV2ProxyRequest req)
    {
        var user = AuthHelper.GetFullUserInfoFromRequest(req);
        if (user == null)
            return ToResponse(new { updated = false, message = "Missing or invalid Authorization header" }, 401);

        var body = JsonHelper.Deserialize<UpdateCommentRequest>(req.Body);
        if (string.IsNullOrWhiteSpace(body?.Content))
            return ToResponse(new { updated = false }, (int)HttpStatusCode.BadRequest);

        var success = await _noteService.UpdateCommentAsync(commentId, body.Content, user.Email);
        return success ? ToResponse(new { updated = true }) : ToResponse(new { updated = false }, (int)HttpStatusCode.BadRequest);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> DeleteComment(string commentId, APIGatewayHttpApiV2ProxyRequest req)
    {
        var user = AuthHelper.GetFullUserInfoFromRequest(req);
        if (user == null)
            return ToResponse(new { deleted = false, message = "Missing or invalid Authorization header" }, 401);

        var success = await _noteService.DeleteCommentAsync(commentId, user.Email);
        return success ? ToResponse(new { deleted = true }) : ToResponse(new { deleted = false }, (int)HttpStatusCode.BadRequest);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> GetThreadByParentId(string parentCommentId)
    {
        var thread = await _noteService.GetThreadByParentIdAsync(parentCommentId);
        return ToResponse(thread);
    }

    public async Task<APIGatewayHttpApiV2ProxyResponse> ReopenComment(string commentId, APIGatewayHttpApiV2ProxyRequest req)
    {
        var user = AuthHelper.GetFullUserInfoFromRequest(req);
        if (user == null)
            return ToResponse(new { reopened = false, message = "Missing or invalid Authorization header" }, 401);

        var success = await _noteService.ReopenCommentAsync(commentId, user.Email);
        return success ? ToResponse(new { reopened = true }) : ToResponse(new { reopened = false }, (int)HttpStatusCode.BadRequest);
    }
}

// Helper class for update
public class UpdateCommentRequest
{
    public string Content { get; set; }
}
