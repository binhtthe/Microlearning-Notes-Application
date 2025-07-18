/**
 * Google Sign-In Service
 * 
 * This service handles Google OAuth authentication for mobile app
 */

import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { GOOGLE_OAUTH_ENDPOINTS, getCurrentGoogleConfig } from '../../config/google';

export interface GoogleUser {
  id: string;
  email: string;
  name: string;
  given_name: string;
  family_name: string;
  picture?: string;
  locale?: string;
}

export interface GoogleSignInResult {
  success: boolean;
  user?: GoogleUser;
  idToken?: string;
  accessToken?: string;
  error?: string;
}

/**
 * Google Sign-In Service Class
 */
export class GoogleSignInService {
  private static instance: GoogleSignInService;
  private config = getCurrentGoogleConfig();

  private constructor() {}

  /**
   * Get singleton instance
   */
  public static getInstance(): GoogleSignInService {
    if (!GoogleSignInService.instance) {
      GoogleSignInService.instance = new GoogleSignInService();
    }
    return GoogleSignInService.instance;
  }

  /**
   * Get the appropriate client ID for current platform
   */
  private getClientId(): string {
    switch (Platform.OS) {
      case 'ios':
        return this.config.iosClientId;
      case 'android':
        return this.config.androidClientId;
      default:
        return this.config.webClientId;
    }
  }

  /**
   * Generate code challenge for PKCE
   */
  private async generateCodeChallenge(): Promise<{ codeChallenge: string; codeVerifier: string }> {
    const codeVerifier = Crypto.randomUUID();
    const codeChallenge = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      codeVerifier,
      { encoding: Crypto.CryptoEncoding.BASE64URL }
    );
    
    return { codeChallenge, codeVerifier };
  }

  /**
   * Sign in with Google using OAuth 2.0 with PKCE
   */
  public async signIn(): Promise<GoogleSignInResult> {
    try {
      console.log('🔑 Starting Google Sign-In...');
      
      // Generate PKCE challenge
      const { codeChallenge, codeVerifier } = await generateCodeChallenge();
      
      // Configure OAuth request
      const request = new AuthSession.AuthRequest({
        clientId: this.getClientId(),
        scopes: this.config.scopes,
        responseType: AuthSession.ResponseType.Code,
        redirectUri: AuthSession.makeRedirectUri({
          scheme: 'com.micronotes.app', // Replace with your app scheme
          path: 'auth/google/callback',
        }),
        codeChallenge,
        codeChallengeMethod: AuthSession.CodeChallengeMethod.S256,
        additionalParameters: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      });

      console.log('🔑 OAuth request configured:', {
        clientId: this.getClientId(),
        redirectUri: request.redirectUri,
        scopes: this.config.scopes,
      });

      // Start OAuth flow
      const result = await request.promptAsync({
        authorizationEndpoint: GOOGLE_OAUTH_ENDPOINTS.authorizationEndpoint,
      });

      console.log('🔑 OAuth result:', result);

      if (result.type === 'success') {
        // Exchange authorization code for tokens
        const tokenResponse = await this.exchangeCodeForTokens(
          result.params.code,
          codeVerifier,
          request.redirectUri!
        );

        if (tokenResponse.success) {
          // Get user info
          const userInfo = await this.getUserInfo(tokenResponse.accessToken!);
          
          if (userInfo.success) {
            console.log('✅ Google Sign-In successful:', userInfo.user);
            return {
              success: true,
              user: userInfo.user,
              idToken: tokenResponse.idToken,
              accessToken: tokenResponse.accessToken,
            };
          } else {
            return {
              success: false,
              error: 'Failed to get user information',
            };
          }
        } else {
          return {
            success: false,
            error: tokenResponse.error || 'Token exchange failed',
          };
        }
      } else if (result.type === 'cancel') {
        return {
          success: false,
          error: 'User cancelled the sign-in process',
        };
      } else {
        return {
          success: false,
          error: 'Authentication failed',
        };
      }
    } catch (error) {
      console.error('❌ Google Sign-In error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * Exchange authorization code for access and ID tokens
   */
  private async exchangeCodeForTokens(
    code: string,
    codeVerifier: string,
    redirectUri: string
  ): Promise<{
    success: boolean;
    accessToken?: string;
    idToken?: string;
    error?: string;
  }> {
    try {
      console.log('🔄 Exchanging code for tokens...');
      
      const tokenRequest = {
        client_id: this.getClientId(),
        code,
        code_verifier: codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      };

      const response = await fetch(GOOGLE_OAUTH_ENDPOINTS.tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: Object.entries(tokenRequest)
          .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
          .join('&'),
      });

      const tokenData = await response.json();
      
      if (response.ok) {
        console.log('✅ Token exchange successful');
        return {
          success: true,
          accessToken: tokenData.access_token,
          idToken: tokenData.id_token,
        };
      } else {
        console.error('❌ Token exchange failed:', tokenData);
        return {
          success: false,
          error: tokenData.error_description || 'Token exchange failed',
        };
      }
    } catch (error) {
      console.error('❌ Token exchange error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Token exchange failed',
      };
    }
  }

  /**
   * Get user information from Google API
   */
  private async getUserInfo(accessToken: string): Promise<{
    success: boolean;
    user?: GoogleUser;
    error?: string;
  }> {
    try {
      console.log('👤 Getting user info...');
      
      const response = await fetch(
        `${GOOGLE_OAUTH_ENDPOINTS.userInfoEndpoint}?access_token=${accessToken}`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      if (response.ok) {
        const userInfo = await response.json();
        console.log('✅ User info retrieved:', userInfo);
        
        return {
          success: true,
          user: {
            id: userInfo.id,
            email: userInfo.email,
            name: userInfo.name,
            given_name: userInfo.given_name,
            family_name: userInfo.family_name,
            picture: userInfo.picture,
            locale: userInfo.locale,
          },
        };
      } else {
        console.error('❌ Failed to get user info:', await response.text());
        return {
          success: false,
          error: 'Failed to get user information',
        };
      }
    } catch (error) {
      console.error('❌ User info error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get user info',
      };
    }
  }

  /**
   * Sign out (revoke tokens)
   */
  public async signOut(accessToken?: string): Promise<boolean> {
    try {
      if (accessToken) {
        console.log('🚪 Revoking Google tokens...');
        
        const response = await fetch(
          `${GOOGLE_OAUTH_ENDPOINTS.revocationEndpoint}?token=${accessToken}`,
          { method: 'POST' }
        );

        if (response.ok) {
          console.log('✅ Google tokens revoked successfully');
          return true;
        } else {
          console.warn('⚠️ Failed to revoke Google tokens, but continuing with local logout');
        }
      }
      
      return true;
    } catch (error) {
      console.error('❌ Google sign-out error:', error);
      return false;
    }
  }
}

// Export singleton instance
export const googleSignInService = GoogleSignInService.getInstance();

// Helper function for PKCE code challenge generation
async function generateCodeChallenge(): Promise<{ codeChallenge: string; codeVerifier: string }> {
  const codeVerifier = Crypto.randomUUID();
  const codeChallenge = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    codeVerifier,
    { encoding: Crypto.CryptoEncoding.BASE64URL }
  );
  
  return { codeChallenge, codeVerifier };
}