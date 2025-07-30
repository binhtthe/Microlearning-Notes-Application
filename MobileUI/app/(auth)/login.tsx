import React, { useState, useEffect } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  ScrollView,
  Alert,
  Animated
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';

// Components
import { Button, Input, GoogleSignInButton } from '@/src/components/shared/ui';

// Hooks and services
import { authService, LoginRequest } from '@/src/services/api/authService';
import { googleSignInService } from '@/src/services/auth/googleSignIn';
import { currentColors } from '@/src/constants';

// Validation utilities
const validTLDs = [
  'com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'co', 'io', 'ai',
  'us', 'uk', 'ca', 'au', 'de', 'fr', 'jp', 'cn', 'in', 'br', 'mx',
  'info', 'biz', 'name', 'pro', 'museum', 'coop', 'aero', 'jobs',
  'mobi', 'travel', 'tel', 'asia', 'cat', 'post', 'xxx', 'arpa',
  'vn', 'sg', 'my', 'th', 'ph', 'id', 'kr', 'tw', 'hk', 'mo'
];

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isEmailChecking, setIsEmailChecking] = useState(false);
  const [errors, setErrors] = useState<{email?: string; password?: string}>({});
  const { login } = useAuth();
  
  // Animation for brain emoji heartbeat effect
  const heartbeatAnimation = new Animated.Value(1);
  
  useEffect(() => {
    const heartbeat = () => {
      Animated.sequence([
        Animated.timing(heartbeatAnimation, {
          toValue: 1.2,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(heartbeatAnimation, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setTimeout(heartbeat, 2000); // Wait 2 seconds before next heartbeat
      });
    };
    
    heartbeat();
  }, []);
  
  // Enhanced email validation matching web frontend
  const validateEmail = (email: string): string | null => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    
    if (!email) return "Email is required";
    if (email.length > 254) return "Email address is too long";
    if (!emailRegex.test(email)) return "Please enter a valid email address";
    
    // Check TLD validity
    const domain = email.split('@')[1];
    if (domain) {
      const tld = domain.split('.').pop()?.toLowerCase();
      if (tld && !validTLDs.includes(tld)) {
        return "Please enter an email with a valid domain";
      }
    }
    
    return null;
  };

  // Enhanced password validation matching web frontend
  const validatePassword = (password: string): string | null => {
    if (!password) return "Password is required";
    if (password.length < 8) return "Password must be at least 8 characters long";
    if (password.length > 128) return "Password is too long";
    return null;
  };

  // Validate form inputs
  const validateForm = () => {
    const newErrors: {email?: string; password?: string} = {};
    let isValid = true;
    
    // Email validation
    const emailError = validateEmail(email);
    if (emailError) {
      newErrors.email = emailError;
      isValid = false;
    }
    
    // Password validation
    const passwordError = validatePassword(password);
    if (passwordError) {
      newErrors.password = passwordError;
      isValid = false;
    }
    
    setErrors(newErrors);
    return isValid;
  };

  // Check if email exists (matching web frontend)
  const checkEmailExists = async (emailToCheck: string) => {
    if (!emailToCheck || validateEmail(emailToCheck)) return;

    try {
      setIsEmailChecking(true);
      const response = await authService.checkEmailExists(emailToCheck);
      
      if (response.error) {
        // Don't show error for email check failure, let user proceed
        console.log('Email check error:', response.error);
      } else if (response.data) {
        if (!response.data.exists) {
          setErrors(prev => ({ 
            ...prev, 
            email: "No account found with this email address" 
          }));
        } else {
          // Email exists, clear error
          setErrors(prev => {
            const newErrors = { ...prev };
            delete newErrors.email;
            return newErrors;
          });
        }
      }
    } catch (error) {
      console.error('Error checking email:', error);
    } finally {
      setIsEmailChecking(false);
    }
  };
  

  
  // Handle input change with real-time validation
  const handleEmailChange = (value: string) => {
    setEmail(value);
    
    // Clear specific field error when user starts typing
    if (errors.email) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.email;
        return newErrors;
      });
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    
    // Clear specific field error when user starts typing
    if (errors.password) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.password;
        return newErrors;
      });
    }
  };

  // Handle email blur (check existence)
  const handleEmailBlur = () => {
    const emailError = validateEmail(email);
    if (emailError) {
      setErrors(prev => ({ ...prev, email: emailError }));
    } else {
      checkEmailExists(email);
    }
  };

  // Handle password blur
  const handlePasswordBlur = () => {
    const passwordError = validatePassword(password);
    if (passwordError) {
      setErrors(prev => ({ ...prev, password: passwordError }));
    }
  };

  // Handle login - Updated to work with backend API
  const handleLogin = async () => {
    if (!validateForm()) return;
    
    setIsLoading(true);
    
    try {
      const credentials: LoginRequest = { email, password };
      console.log('Attempting login with:', { email: credentials.email, passwordLength: credentials.password.length });
      
      const response = await authService.login(credentials);
      console.log('Login response:', response);
      
      if (response.error) {
        console.error('Login failed with error:', response.error);
        Alert.alert('Login Failed', response.error.message || 'Please check your credentials and try again.');
      } else if (response.data) {
        console.log('Login successful, received data:', response.data);
        // Login successful, store tokens and navigate to the main app
        await login(response.data.token, response.data.refreshToken, response.data.role);
        console.log('Navigating to main app...');
        router.replace('/(tabs)' as any);
      } else {
        console.error('Unexpected response format:', response);
        Alert.alert('Login Failed', 'Unexpected response from server. Please try again.');
      }
    } catch (error) {
      console.error('Login error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };
  
  // Navigate to registration screen
  const navigateToRegister = () => {
    router.push('/(auth)/register');
  };
  
  // Navigate to forgot password screen
  const navigateToForgotPassword = () => {
    router.push('/(auth)/forgot-password');
  };
  
  // Handle Google Sign-In - Real implementation
  const handleGoogleSignIn = async () => {
    try {
      setIsLoading(true);
      
      console.log('🔑 Starting Google Sign-In...');
      
      // Step 1: Authenticate with Google
      const googleResult = await googleSignInService.signIn();
      
      if (!googleResult.success) {
        console.error('❌ Google Sign-In failed:', googleResult.error);
        
        // Don't show error for user cancellation
        if (googleResult.error !== 'User cancelled the sign-in process') {
          Alert.alert('Google Sign-In Failed', googleResult.error || 'Please try again.');
        }
        return;
      }
      
      if (!googleResult.idToken) {
        console.error('❌ No ID token received from Google');
        Alert.alert('Google Sign-In Failed', 'Authentication failed. Please try again.');
        return;
      }
      
      console.log('✅ Google authentication successful:', googleResult.user);
      
      // Step 2: Send Google ID token to backend
      const backendResponse = await authService.googleLogin(googleResult.idToken);
      
      if (backendResponse.error) {
        console.error('❌ Backend Google login failed:', backendResponse.error);
        Alert.alert('Login Failed', backendResponse.error.message || 'Please try again.');
        return;
      }
      
      if (!backendResponse.data) {
        console.error('❌ No data received from backend');
        Alert.alert('Login Failed', 'Authentication failed. Please try again.');
        return;
      }
      
      console.log('✅ Backend Google login successful:', backendResponse.data);
      
      // Step 3: Login with received tokens
      await login(
        backendResponse.data.token,
        backendResponse.data.refreshToken,
        backendResponse.data.role
      );
      
      console.log('✅ Google Sign-In complete, navigating to main app');
      router.replace('/(tabs)' as any);
      
    } catch (error) {
      console.error('❌ Google Sign-In error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: currentColors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <StatusBar style="auto" />
      
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoContainer}>
          <Animated.View
            style={[
              styles.logoIconContainer,
              {
                transform: [{ scale: heartbeatAnimation }]
              }
            ]}
          >
            <Ionicons
              name="book-outline"
              size={32}
              color="#3B82F6"
            />
          </Animated.View>
          <Text style={[styles.appName, { color: currentColors.primary }]}>
            MicroNotes
          </Text>
        </View>
        
        <Text style={[styles.title, { color: currentColors.foreground }]}>
          Welcome Back!
        </Text>
        <Text style={[styles.subtitle, { color: currentColors.foregroundSecondary }]}>
          Log in to your account to continue
        </Text>
        
        <View style={styles.formContainer}>
          <Input
            label="Email"
            placeholder="Enter your email"
            value={email}
            onChangeText={handleEmailChange}
            onBlur={handleEmailBlur}
            autoCapitalize="none"
            keyboardType="email-address"
            error={errors.email}
            leftIcon={<Ionicons name="mail-outline" size={20} color={currentColors.primary} />}
            rightIcon={isEmailChecking ? 
              <Ionicons name="time-outline" size={20} color={currentColors.muted} /> : 
              undefined
            }
          />
          
          <Input
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChangeText={handlePasswordChange}
            onBlur={handlePasswordBlur}
            isPassword
            error={errors.password}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={currentColors.primary} />}
          />
          
          <TouchableOpacity 
            style={styles.forgotPassword}
            onPress={navigateToForgotPassword}
          >
            <Text style={[styles.forgotPasswordText, { color: currentColors.primary }]}>
              Forgot Password?
            </Text>
          </TouchableOpacity>
          
          <Button
            title="Sign In"
            onPress={handleLogin}
            isLoading={isLoading}
            disabled={isLoading || Object.keys(errors).length > 0}
            fullWidth
            size="large"
            style={styles.loginButton}
          />
        </View>
        
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: currentColors.foregroundSecondary }]}>
            Don&apos;t have an account?
          </Text>
          <TouchableOpacity onPress={navigateToRegister}>
            <Text style={[styles.signUpText, { color: currentColors.primary }]}>
              Sign Up
            </Text>
          </TouchableOpacity>
        </View>
        
        <View style={styles.orContainer}>
          <View style={[styles.divider, { backgroundColor: currentColors.border }]} />
          <Text style={[styles.orText, { color: currentColors.muted }]}>OR</Text>
          <View style={[styles.divider, { backgroundColor: currentColors.border }]} />
        </View>
        
        <View style={styles.socialContainer}>
          <GoogleSignInButton 
            onPress={handleGoogleSignIn}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 40 : 30,
    justifyContent: 'center',
    minHeight: '100%',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoIconContainer: {
    backgroundColor: '#DBEAFE', // Light blue background
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontSize: 26,
    fontWeight: 'bold',
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: '700', // Bolder to match web design
    marginBottom: 6,
    textAlign: 'center',
    lineHeight: 36,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 28,
    textAlign: 'center',
    lineHeight: 24,
    opacity: 0.7,
  },
  formContainer: {
    width: '100%',
    marginBottom: 20,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: 28,
    marginTop: 8,
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '500',
  },
  loginButton: {
    marginTop: 8,
    shadowColor: currentColors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
    marginBottom: 4,
  },
  footerText: {
    fontSize: 14,
    marginRight: 4,
    lineHeight: 22.4,
  },
  signUpText: {
    fontSize: 14,
    fontWeight: '600',
  },
  orContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  orText: {
    marginHorizontal: 16,
    fontSize: 14,
    fontWeight: '500',
    backgroundColor: currentColors.background,
    paddingHorizontal: 8,
  },
  socialContainer: {
    marginBottom: 12,
  },
});
