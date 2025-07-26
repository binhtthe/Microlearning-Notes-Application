using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;

namespace Common.Repositories
{
    public class NoteCommentRepository : INoteCommentRepository
    {
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly string _tableName;

        public NoteCommentRepository(IAmazonDynamoDB dynamoDb)
        {
            _dynamoDb = dynamoDb;
            _tableName = Environment.GetEnvironmentVariable("TABLE_NAME")?.Trim();
        }

        public async Task AddCommentAsync(NoteComment comment)
        {
            var item = ToAttributeMap(comment);
            var request = new PutItemRequest
            {
                TableName = _tableName,
                Item = item
            };
            await _dynamoDb.PutItemAsync(request);
        }

        public async Task<List<NoteComment>> GetCommentsByNoteIdAsync(string noteId)
        {
            var request = new ScanRequest
            {
                TableName = _tableName,
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":noteId", new AttributeValue { S = noteId } }
                },
                FilterExpression = "NoteId = :noteId"
            };
            var response = await _dynamoDb.ScanAsync(request);
            return response.Items.Select(FromAttributeMap).ToList();
        }

        public async Task<List<NoteComment>> GetCommentsByAtomIdAsync(string noteId, string atomId)
        {
            var request = new ScanRequest
            {
                TableName = _tableName,
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":noteId", new AttributeValue { S = noteId } },
                    { ":atomId", new AttributeValue { S = atomId } }
                },
                FilterExpression = "NoteId = :noteId AND AtomId = :atomId"
            };
            var response = await _dynamoDb.ScanAsync(request);
            return response.Items.Select(FromAttributeMap).ToList();
        }

        public async Task<List<NoteComment>> GetThreadByParentIdAsync(string parentCommentId)
        {
            var request = new ScanRequest
            {
                TableName = _tableName,
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":parentId", new AttributeValue { S = parentCommentId } }
                },
                FilterExpression = "ParentCommentId = :parentId"
            };
            var response = await _dynamoDb.ScanAsync(request);
            return response.Items.Select(FromAttributeMap).ToList();
        }

        public async Task<NoteComment?> GetCommentByIdAsync(string commentId)
        {
            var response = await _dynamoDb.GetItemAsync(new GetItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    { "CommentId", new AttributeValue { S = commentId } }
                }
            });

            if (!response.IsItemSet) return null;
            return FromAttributeMap(response.Item);
        }

        // Đặt trạng thái resolved hoặc re-open cho comment
        public async Task<bool> SetCommentResolvedStatusAsync(string commentId, bool isResolved, string? resolvedBy)
        {
            var updateExpr = isResolved ? "SET IsResolved = :resolved, ResolvedBy = :user" : "SET IsResolved = :resolved, ResolvedBy = :user";
            var exprAttr = new Dictionary<string, AttributeValue>
            {
                { ":resolved", new AttributeValue { BOOL = isResolved } },
                { ":user", new AttributeValue { S = resolvedBy ?? "" } }
            };
            var request = new UpdateItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    { "CommentId", new AttributeValue { S = commentId } }
                },
                UpdateExpression = updateExpr,
                ExpressionAttributeValues = exprAttr
            };
            var result = await _dynamoDb.UpdateItemAsync(request);
            return result.HttpStatusCode == System.Net.HttpStatusCode.OK;
        }

        // Đánh dấu là resolved
        public async Task<bool> MarkCommentAsResolvedAsync(string commentId, string resolvedBy)
        {
            // 1. Resolve tất cả reply comments (đệ quy)
            await ResolveReplyCommentsRecursivelyAsync(commentId, resolvedBy);
            
            // 2. Resolve comment gốc
            return await SetCommentResolvedStatusAsync(commentId, true, resolvedBy);
        }

        // Re-open comment (bỏ resolved)
        public async Task<bool> ReopenCommentAsync(string commentId)
        {
            // 1. Reopen tất cả reply comments (đệ quy)
            await ReopenReplyCommentsRecursivelyAsync(commentId);
            
            // 2. Reopen comment gốc
            return await SetCommentResolvedStatusAsync(commentId, false, null);
        }

        public async Task<bool> UpdateCommentAsync(string commentId, string content)
        {
            var request = new UpdateItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    { "CommentId", new AttributeValue { S = commentId } }
                },
                UpdateExpression = "SET Content = :content",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":content", new AttributeValue { S = content } }
                }
            };
            var result = await _dynamoDb.UpdateItemAsync(request);
            return result.HttpStatusCode == System.Net.HttpStatusCode.OK;
        }

        public async Task<bool> DeleteCommentAsync(string commentId)
        {
            // 1. Tìm và xóa tất cả reply comments (đệ quy)
            await DeleteReplyCommentsRecursivelyAsync(commentId);
            
            // 2. Xóa comment gốc
            var request = new DeleteItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    { "CommentId", new AttributeValue { S = commentId } }
                }
            };
            var result = await _dynamoDb.DeleteItemAsync(request);
            return result.HttpStatusCode == System.Net.HttpStatusCode.OK;
        }

        // Helper method để xóa đệ quy reply comments
        private async Task DeleteReplyCommentsRecursivelyAsync(string parentCommentId)
        {
            // Tìm tất cả reply comments trực tiếp
            var replyComments = await GetThreadByParentIdAsync(parentCommentId);
            
            // Xóa đệ quy từng reply comment
            foreach (var reply in replyComments)
            {
                // Xóa reply của reply trước (đệ quy)
                await DeleteReplyCommentsRecursivelyAsync(reply.CommentId);
                
                // Xóa reply comment hiện tại
                var deleteRequest = new DeleteItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        { "CommentId", new AttributeValue { S = reply.CommentId } }
                    }
                };
                await _dynamoDb.DeleteItemAsync(deleteRequest);
            }
        }

        // Helper method để resolve đệ quy reply comments
        private async Task ResolveReplyCommentsRecursivelyAsync(string parentCommentId, string resolvedBy)
        {
            // Tìm tất cả reply comments trực tiếp
            var replyComments = await GetThreadByParentIdAsync(parentCommentId);
            
            // Resolve đệ quy từng reply comment
            foreach (var reply in replyComments)
            {
                // Resolve reply của reply trước (đệ quy)
                await ResolveReplyCommentsRecursivelyAsync(reply.CommentId, resolvedBy);
                
                // Resolve reply comment hiện tại
                await SetCommentResolvedStatusAsync(reply.CommentId, true, resolvedBy);
            }
        }

        // Helper method để reopen đệ quy reply comments
        private async Task ReopenReplyCommentsRecursivelyAsync(string parentCommentId)
        {
            // Tìm tất cả reply comments trực tiếp
            var replyComments = await GetThreadByParentIdAsync(parentCommentId);
            
            // Reopen đệ quy từng reply comment
            foreach (var reply in replyComments)
            {
                // Reopen reply của reply trước (đệ quy)
                await ReopenReplyCommentsRecursivelyAsync(reply.CommentId);
                
                // Reopen reply comment hiện tại
                await SetCommentResolvedStatusAsync(reply.CommentId, false, null);
            }
        }

        // Helper: convert model to DynamoDB item
        private static Dictionary<string, AttributeValue> ToAttributeMap(NoteComment comment)
        {
            var map = new Dictionary<string, AttributeValue>
            {
                { "CommentId", new AttributeValue { S = comment.CommentId } },
                { "NoteId", new AttributeValue { S = comment.NoteId } },
                { "AtomId", new AttributeValue { S = comment.AtomId ?? "" } },
                { "ParentCommentId", new AttributeValue { S = comment.ParentCommentId ?? "" } },
                { "Content", new AttributeValue { S = comment.Content } },
                { "AuthorName", new AttributeValue { S = comment.AuthorName } },
                { "AuthorEmail", new AttributeValue { S = comment.AuthorEmail } },
                { "CreatedAt", new AttributeValue { S = comment.CreatedAt.ToString("o") } },
                { "IsResolved", new AttributeValue { BOOL = comment.IsResolved } },
                { "ResolvedBy", new AttributeValue { S = comment.ResolvedBy ?? "" } }
            };
            // Only add AttachmentUrls if not null/empty
            if (comment.AttachmentUrls != null && comment.AttachmentUrls.Any())
            {
                map["AttachmentUrls"] = new AttributeValue { SS = comment.AttachmentUrls };
            }
            return map;
        }

        // Helper: convert DynamoDB item to model
        private static NoteComment FromAttributeMap(Dictionary<string, AttributeValue> item)
        {
            return new NoteComment
            {
                CommentId = item["CommentId"].S,
                NoteId = item["NoteId"].S,
                AtomId = item.TryGetValue("AtomId", out var atom) ? atom.S : null,
                ParentCommentId = item.TryGetValue("ParentCommentId", out var parent) ? parent.S : null,
                Content = item["Content"].S,
                AuthorName = item["AuthorName"].S,
                AuthorEmail = item["AuthorEmail"].S,
                AttachmentUrls = item.TryGetValue("AttachmentUrls", out var attach) ? attach.SS : new List<string>(),
                CreatedAt = DateTime.Parse(item["CreatedAt"].S),
                IsResolved = item.TryGetValue("IsResolved", out var res) && res?.BOOL == true,
                ResolvedBy = item.TryGetValue("ResolvedBy", out var resolvedBy) ? resolvedBy.S : null
            };
        }
    }
}
