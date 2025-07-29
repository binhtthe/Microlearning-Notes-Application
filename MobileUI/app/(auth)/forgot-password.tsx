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
import { Button, Input } from '@/src/components/shared/ui';

// Hooks and services
import { api } from '@/src/services/api/client';
import { currentColors } from '@/src/constants';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');
  
  
  // Enhanced email validation matching web frontend
  const validTLDs = [
    'com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'co', 'io', 'ai',
    'us', 'uk', 'ca', 'au', 'de', 'fr', 'jp', 'cn', 'in', 'br', 'mx',
    'info', 'biz', 'name', 'pro', 'museum', 'coop', 'aero', 'jobs',
    'mobi', 'travel', 'tel', 'asia', 'cat', 'post', 'xxx', 'arpa',
    'vn', 'sg', 'my', 'th', 'ph', 'id', 'kr', 'tw', 'hk', 'mo'
  ];
  
  const validateEmail = () => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    
    if (!email) {
      setError('Email is required');
      return false;
    } else if (!emailRegex.test(email)) {
      setError('Please enter a valid email address');
      return false;
    }
    
    // Check TLD validity
    const domain = email.split('@')[1];
    if (domain) {
      const tld = domain.split('.').pop()?.toLowerCase();
      if (tld && !validTLDs.includes(tld)) {
        setError('Please enter an email with a valid domain');
        return false;
      }
    }
    
    setError('');
    return true;
  };
  
  // Handle password reset request
  const handleResetPassword = async () => {
    if (!validateEmail()) return;
    
    setIsLoading(true);
    
    try {
      console.log('Attempting password reset for:', email);
      
      // Call the backend password reset endpoint
      const response = await api.post('/auth/password-reset', { email });
      console.log('Reset response:', response);
      
      if (response.error) {
        console.error('Reset failed with error:', response.error);
        Alert.alert('Error', response.error.message || 'Failed to send reset link. Please try again.');
      } else {
        console.log('Reset request successful');
        setIsSubmitted(true);
      }
    } catch (error) {
      console.error('Forgot password error:', error);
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
          <View style={styles.logoIconContainer}>
            <Ionicons
              name="book-outline"
              size={32}
              color="#3B82F6"
            />
          </View>
          <Text style={[styles.appName, { color: currentColors.primary }]}>
            MicroNotes
          </Text>
        </View>
        
        {!isSubmitted ? (
          <>
            <Text style={[styles.title, { color: currentColors.foreground }]}>
              Forgot Password
            </Text>
            <Text style={[styles.subtitle, { color: currentColors.foregroundSecondary }]}>
              Enter the email associated with your account and we'll send you a new password.
            </Text>
            
            <View style={styles.formContainer}>
              <Input
                label="Email"
                placeholder="Enter your email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                error={error}
                leftIcon={<Ionicons name="mail-outline" size={20} color={currentColors.primary} />}
              />
              
              <Button
                title="Send Reset Link"
                onPress={handleResetPassword}
                isLoading={isLoading}
                fullWidth
                size="large"
                style={styles.resetButton}
              />
            </View>
          </>
        ) : (
          <View style={styles.successContainer}>
            <View style={[styles.iconCircle, { backgroundColor: currentColors.primary }]}>
              <Ionicons name="checkmark" size={40} color="#fff" />
            </View>
            
            <Text style={[styles.title, { color: currentColors.foreground }]}>
              Check Your Email
            </Text>
            
            <Text style={[styles.successMessage, { color: currentColors.foregroundSecondary }]}>
              We&apos;ve sent a new password to:
            </Text>
            
            <Text style={[styles.emailText, { color: currentColors.primary }]}>
              {email}
            </Text>
            
            <Text style={[styles.instructionText, { color: currentColors.muted }]}>
              Please check your email for your new password. You can use it to log in immediately.
            </Text>
            
            <Button
              title="Back to Login"
              onPress={navigateToLogin}
              variant="primary"
              fullWidth
              size="large"
              style={styles.backToLoginButton}
            />
            
            <TouchableOpacity 
              style={styles.resendLink}
              onPress={handleResetPassword}
            >
              <Text style={[styles.resendText, { color: currentColors.primary }]}>
                Didn&apos;t receive the email? Send Again
              </Text>
            </TouchableOpacity>
          </View>
        )}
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
  logoIconContainer: {
    backgroundColor: '#DBEAFE', // Light blue background
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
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
  resetButton: {
    marginTop: 16,
  },
  successContainer: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  successMessage: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  emailText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 8,
    marginBottom: 24,
  },
  instructionText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
  },
  backToLoginButton: {
    marginBottom: 16,
  },
  resendLink: {
    marginTop: 16,
    padding: 8,
  },
  resendText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
