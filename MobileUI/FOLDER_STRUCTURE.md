# MobileUI Folder Structure

This document outlines the organized folder structure for the MobileUI React Native application, following best practices for scalability and maintainability.

## App Structure

```
MobileUI/
├── app/                          # Expo Router app directory
│   ├── (auth)/                   # Authentication flow
│   │   ├── _layout.tsx          # Auth layout wrapper
│   │   ├── login.tsx            # Login screen
│   │   ├── register.tsx         # Registration screen
│   │   ├── forgot-password.tsx  # Password reset screen
│   │   └── verify.tsx           # Email verification screen
│   │
│   ├── (tabs)/                   # Main app tabs
│   │   ├── _layout.tsx          # Tab layout with bottom navigation
│   │   ├── index.tsx            # Home/Dashboard tab
│   │   ├── notes.tsx            # Notes list tab
│   │   ├── review.tsx           # Review system tab
│   │   ├── knowledge.tsx        # Knowledge graph tab
│   │   └── profile.tsx          # User profile tab
│   │
│   ├── (notes)/                  # Note-related screens
│   │   ├── _layout.tsx          # Notes layout wrapper
│   │   ├── create.tsx           # Create new note
│   │   ├── [noteId].tsx         # Note details view
│   │   └── edit/                # Edit note pages
│   │       └── [noteId].tsx     # Edit specific note
│   │
│   ├── (review)/                 # Review-related screens
│   │   ├── _layout.tsx          # Review layout wrapper
│   │   ├── session.tsx          # Review session screen
│   │   └── results.tsx          # Review results screen
│   │
│   ├── (profile)/                # Profile-related screens
│   │   ├── _layout.tsx          # Profile layout wrapper
│   │   ├── settings.tsx         # User settings
│   │   ├── subscription.tsx     # Subscription management
│   │   └── edit.tsx             # Edit profile
│   │
│   ├── (modals)/                 # Modal screens
│   │   └── ...                  # Modal components
│   │
│   ├── _layout.tsx              # Root layout
│   ├── index.tsx                # App entry point
│   └── +not-found.tsx           # 404 page
│
├── src/                          # Source code
│   ├── api/                     # API layer
│   │   ├── client.ts            # HTTP client configuration
│   │   ├── authService.ts       # Authentication API calls
│   │   ├── authMiddleware.ts    # Auth token middleware
│   │   ├── notesService.ts      # Notes API calls
│   │   └── index.ts             # API exports
│   │
│   ├── context/                 # React Context providers
│   │   └── AuthContext.tsx      # Authentication context
│   │
│   ├── hooks/                   # Custom React hooks
│   │   ├── useThemeColor.ts     # Theme color hook
│   │   └── ...                  # Other custom hooks
│   │
│   └── theme/                   # Theme configuration
│       └── ...                  # Theme files
│
├── components/                   # Reusable UI components
│   ├── ui/                      # Basic UI components
│   │   ├── Button.tsx           # Button component
│   │   ├── Input.tsx            # Input component
│   │   └── ...                  # Other UI components
│   │
│   └── ...                      # Feature-specific components
│
├── constants/                    # App constants
│   └── Colors.ts                # Color definitions
│
├── assets/                       # Static assets
│   ├── images/                  # Image files
│   └── fonts/                   # Font files
│
└── ...                          # Other config files
```

## Routing Structure

### Authentication Flow (`/(auth)/`)
- **Purpose**: Handles user authentication and onboarding
- **Screens**: Login, Register, Forgot Password, Email Verification
- **Layout**: No header, full-screen auth experience
- **Navigation**: Stack navigation within auth flow

### Main App (`/(tabs)/`)
- **Purpose**: Core app functionality with bottom tab navigation
- **Screens**: Home, Notes, Review, Knowledge, Profile
- **Layout**: Bottom tab navigation
- **Navigation**: Tab-based navigation

### Notes Feature (`/(notes)/`)
- **Purpose**: Note management and editing
- **Screens**: Create note, Note details, Edit note
- **Layout**: Stack navigation with headers
- **Navigation**: Modal and push navigation

### Review Feature (`/(review)/`)
- **Purpose**: Spaced repetition review system
- **Screens**: Review session, Review results
- **Layout**: Full-screen modal for sessions
- **Navigation**: Modal presentation

### Profile Feature (`/(profile)/`)
- **Purpose**: User profile and app settings
- **Screens**: Settings, Subscription, Edit profile
- **Layout**: Stack navigation with headers
- **Navigation**: Push navigation

## Key Features

### 1. **Organized Authentication**
- Separate auth flow with dedicated layout
- Integrated with backend AWS Lambda API
- Secure token storage using Expo SecureStore
- Proper error handling and validation

### 2. **Feature-Based Organization**
- Each feature has its own route group (notes, review, profile)
- Clear separation between main tabs and feature-specific screens
- Modal presentations for create/edit flows

### 3. **Backend Integration**
- Updated API client to use AWS Lambda endpoint
- Proper response type matching with backend
- Authentication middleware for protected routes
- Error handling and loading states

### 4. **Type Safety**
- TypeScript interfaces for API responses
- Proper typing for navigation parameters
- Type-safe context and hooks

## Navigation Examples

