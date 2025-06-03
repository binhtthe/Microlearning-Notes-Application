using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Requests;
using Common.Responses;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection.Metadata;
using System.Threading.Tasks;
using UserProfileFunction.Services;

namespace UserProfileFunction.Handlers
{
    public class GetAllUsersHandler : BaseHandler, IHandler
    {
        private readonly IUserService _userService;
        private readonly IUserProfileService _userProfileService;

        public GetAllUsersHandler(IUserService userService, IUserProfileService userProfileService)
        {
            _userService = userService;
            _userProfileService = userProfileService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            // Get query parameters for pagination, sorting, and filtering
            var queryParams = request.QueryStringParameters ?? new Dictionary<string, string>();

            var getUsersRequest = new GetUsersRequest
            {
                IncludeUnverified = queryParams.TryGetValue("includeUnverified", out var includeUnverified) && includeUnverified.ToLower() == "true",
                SubscriptionTier = queryParams.TryGetValue("subscriptionTier", out var tier) ? tier : null,
                Page = queryParams.TryGetValue("page", out var page) && int.TryParse(page, out var pageNum) ? pageNum : 1,
                PageSize = queryParams.TryGetValue("pageSize", out var pageSize) && int.TryParse(pageSize, out var pageSizeNum) ? pageSizeNum : 20,
                SortBy = queryParams.TryGetValue("sortBy", out var sortBy) ? sortBy : "CreatedAt",
                SortOrder = queryParams.TryGetValue("sortOrder", out var sortOrder) ? sortOrder : "desc"
            };

            var users = await _userService.GetAllAsync();

            // Apply filtering
            if (!getUsersRequest.IncludeUnverified)
            {
                users = users.Where(u => u.IsVerified).ToList();
            }

            if (!string.IsNullOrEmpty(getUsersRequest.SubscriptionTier))
            {
                users = users.Where(u => u.SubscriptionTier == getUsersRequest.SubscriptionTier).ToList();
            }

            // Apply sorting
            users = ApplySorting(users, getUsersRequest.SortBy, getUsersRequest.SortOrder);

            // Apply pagination
            var totalCount = users.Count();
            var pagedUsers = users
                .Skip((getUsersRequest.Page - 1) * getUsersRequest.PageSize)
                .Take(getUsersRequest.PageSize)
                .ToList();

            // Fetch all user profiles for the paged users in one go
            var userIds = pagedUsers.Select(u => u.UserId).ToList();
            var userProfiles = new Dictionary<string, UserProfile>();

            //foreach (var userId in userIds)
            //{
            //    var profile = await _userProfileService.GetByUserIdAsync(userId);
            //    userProfiles[userId] = profile ?? new UserProfile
            //    {
            //        UserId = userId,
            //        Avatar = string.Empty,
            //        Timezone = "UTC",
            //        Language = "en-US",
            //        Bio = string.Empty
            //    };
            //}

            // Map to response
            var response = new UserListResponse
            {
                Users = pagedUsers.Select(u => new UserResponse
                {
                    // User data
                    UserId = u.UserId,
                    Email = u.Email,
                    FirstName = u.FirstName,
                    LastName = u.LastName,
                    CreatedAt = u.CreatedAt,
                    LastLogin = u.LastLogin,
                    IsVerified = u.IsVerified,
                    SubscriptionTier = u.SubscriptionTier,
                    SubscriptionExpiry = u.SubscriptionExpiry,

                    // User profile data
                    Avatar = userProfiles.ContainsKey(u.UserId) ? userProfiles[u.UserId].Avatar : string.Empty,
                    Timezone = userProfiles.ContainsKey(u.UserId) ? userProfiles[u.UserId].Timezone : "UTC",
                    Language = userProfiles.ContainsKey(u.UserId) ? userProfiles[u.UserId].Language : "en-US",
                    Bio = userProfiles.ContainsKey(u.UserId) ? userProfiles[u.UserId].Bio : string.Empty
                }).ToList(),
                TotalCount = totalCount,
                Page = getUsersRequest.Page,
                PageSize = getUsersRequest.PageSize,
                TotalPages = (int)Math.Ceiling(totalCount / (double)getUsersRequest.PageSize)
            };

            return Ok(new ApiResponse<UserListResponse>
            {
                Success = true,
                Data = response
            });
        }

        //private UserResponse MapToResponse(User user)
        //{
        //    var response = new UserResponse
        //    {
        //        UserId = user.UserId,
        //        Email = user.Email,
        //        FirstName = user.FirstName,
        //        LastName = user.LastName,
        //        CreatedAt = user.CreatedAt,
        //        LastLogin = user.LastLogin,
        //        IsVerified = user.IsVerified,
        //        SubscriptionTier = user.SubscriptionTier,
        //        SubscriptionExpiry = user.SubscriptionExpiry,

        //        Avatar = user.Profile.Avatar,
        //        Timezone = user.Profile.Timezone,
        //        Language = user.Profile.Language,
        //        Bio = user.Profile.Bio,
        //        UpdatedAt = user.Profile.UpdatedAt

        //    };

        //    // Add profile if exists
        //    //if (user.Profile != null)
        //    //{
        //    //    response.Profile = new UserProfileResponse
        //    //    {
        //    //        UserId = user.Profile.UserId,
        //    //        Avatar = user.Profile.Avatar,
        //    //        Timezone = user.Profile.Timezone,
        //    //        Language = user.Profile.Language,
        //    //        Bio = user.Profile.Bio,
        //    //        UpdatedAt = user.Profile.UpdatedAt
        //    //    };
        //    //}

        //    return response;
        //}

        private IEnumerable<User> ApplySorting(IEnumerable<User> users, string sortBy, string sortOrder)
        {
            bool isAscending = string.Equals(sortOrder, "asc", StringComparison.OrdinalIgnoreCase);

            return sortBy.ToLower() switch
            {
                "email" => isAscending
                    ? users.OrderBy(u => u.Email)
                    : users.OrderByDescending(u => u.Email),
                "firstname" => isAscending
                    ? users.OrderBy(u => u.FirstName)
                    : users.OrderByDescending(u => u.FirstName),
                "lastname" => isAscending
                    ? users.OrderBy(u => u.LastName)
                    : users.OrderByDescending(u => u.LastName),
                "createdat" => isAscending
                    ? users.OrderBy(u => u.CreatedAt)
                    : users.OrderByDescending(u => u.CreatedAt),
                "lastlogin" => isAscending
                    ? users.OrderBy(u => u.LastLogin)
                    : users.OrderByDescending(u => u.LastLogin),
                "subscriptiontier" => isAscending
                    ? users.OrderBy(u => u.SubscriptionTier)
                    : users.OrderByDescending(u => u.SubscriptionTier),
                "subscriptionexpiry" => isAscending
                    ? users.OrderBy(u => u.SubscriptionExpiry)
                    : users.OrderByDescending(u => u.SubscriptionExpiry),
                "language" => isAscending
                    ? users.OrderBy(u => u.Profile != null ? u.Profile.Language : string.Empty)
                    : users.OrderByDescending(u => u.Profile != null ? u.Profile.Language : string.Empty),
                "timezone" => isAscending
                    ? users.OrderBy(u => u.Profile != null ? u.Profile.Timezone : string.Empty)
                    : users.OrderByDescending(u => u.Profile != null ? u.Profile.Timezone : string.Empty),
                _ => isAscending
                    ? users.OrderBy(u => u.CreatedAt)
                    : users.OrderByDescending(u => u.CreatedAt)
            };
        }
    }
}