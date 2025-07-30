import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  KeyboardAvoidingView,
  Platform,
  Alert,
  Animated,
  ScrollView
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import { Button, Input } from '@/src/components/shared/ui';

// Hooks and services
import { authService, RegisterRequest } from '@/src/services/api/authService';
import { currentColors } from '@/src/constants';

// Validation utilities
const validTLDs = [
  'com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'co', 'io', 'ai',
  'us', 'uk', 'ca', 'au', 'de', 'fr', 'jp', 'cn', 'in', 'br', 'mx',
  'info', 'biz', 'name', 'pro', 'museum', 'coop', 'aero', 'jobs',
  'mobi', 'travel', 'tel', 'asia', 'cat', 'post', 'xxx', 'arpa',
  'vn', 'sg', 'my', 'th', 'ph', 'id', 'kr', 'tw', 'hk', 'mo'
];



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
  
  // Password requirements state
  const [requirements, setRequirements] = useState({
    length: false,
    lowercase: false,
    uppercase: false,
    number: false,
    special: false
  });
  
  // Simple debounce function
  const debounce = (func: Function, delay: number) => {
    let timeoutId: number;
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
    [checkEmailExists]
  );
  
  // Handle input changes with real-time validation
  const handleInputChange = (field: string, value: string) => {
    // Update the specific field
    switch (field) {
      case 'firstName':
        setFirstName(value);
        break;
      case 'lastName':
        setLastName(value);
        break;
      case 'email':
        setEmail(value);
        break;
      case 'password':
        setPassword(value);
        break;
      case 'confirmPassword':
        setConfirmPassword(value);
        break;
    }
    
    // Clear specific field error when user starts typing
    if (errors[field as keyof typeof errors]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
    
    // Handle email-specific logic
    if (field === 'email') {
      setEmailCheckResult(null);
      // Check email exists after user stops typing for 1 second
      if (value && /\S+@\S+\.\S+/.test(value)) {
        setEmailCheckResult('checking');
        debouncedEmailCheck(value);
      }
    }
  };
  
  // Handle blur events for validation
  const handleBlur = (field: string, value: string) => {
    let errorMessage = null;
    
    switch (field) {
      case 'firstName':
        errorMessage = validateName(value, 'First name');
        break;
      case 'lastName':
        errorMessage = validateName(value, 'Last name');
        break;
      case 'email':
        errorMessage = validateEmail(value);
        break;
      case 'password':
        errorMessage = validatePassword(value);
        break;
      case 'confirmPassword':
        if (!value) {
          errorMessage = 'Please confirm your password';
        } else if (value !== password) {
          errorMessage = 'Passwords do not match';
        }
        break;
    }
    
    if (errorMessage) {
      setErrors(prev => ({ ...prev, [field]: errorMessage }));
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
  

  
  // Enhanced validation matching web frontend
  const validateEmail = (email: string): string | null => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    
    if (!email) return "Email is required";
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

  const validatePassword = (password: string): string | null => {
    if (!password) return "Password is required";
    if (password.length < 8) return "Password must be at least 8 characters long";
    if (!/(?=.*[a-z])/.test(password)) return "Password must contain at least one lowercase letter";
    if (!/(?=.*[A-Z])/.test(password)) return "Password must contain at least one uppercase letter";
    if (!/(?=.*\d)/.test(password)) return "Password must contain at least one number";
    if (!/(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>?])/.test(password)) return "Password must contain at least one special character";
    return null;
  };

  const validateName = (name: string, fieldName: string): string | null => {
    if (!name) return `${fieldName} is required`;
    if (name.length < 2) return `${fieldName} must be at least 2 characters long`;
    if (name.length > 50) return `${fieldName} must be less than 50 characters`;
    if (!/^[a-zA-Z\s\-']+$/.test(name)) return `${fieldName} must contain only letters, spaces, hyphens, and apostrophes`;
    return null;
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
    const firstNameError = validateName(firstName, "First name");
    if (firstNameError) {
      newErrors.firstName = firstNameError;
      isValid = false;
    }
    
    // Last name validation
    const lastNameError = validateName(lastName, "Last name");
    if (lastNameError) {
      newErrors.lastName = lastNameError;
      isValid = false;
    }
    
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
              onPress: () => router.push(`/(auth)/verify?email=${email}` as any)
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
  
  // Check password requirements
  const checkPasswordRequirements = (password: string) => {
    setRequirements({
      length: password.length >= 8 && password.length <= 128,
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      number: /\d/.test(password),
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\\|,.<>\/?]/.test(password)
    });
  };

  // Update password handler to check requirements
  const handlePasswordChange = (text: string) => {
    setPassword(text);
    checkPasswordRequirements(text);
  };
  
  const insets = useSafeAreaInsets();
  
  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: currentColors.background, paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <StatusBar style="auto" />
      
      <ScrollView 
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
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
            onChangeText={(value) => handleInputChange('firstName', value)}
            onBlur={() => handleBlur('firstName', firstName)}
            autoCapitalize="words"
            error={errors.firstName}
            leftIcon={<Ionicons name="person-outline" size={20} color={currentColors.primary} />}
          />
          
          <Input
            label="Last Name"
            placeholder="Enter your last name"
            value={lastName}
            onChangeText={(value) => handleInputChange('lastName', value)}
            onBlur={() => handleBlur('lastName', lastName)}
            autoCapitalize="words"
            error={errors.lastName}
            leftIcon={<Ionicons name="person-outline" size={20} color={currentColors.primary} />}
          />
          
          <Input
            label="Email"
            placeholder="Enter your email"
            value={email}
            onChangeText={(value) => handleInputChange('email', value)}
            onBlur={() => handleBlur('email', email)}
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
            placeholder="Enter your password"
            value={password}
            onChangeText={handlePasswordChange}
            isPassword
            error={errors.password}
            leftIcon={<Ionicons name="key-outline" size={20} color={currentColors.primary} />}
          />
          
          <Input
            label="Confirm Password"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            isPassword
            error={errors.confirmPassword}
            leftIcon={<Ionicons name="checkmark-circle-outline" size={20} color={currentColors.primary} />}
          />

          {/* Password Requirements */}
          <View style={styles.requirementsContainer}>
            <Text style={styles.requirementsTitle}>Password Requirements:</Text>
            <View style={styles.requirementsList}>
              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.length ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.length ? currentColors.success : currentColors.error} 
                />
                <Text style={[
                  styles.requirementText,
                  { color: requirements.length ? currentColors.success : currentColors.error }
                ]}>
                  At least 8 characters
                </Text>
              </View>

              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.lowercase ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.lowercase ? currentColors.success : currentColors.error} 
                />
                <Text style={[
                  styles.requirementText,
                  { color: requirements.lowercase ? currentColors.success : currentColors.error }
                ]}>
                  One lowercase letter
                </Text>
              </View>

              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.uppercase ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.uppercase ? currentColors.success : currentColors.error} 
                />
                <Text style={[
                  styles.requirementText,
                  { color: requirements.uppercase ? currentColors.success : currentColors.error }
                ]}>
                  One uppercase letter
                </Text>
              </View>

              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.number ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.number ? currentColors.success : currentColors.error} 
                />
                <Text style={[
                  styles.requirementText,
                  { color: requirements.number ? currentColors.success : currentColors.error }
                ]}>
                  One number
                </Text>
              </View>

              <View style={styles.requirementItem}>
                <Ionicons 
                  name={requirements.special ? "checkmark-circle" : "close-circle"} 
                  size={16} 
                  color={requirements.special ? currentColors.success : currentColors.error} 
                />
                <Text style={[
                  styles.requirementText,
                  { color: requirements.special ? currentColors.success : currentColors.error }
                ]}>
                  One special character
                </Text>
              </View>
            </View>
          </View>
          
          <Button
            title="Create Account"
            onPress={handleRegister}
            isLoading={isLoading}
            disabled={isLoading || Object.keys(errors).length > 0}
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
      </ScrollView>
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
    paddingTop: Platform.OS === 'ios' ? 30 : 20,
  },
  contentContainer: {
    flexGrow: 1,
  },
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 30 : 20,
    left: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 0,
  },
  logoIconContainer: {
    backgroundColor: '#DBEAFE', // Light blue background
    borderRadius: 20,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
    lineHeight: 28,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 4,
    textAlign: 'center',
    lineHeight: 18,
  },
  formContainer: {
    width: '100%',
    paddingVertical: 4,
    marginTop: 8,
  },
  passwordRequirements: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginTop: 4,
    marginBottom: 12,
  },
  passwordHint: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  requirementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  } as const,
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
  requirementsContainer: {
    paddingHorizontal: 4,
    marginBottom: 8,
  } as const,
  requirementsTitle: {
    fontSize: 14,
    color: currentColors.muted,
    marginBottom: 12,
  } as const,
  requirementsList: {
    width: '100%',
    gap: 3,
  } as const,
  requirementText: {
    fontSize: 14,
    flex: 1,
  } as const,
});
