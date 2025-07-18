/**
 * Google OAuth Configuration
 * 
 * This file contains configuration for Google Sign-In authentication
 */

// Google OAuth Client Configuration
export const GOOGLE_CONFIG = {
  // Replace with your actual Google OAuth client IDs
  iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
  androidClientId: 'YOUR_ANDROID_CLIENT_ID.apps.googleusercontent.com',
  webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com',
  
  // OAuth scopes we need
  scopes: ['openid', 'profile', 'email'],
  
  // Additional configuration
  additionalParameters: {},
  customParameters: {},
};

// OAuth endpoints
export const GOOGLE_OAUTH_ENDPOINTS = {
  authorizationEndpoint: 'https://accounts.google.com/oauth/authorize',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
  userInfoEndpoint: 'https://www.googleapis.com/oauth2/v1/userinfo',
};

// Development/Test configuration
export const GOOGLE_CONFIG_DEV = {
  ...GOOGLE_CONFIG,
  // You can override settings for development here
};

// Production configuration
export const GOOGLE_CONFIG_PROD = {
  ...GOOGLE_CONFIG,
  // Production-specific settings
};

// Export the appropriate config based on environment
export const getCurrentGoogleConfig = () => {
  // In a real app, you'd check process.env.NODE_ENV or __DEV__
  return __DEV__ ? GOOGLE_CONFIG_DEV : GOOGLE_CONFIG_PROD;
};