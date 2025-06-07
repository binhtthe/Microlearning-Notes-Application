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

// Components
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

// Hooks and services
import { authService, RegisterRequest } from '@/src/api/authService';
import { currentColors } from '@/constants/Colors';

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  
  // Test API endpoint directly
  const testRegisterDirectly = async () => {
    console.log('Testing Register API directly...');
    
    try {
      const testData = {
        firstName: 'Test',
        lastName: 'User',
        email: 'testuser' + Date.now() + '@example.com',
        password: '123456'
      };
      
      console.log('Sending registration data:', testData);
      
      const response = await fetch('https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(testData)
      });
      
      console.log('Response status:', response.status);
      
      const responseText = await response.text();
      console.log('Response body:', responseText);
      
      try {
        const responseJson = JSON.parse(responseText);
        console.log('Parsed response:', responseJson);
        Alert.alert('API Test Result', JSON.stringify(responseJson, null, 2));
      } catch (e) {
        console.log('Failed to parse JSON:', e);
        Alert.alert('API Test Result', responseText);
      }
    } catch (error) {
      console.error('Direct API test error:', error);
      Alert.alert('API Test Error', error.message);
    }
  };
  
  // Validate form inputs
  const validateForm = () => {
    const newErrors: {
      firstName?: string;
      lastName?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
    } = {};
    let isValid = true;
    
    // First name validation
    if (!firstName) {
      newErrors.firstName = 'First name is required';
      isValid = false;
    } else if (firstName.length < 2) {
      newErrors.firstName = 'First name must be at least 2 characters';
      isValid = false;
    }
    
    // Last name validation
    if (!lastName) {
      newErrors.lastName = 'Last name is required';
      isValid = false;
    } else if (lastName.length < 2) {
      newErrors.lastName = 'Last name must be at least 2 characters';
      isValid = false;
    }
    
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
    
    // Confirm password validation
    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
      isValid = false;
    } else if (confirmPassword !== password) {
      newErrors.confirmPassword = 'Passwords do not match';
      isValid = false;
    }
    
    setErrors(newErrors);
    return isValid;
  };
  
  // Handle registration - Updated to work with backend API
  const handleRegister = async () => {
    if (!validateForm()) return;
    
    setIsLoading(true);
    
    try {
      const userData: RegisterRequest = { firstName, lastName, email, password };
      console.log('Attempting registration with:', { 
        firstName: userData.firstName, 
        lastName: userData.lastName, 
        email: userData.email, 
        passwordLength: userData.password.length 
      });
      
      const response = await authService.register(userData);
      console.log('Registration response:', response);
      
      if (response.error) {
        console.error('Registration failed with error:', response.error);
        Alert.alert('Registration Failed', response.error.message || 'Please check your information and try again.');
      } else if (response.data) {
        console.log('Registration successful, received data:', response.data);
        // Registration successful, show message and navigate to verification
        Alert.alert(
          'Registration Successful',
          response.data.message || 'Please check your email for verification code.',
          [
            {
              text: 'OK',
              onPress: () => router.push(`/(auth)/verify?email=${email}`)
            }
          ]
        );
      } else {
        console.error('Unexpected response format:', response);
        Alert.alert('Registration Failed', 'Unexpected response from server. Please try again.');
      }
    } catch (error) {
      console.error('Registration error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };
  
  // Navigate back to login screen
  const navigateToLogin = () => {
    router.back();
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
        <TouchableOpacity 
          style={styles.backButton}
          onPress={navigateToLogin}
        >
          <Ionicons name="arrow-back" size={24} color={currentColors.foreground} />
        </TouchableOpacity>
        
        <View style={styles.logoContainer}>
          <Text style={styles.logoEmoji}>🧠</Text>
          <Text style={[styles.appName, { color: currentColors.primary }]}>
            MicroNotes
          </Text>
        </View>
        
        <Text style={[styles.title, { color: currentColors.foreground }]}>
          Create Account
        </Text>
        <Text style={[styles.subtitle, { color: currentColors.foregroundSecondary }]}>
          Sign up to start taking notes
        </Text>
        
        <View style={styles.formContainer}>
          <Input
            label="First Name"
            placeholder="Enter your first name"
            value={firstName}
            onChangeText={setFirstName}
            autoCapitalize="words"
            error={errors.firstName}
            leftIcon={<Ionicons name="person-outline" size={20} color={currentColors.primary} />}
          />
          
          <Input
            label="Last Name"
            placeholder="Enter your last name"
            value={lastName}
            onChangeText={setLastName}
            autoCapitalize="words"
            error={errors.lastName}
            leftIcon={<Ionicons name="person-outline" size={20} color={currentColors.primary} />}
          />
          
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
            placeholder="Create a password"
            value={password}
            onChangeText={setPassword}
            isPassword
            error={errors.password}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={currentColors.primary} />}
          />
          
          <Input
            label="Confirm Password"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            isPassword
            error={errors.confirmPassword}
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={currentColors.primary} />}
          />
          
          <Button
            title="Sign Up"
            onPress={handleRegister}
            isLoading={isLoading}
            fullWidth
            size="large"
            style={styles.registerButton}
          />
          
          <Button
            title="Test Register API"
            onPress={testRegisterDirectly}
            variant="outline"
            fullWidth
            style={[styles.registerButton, { marginTop: 12 }]}
          />
        </View>
        
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: currentColors.foregroundSecondary }]}>
            Already have an account?
          </Text>
          <TouchableOpacity onPress={navigateToLogin}>
            <Text style={[styles.signInText, { color: currentColors.primary }]}>
              Sign In
            </Text>
          </TouchableOpacity>
        </View>
        
        <View style={styles.termsContainer}>
          <Text style={[styles.termsText, { color: currentColors.muted }]}>
            By signing up, you agree to our{' '}
            <Text style={{ color: currentColors.primary }}>Terms of Service</Text>
            {' '}and{' '}
            <Text style={{ color: currentColors.primary }}>Privacy Policy</Text>
          </Text>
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
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 40,
    left: 24,
    zIndex: 10,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 24,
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
  registerButton: {
    marginTop: 16,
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
  signInText: {
    fontSize: 14,
    fontWeight: '600',
  },
  termsContainer: {
    marginTop: 24,
    marginBottom: 16,
  },
  termsText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
});
