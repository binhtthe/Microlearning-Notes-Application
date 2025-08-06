import { API_URL } from '@/API/URIB'
import { getAuthHeaders, getCurrentUserId } from '@/utils/auth'

export interface UserLimits {
  maxNotes: number
  isUnlimited: boolean
  currentNoteCount: number
  remainingNotes: number
  userRole: string
}

export interface AuthorizationResponse {
  canCreate: boolean
  message: string
  limits?: UserLimits
}

export const authorizationService = {
  /**
   * Kiểm tra xem user có thể tạo note mới không
   */
  async canCreateNote(): Promise<AuthorizationResponse> {
    try {
      const userId = getCurrentUserId()
      
      if (!userId) {
        return {
          canCreate: false,
          message: "Please log in to create notes"
        }
      }

      const response = await fetch(`${API_URL}/notes/authorization/check-create`, {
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
        return {
          canCreate: false,
          message: apiResponse.message || "Failed to check authorization"
        }
      }

      return {
        canCreate: apiResponse.data.canCreate,
        message: apiResponse.data.message,
        limits: apiResponse.data.limits
      }
    } catch (error) {
      console.error('Error checking authorization:', error)
      return {
        canCreate: false,
        message: "Failed to check authorization. Please try again."
      }
    }
  },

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
  }
} 