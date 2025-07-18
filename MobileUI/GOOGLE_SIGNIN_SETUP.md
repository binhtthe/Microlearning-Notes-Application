# Google Sign-In Setup Guide

## Overview
This guide explains how to configure Google Sign-In for the MicroNotes mobile app.

## Prerequisites
1. Google Cloud Console account
2. Google OAuth 2.0 credentials
3. App configuration in Google Cloud

## Step 1: Google Cloud Console Setup

### 1.1 Create Google Cloud Project
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable Google+ API or Google Identity API

### 1.2 Create OAuth 2.0 Credentials
1. Navigate to "Credentials" in the API & Services section
2. Click "Create Credentials" → "OAuth 2.0 Client ID"
3. Configure for each platform:

#### For Android:
- Application type: Android
- Package name: `com.micronotes.app` (or your app's package name)
- SHA-1 certificate fingerprint: Get from your keystore

#### For iOS:
- Application type: iOS
- Bundle ID: `com.micronotes.app` (or your app's bundle ID)

#### For Web (Development):
- Application type: Web application
- Authorized redirect URIs: `http://localhost:19006/auth/google/callback`

## Step 2: Update Configuration

### 2.1 Update Google Config
Edit `src/config/google.ts`:

```typescript
export const GOOGLE_CONFIG = {
  iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
  androidClientId: 'YOUR_ANDROID_CLIENT_ID.apps.googleusercontent.com',
  webClientId: 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com',
  
  scopes: ['openid', 'profile', 'email'],
  additionalParameters: {},
  customParameters: {},
};
```

### 2.2 Update App Configuration
Edit `app.json`:

```json
{
  "expo": {
    "scheme": "com.micronotes.app",
    "android": {
      "package": "com.micronotes.app"
    },
    "ios": {
      "bundleIdentifier": "com.micronotes.app"
    }
  }
}
```

## Step 3: Install Dependencies

Run the following command to install required packages:

```bash
npm install expo-auth-session expo-crypto
```

## Step 4: Test Google Sign-In

### 4.1 Development Testing
1. Start the development server: `npm start`
2. Test on physical device (Google Sign-In doesn't work on simulator)
3. Check console logs for authentication flow

### 4.2 Production Testing
1. Build the app for production
2. Test on real devices
3. Verify backend integration

## Step 5: Backend Integration

The backend should have the `/auth/google-login` endpoint configured to:
1. Verify the Google ID token
2. Extract user information
3. Create/update user record
4. Return JWT tokens

## Troubleshooting

### Common Issues:

1. **"Invalid client" error**
   - Check that client IDs match your Google Cloud configuration
   - Verify package name/bundle ID matches

2. **"Redirect URI mismatch"**
   - Ensure redirect URIs in Google Cloud match your app configuration
   - Check app scheme configuration

3. **"Token verification failed"**
   - Verify that backend has correct Google client configuration
   - Check that ID token is being sent correctly

4. **"Sign-in cancelled"**
   - This is normal when user cancels the flow
   - Don't show error messages for cancellation

### Debug Steps:
1. Check console logs for detailed error messages
2. Verify Google Cloud Console configuration
3. Test with different Google accounts
4. Check network connectivity

## Security Considerations

1. **Client ID Security**: Client IDs are not secret for mobile apps
2. **Token Validation**: Always validate tokens on the backend
3. **HTTPS Only**: Use HTTPS in production
4. **Token Expiry**: Handle token expiration gracefully

## Testing Checklist

- [ ] Google authentication flow works
- [ ] User can cancel sign-in without errors
- [ ] Backend receives and validates ID token
- [ ] User data is extracted correctly
- [ ] JWT tokens are returned properly
- [ ] App navigates to main screen after successful login
- [ ] Error handling works for various scenarios

## Notes

- Google Sign-In requires physical device testing
- Expo Go may have limitations, consider using development builds
- Test on both Android and iOS platforms
- Verify that all required scopes are requested