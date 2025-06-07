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
};
