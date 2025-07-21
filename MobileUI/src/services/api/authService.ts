/**
 * Authentication Service
 * 
 * This file provides authentication-related API endpoints and functionality.
 */

import { api } from './client';

// Response types - Updated to match backend API
export interface LoginResponse {
  token: string;
  refreshToken: string;
  role: string;
  message: string;
}

// JWT Payload interface - represents decoded JWT token structure
export interface JWTPayload {
  sub: string;          // User ID (standard JWT subject)
  userid: string;       // User ID (custom claim)
  email: string;        // User email
  firstname: string;    // User first name
  lastname: string;     // User last name
  role: string;         // User role
  iat?: number;         // Issued at
  exp?: number;         // Expires at
}

export interface RegisterResponse {
  message: string;
  // Backend register returns verification message, not immediate token
}

// Request types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  token: string;
  message: string;
}

export interface GoogleLoginResponse {
  token: string;
  refreshToken: string;
  role: string;
  message: string;
}

/**
 * Authentication service with methods for login, registration, etc.
 */
export const authService = {
  /**
   * Log in a user with email and password
   * 
   * @param credentials - User login credentials
   * @returns Promise with login response data
   */
  login: (credentials: LoginRequest) => 
    api.post<LoginResponse>('/auth/login', credentials),
  
  /**
   * Register a new user
   * 
   * @param userData - New user registration data
   * @returns Promise with registration response data
   */
  register: (userData: RegisterRequest) => 
    api.post<RegisterResponse>('/auth/register', userData),
  
  /**
   * Log out the current user
   * 
   * @returns Promise with logout response
   */
  logout: () => 
    api.post('/auth/logout', {}),
  
  /**
   * Check if the current authentication token is valid
   * 
   * @returns Promise with validation response
   */
  validateToken: () => 
    api.get('/auth/validate'),
  
  /**
   * Check if an email already exists in the system
   * 
   * @param email - Email to check
   * @returns Promise with email check response
   */
  checkEmailExists: (email: string) => 
    api.post<{ exists: boolean; message: string }>('/auth/check-email', { email }),

  /**
   * Refresh the authentication token using a refresh token
   * 
   * @param refreshToken - The refresh token
   * @returns Promise with new token
   */
  refreshToken: (refreshToken: string) => 
    api.post<RefreshTokenResponse>('/auth/refresh', { refreshToken }),

  /**
   * Sign in with Google using ID token
   * 
   * @param idToken - Google ID token
   * @returns Promise with login response
   */
  googleLogin: (idToken: string) => 
    api.post<GoogleLoginResponse>('/auth/google-login', { credential: idToken }),

  /**
   * Change the user's password
   * 
   * @param oldPassword - Current password
   * @param newPassword - New password
   * @returns Promise with password change response
   */
  changePassword: (oldPassword: string, newPassword: string) => 
    api.put<{ message: string }>('/auth/password-change', { oldPassword, newPassword }),
};
