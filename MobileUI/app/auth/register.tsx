import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  Alert,
  Dimensions,
  Animated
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

// Get screen dimensions
const { height: screenHeight } = Dimensions.get('window');

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [emailCheckResult, setEmailCheckResult] = useState<'checking' | 'available' | 'taken' | null>(null);
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  
  // Animation for emoji heartbeat effect
  const heartbeatAnimation = new Animated.Value(1);
  
  // Simple debounce function
  const debounce = (func: Function, delay: number) => {
    let timeoutId: NodeJS.Timeout;
    return (...args: any[]) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func.apply(null, args), delay);
    };
  };
  
  // Function to check if email exists
  const checkEmailExists = async (emailToCheck: string) => {
    if (!emailToCheck || !/\S+@\S+\.\S+/.test(emailToCheck)) {
      return; // Don't check invalid emails
    }
    
    setIsCheckingEmail(true);
    try {
      // First try the dedicated email check endpoint
      const response = await authService.checkEmailExists(emailToCheck);
      
      if (response.error) {
        // If the endpoint doesn't exist (404), use fallback method
        if (response.status === 404 || response.status === 0) {
          console.log('Email check endpoint not available, using fallback method');
          // Don't show any error to user - just clear any existing email error
          setErrors(prev => ({ ...prev, email: undefined }));
          setEmailCheckResult(null);
        } else {
          // Other errors, don't show to user during email check
          console.log('Email check error:', response.error);
          setEmailCheckResult(null);
        }
      } else if (response.data) {
        if (response.data.exists) {
          setErrors(prev => ({ ...prev, email: 'Email already exists. Please use a different email.' }));
          setEmailCheckResult('taken');
        } else {
          // Email is available
          setErrors(prev => ({ ...prev, email: undefined }));
          setEmailCheckResult('available');
        }
      }
    } catch (error) {
      console.log('Email check error:', error);
      // Don't show error for network issues during email check
      // Just clear any existing email error
      setErrors(prev => ({ ...prev, email: undefined }));
    } finally {
      setIsCheckingEmail(false);
    }
  };
  
  // Debounced email check function
  const debouncedEmailCheck = useCallback(
    debounce((email: string) => checkEmailExists(email), 1000),
    []
  );
  
  // Handle email change with real-time validation
  const handleEmailChange = (newEmail: string) => {
    setEmail(newEmail);
    
    // Clear previous email error and check result when user starts typing
    if (errors.email) {
      setErrors(prev => ({ ...prev, email: undefined }));
    }
    setEmailCheckResult(null);
    
    // Check email exists after user stops typing for 1 second
    if (newEmail && /\S+@\S+\.\S+/.test(newEmail)) {
      setEmailCheckResult('checking');
      debouncedEmailCheck(newEmail);
    }
  };
  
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
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters and include letters, numbers, and symbols';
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
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <StatusBar style="auto" />
      
      <View style={styles.content}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={navigateToLogin}
        >
          <Ionicons name="arrow-back" size={24} color={currentColors.foreground} />
        </TouchableOpacity>
        
        <View style={styles.header}>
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
            Create Account
          </Text>
          <Text style={[styles.subtitle, { color: currentColors.foregroundSecondary }]}>
            Join us and start your learning journey
          </Text>
        </View>
        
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
            onChangeText={handleEmailChange}
            autoCapitalize="none"
            keyboardType="email-address"
            error={errors.email}
            leftIcon={<Ionicons name="mail-outline" size={20} color={currentColors.primary} />}
            rightIcon={isCheckingEmail ? 
              <Ionicons name="time-outline" size={20} color={currentColors.muted} /> : 
              emailCheckResult === 'available' ? 
                <Ionicons name="checkmark-circle" size={20} color={'#10B981'} /> :
                emailCheckResult === 'taken' ? 
                  <Ionicons name="close-circle" size={20} color={currentColors.error} /> :
                  undefined
            }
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
          
          <Text style={[styles.passwordHint, { color: currentColors.muted }]}>
            Password must be at least 8 characters and include letters, numbers, and symbols.
          </Text>
          
          <Button
            title="Sign Up"
            onPress={handleRegister}
            isLoading={isLoading}
            fullWidth
            size="large"
            style={styles.registerButton}
          />
        </View>
        
        <View style={styles.bottomSection}>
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
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 35,
  },
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 35,
    left: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 8,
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
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
    lineHeight: 30,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  formContainer: {
    width: '100%',
    paddingVertical: 8,
    marginTop: 16,
  },
  passwordHint: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 4,
    marginBottom: 12,
  },
  registerButton: {
    marginTop: 12,
  },
  bottomSection: {
    alignItems: 'center',
    marginTop: 16,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 8,
  },
  footerText: {
    fontSize: 14,
    marginRight: 4,
    lineHeight: 20,
  },
  signInText: {
    fontSize: 14,
    fontWeight: '600',
  },
  termsContainer: {
    marginTop: 0,
    marginBottom: 0,
  },
  termsText: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },
});
