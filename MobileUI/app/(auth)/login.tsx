import React, { useState } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  ScrollView,
  Alert
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';

// Components
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

// Hooks and services
import { authService, LoginRequest } from '@/src/api/authService';
import { currentColors } from '@/constants/Colors';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{email?: string; password?: string}>({});
  const { login } = useAuth();
  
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
  
// Test API endpoint directly
  const testApiDirectly = async () => {
    console.log('Testing API directly...');
    
    try {
      const testCredentials = {
        email: 'binhlop12b3@gmail.com',
        password: '123456'
      };
      
      console.log('Sending credentials:', testCredentials);
      
      const response = await fetch('https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(testCredentials)
      });
      
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);
      
      const responseText = await response.text();
      console.log('Response body:', responseText);
      
      try {
        const responseJson = JSON.parse(responseText);
        console.log('Parsed response:', responseJson);
      } catch (e) {
        console.log('Failed to parse JSON:', e);
      }
    } catch (error) {
      console.error('Direct API test error:', error);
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
          <Text style={styles.logoEmoji}>🧠</Text>
          <Text style={[styles.appName, { color: currentColors.primary }]}>
            MicroNotes
          </Text>
        </View>
        
        <Text style={[styles.title, { color: currentColors.foreground }]}>
          Welcome Back
        </Text>
        <Text style={[styles.subtitle, { color: currentColors.foregroundSecondary }]}>
          Sign in to continue to your notes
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
          
          <Button
            title="Test API Direct"
            onPress={testApiDirectly}
            variant="outline"
            fullWidth
            style={[styles.loginButton, { marginTop: 12 }]}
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
          <Button
            title="Continue with Google"
            variant="outline"
            leftIcon={<Ionicons name="logo-google" size={20} color={currentColors.google} />}
            style={styles.socialButton}
            onPress={() => Alert.alert('Coming Soon', 'Google login will be available soon!')}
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
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 28,
    fontWeight: '600', // Matching web font-weight
    marginBottom: 8,
    textAlign: 'center',
    lineHeight: 35, // Matching web line-height: 1.25
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 32,
    textAlign: 'center',
    lineHeight: 24, // Better line-height for readability
  },
  formContainer: {
    width: '100%',
    marginBottom: 24,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: 24,
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '500',
  },
  loginButton: {
    marginTop: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  footerText: {
    fontSize: 14,
    marginRight: 4,
    lineHeight: 22.4, // Matching web line-height: 1.6
  },
  signUpText: {
    fontSize: 14,
    fontWeight: '600',
  },
  orContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  orText: {
    marginHorizontal: 16,
    fontSize: 14,
    fontWeight: '500',
  },
  socialContainer: {
    gap: 12,
    marginBottom: 24,
  },
  socialButton: {
    marginVertical: 0,
  },
});
