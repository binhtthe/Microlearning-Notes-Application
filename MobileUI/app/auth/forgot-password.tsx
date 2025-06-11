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
import { api } from '@/src/api/client';
import { currentColors } from '@/constants/Colors';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');
  
  // Test API endpoint directly
  const testResetDirectly = async () => {
    console.log('Testing Password Reset API directly...');
    
    try {
      const testData = {
        email: email || 'test@example.com'
      };
      
      console.log('Sending reset request:', testData);
      
      const response = await fetch('https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/auth/password-reset', {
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
  
  // Validate email
  const validateEmail = () => {
    if (!email) {
      setError('Email is required');
      return false;
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Email is invalid');
      return false;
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
          <Text style={styles.logoEmoji}>🧠</Text>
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
              Enter your email to receive a password reset link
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
              
              <Button
                title="Test Reset API"
                onPress={testResetDirectly}
                variant="outline"
                fullWidth
                style={[styles.resetButton, { marginTop: 12 }]}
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
              We've sent a password reset link to:
            </Text>
            
            <Text style={[styles.emailText, { color: currentColors.primary }]}>
              {email}
            </Text>
            
            <Text style={[styles.instructionText, { color: currentColors.muted }]}>
              Please check your email and follow the instructions to reset your password.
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
                Didn't receive the email? Resend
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
