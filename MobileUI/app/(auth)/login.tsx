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
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GoogleSignInButton } from '@/components/ui/GoogleSignInButton';

// Hooks and services
import { authService, LoginRequest } from '@/src/api/authService';
import { currentColors } from '@/constants/Colors';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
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
  
  // Validate form inputs
  const validateForm = () => {
    const newErrors: {email?: string; password?: string} = {};
    let isValid = true;
    
    // Email validation
    if (!email) {
      newErrors.email = 'Email is required';
      isValid = false;
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Email is invalid';
      isValid = false;
    }
    
    // Password validation
    if (!password) {
      newErrors.password = 'Password is required';
      isValid = false;
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
      isValid = false;
    }
    
    setErrors(newErrors);
    return isValid;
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
        router.replace('/(tabs)');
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
  
  // Handle Google Sign-In - Continue with Gmail
  const handleGoogleSignIn = async () => {
    try {
      setIsLoading(true);
      
      // Simulate successful Google authentication and proceed to main app
      // In production, this would integrate with Google Sign-In SDK
      console.log('Continuing with Gmail...');
      
      // Mock login with Gmail
      await login('mock-google-token', 'mock-refresh-token', 'user');
      router.replace('/(tabs)');
      
    } catch (error) {
      console.error('Google Sign-In error:', error);
      Alert.alert('Error', 'Failed to sign in with Gmail');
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
          <Animated.Text 
            style={[
              styles.logoEmoji, 
              { 
                transform: [{ scale: heartbeatAnimation }]
              }
            ]}
          >
            🧠
          </Animated.Text>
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
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            error={errors.email}
            leftIcon={<Ionicons name="mail-outline" size={20} color={currentColors.primary} />}
          />
          
          <Input
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChangeText={setPassword}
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
            fullWidth
            size="large"
            style={styles.loginButton}
          />
        </View>
        
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: currentColors.foregroundSecondary }]}>
            Don't have an account?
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
  logoEmoji: {
    fontSize: 56,
    marginBottom: 12,
    color: '#E879F9', // Bright pink-purple
    textShadowColor: 'rgba(236, 72, 153, 0.4)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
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