```typescript
// Navigate to login
router.push('/(auth)/login');

// Navigate to note details
router.push(`/(notes)/${noteId}`);

// Navigate to create note (modal)
router.push('/(notes)/create');

// Navigate to review session
router.push('/(review)/session');

// Navigate to settings
router.push('/(profile)/settings');

// Navigate to main app after login
router.replace('/(tabs)');
```

## Backend Integration

The mobile app is now integrated with the AWS Lambda backend:

- **API Endpoint**: `https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com`
- **Authentication**: JWT tokens with refresh token support
- **Response Format**: Matches backend API response structure
- **Error Handling**: Proper error messages and status codes

## Best Practices

1. **Folder Organization**: Group related screens and components
2. **Type Safety**: Use TypeScript for all components and API calls
3. **Error Handling**: Implement proper error boundaries and user feedback
4. **Performance**: Use lazy loading and proper state management
5. **Security**: Secure token storage and proper authentication flows

This structure provides a solid foundation for scaling the mobile application while maintaining code organization and developer experience.

---

# Recent Cleanup Summary (Latest Changes)

## **✅ Duplicate File Cleanup Completed**

### **1. Removed Duplicate Authentication Files**
- **Issue**: There were duplicate authentication files at both root level and in `(auth)/` directory
- **Solution**: Moved duplicates to `app/deleted_duplicates/` folder for safekeeping
- **Files affected**:
  - `app/login.tsx` → `app/deleted_duplicates/login.tsx`
  - `app/register.tsx` → `app/deleted_duplicates/register.tsx`
  - `app/forgot-password.tsx` → `app/deleted_duplicates/forgot-password.tsx`

### **2. Authentication Files Kept**
The files in `(auth)/` directory were kept as they are more updated with:
- ✅ Backend API integration
- ✅ Email verification flow
- ✅ Refresh token handling
- ✅ Better error handling
- ✅ Proper navigation paths

### **3. Updated Routing Structure**

**Updated `app/_layout.tsx`:**
- ❌ Removed legacy route references for duplicate auth files
- ✅ Cleaned up `initialRouteName` to use "index"
- ✅ Simplified stack configuration
- ✅ Removed outdated route entries

**Updated `app/index.tsx`:**
- ✅ Added authentication state checking
- ✅ Proper loading state with spinner
- ✅ Automatic redirection based on auth status:
  - If authenticated → redirect to `/(tabs)`
  - If not authenticated → redirect to `/(auth)/login`

### **4. Login as First Screen Setup ✅**

The app is now properly configured so that:
1. **First Launch**: Shows loading spinner while checking auth state
2. **Not Logged In**: Automatically redirects to `/(auth)/login`
3. **Already Logged In**: Automatically redirects to `/(tabs)` (main app)

### **5. Authentication Flow**

The authentication flow is handled by `AuthContext` which:
- ✅ Checks for stored tokens on app startup
- ✅ Manages authentication state globally
- ✅ Handles automatic redirects
- ✅ Provides login/logout functions to all components

## **Current Structure After Cleanup**

```
app/
├── (auth)/                     ✅ ACTIVE AUTH SCREENS
│   ├── login.tsx              ✅ Primary login screen
│   ├── register.tsx           ✅ Primary registration screen
│   ├── forgot-password.tsx    ✅ Primary forgot password screen
│   ├── verify.tsx             ✅ Email verification screen
│   └── _layout.tsx            ✅ Auth stack layout
├── (tabs)/                     ✅ Main app screens
├── (notes)/                    ✅ Note-specific screens
├── (modals)/                   ✅ Modal screens
├── index.tsx                   ✅ Updated root with auth checking
├── _layout.tsx                 ✅ Updated main layout
└── deleted_duplicates/         📁 Backup of removed duplicates
    ├── login.tsx
    ├── register.tsx
    └── forgot-password.tsx
```

## **Empty Directory Notes**

- `(pages)/notes/` directory is empty and can be safely removed if not needed
- All necessary functionality is now properly organized in the correct directories

## **Testing Checklist**

To verify the setup works correctly:
1. ✅ **Clean Install**: Delete app data/cache and restart
2. ✅ **First Screen**: Should show login screen immediately
3. ✅ **After Login**: Should redirect to main app tabs
4. ✅ **After Logout**: Should redirect back to login
5. ✅ **No Duplicate Routes**: Verify no routing conflicts

## **Summary**

- 🧹 **Cleaned up**: 3 duplicate authentication files
- 🔧 **Updated**: 2 core routing files
- 📁 **Organized**: Moved duplicates to backup folder
- ✅ **Configured**: Login as first screen
- 🔒 **Maintained**: All authentication functionality
- 🚀 **Ready**: App is now properly structured for development

The mobile app is now clean, properly structured, and configured to show the login screen first when users launch the application.1.amazonaws.com`
- **Authentication**: JWT tokens with refresh token support
- **Response Format**: Matches backend API response structure
- **Error Handling**: Proper error messages and status codes

## Best Practices

1. **Folder Organization**: Group related screens and components
2. **Type Safety**: Use TypeScript for all components and API calls
3. **Error Handling**: Implement proper error boundaries and user feedback
4. **Performance**: Use lazy loading and proper state management
5. **Security**: Secure token storage and proper authentication flows

This structure provides a solid foundation for scaling the mobile application while maintaining code organization and developer experience.
