import { getCurrentUserId, getAuthHeaders, isTokenExpired } from "@/utils/auth";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com";

export interface UserLimits {
  maxNotes: number;
  isUnlimited: boolean;
  currentNoteCount: number;
  remainingNotes: number;
  userRole: string;
  totalNotesCreated: number;
  lifetimeLimitReached: boolean;
  quotaResetAt?: string;
}

export interface AuthorizationResponse {
  canCreate: boolean;
  message: string;
  limits?: UserLimits;
}

export const authorizationService = {
  /**
   * Kiểm tra xem user có thể tạo note mới không
   */
  async canCreateNote(): Promise<AuthorizationResponse> {
    try {
      // 🔥 FIX: Pre-check authentication
      const token = localStorage.getItem("token");
      if (!token) {
        return {
          canCreate: false,
          message: "Please log in to create notes"
        };
      }

      if (isTokenExpired()) {
        return {
          canCreate: false,
          message: "Session expired, please log in again"
        };
      }

      // 🔥 FIX: Safe userId extraction
      let userId: string;
      try {
        userId = getCurrentUserId();
      } catch (authError) {
        console.error("Auth error in canCreateNote:", authError);
        return {
          canCreate: false,
          message: "Authentication required"
        };
      }

      console.log("📡 Calling authorization API:", `${API_URL}/notes/authorization/check-create`);
      console.log("🔑 Headers:", getAuthHeaders());
      console.log("📦 Body:", { userId });

      // 🔥 FIX: Thêm AbortController để handle timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      try {
        const response = await fetch(`${API_URL}/notes/authorization/check-create`, {
          method: 'POST',
          headers: {
            ...getAuthHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ userId }),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          // 🔥 FIX: Better error handling cho specific status codes
          if (response.status === 401) {
            return {
              canCreate: false,
              message: "Authentication expired, please log in again"
            };
          }
          
          if (response.status === 403) {
            return {
              canCreate: false,
              message: "Access denied. Please check your permissions."
            };
          }

          if (response.status >= 500) {
            return {
              canCreate: false,
              message: "Server temporarily unavailable. Please try again later."
            };
          }

          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const apiResponse = await response.json();

        if (!apiResponse.success) {
          return {
            canCreate: false,
            message: apiResponse.message || "Failed to check authorization"
          };
        }

        return {
          canCreate: apiResponse.data.canCreate,
          message: apiResponse.data.message,
          limits: apiResponse.data.limits
        };

      } catch (fetchError) {
        clearTimeout(timeoutId);
        
        if (fetchError instanceof Error && fetchError.name === 'AbortError') {
          return {
            canCreate: false,
            message: "Request timeout. Please check your connection."
          };
        }
        throw fetchError;
      }

    } catch (error) {
      console.error('❌ Error checking authorization:', error);
      
      // 🔥 FIX: Return user-friendly error messages
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      
      return {
        canCreate: false,
        message: errorMessage.includes("timeout") 
          ? "Connection timeout. Please try again."
          : errorMessage.includes("fetch")
          ? "Network error. Please check your connection."
          : "Failed to verify permissions. Please try again."
      };
    }
  },

  // ... rest of methods remain the same
  /**
   * Lấy thông tin giới hạn của user
   */
  async getUserLimits(): Promise<UserLimits | null> {
    try {
      const userId = getCurrentUserId()
      
      if (!userId) {
        return null
      }

      const response = await fetch(`${API_URL}/notes/authorization/limits`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const apiResponse = await response.json()

      if (!apiResponse.success) {
        return null
      }

      return apiResponse.data
    } catch (error) {
      console.error('Error fetching user limits:', error)
      return null
    }
  },

  /**
   * Lấy thông tin role và giới hạn của user từ JWT token
   */
  getUserRoleFromToken(): string | null {
    try {
      const token = localStorage.getItem("token")
      if (!token) return null

      // Decode JWT token để lấy role
      const payload = JSON.parse(atob(token.split('.')[1]))
      return payload.role || null
    } catch (error) {
      console.error('Error decoding JWT token:', error)
      return null
    }
  },

  /**
   * Kiểm tra xem user có phải là Premium không
   */
  isPremiumUser(): boolean {
    const role = this.getUserRoleFromToken()
    return role?.toLowerCase() === 'premium'
  },

  /**
   * Kiểm tra xem user có phải là Basic không
   */
  isBasicUser(): boolean {
    const role = this.getUserRoleFromToken()
    return role?.toLowerCase() === 'basic'
  },

  /**
   * Clear authorization cache (for testing/debugging)
   */
  clearCache() {
    console.log('🗑️ Authorization cache cleared');
  }
}