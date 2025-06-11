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
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// Components
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

// Hooks and services
import { api } from '@/src/api/client';
import { currentColors } from '@/constants/Colors';

export default function VerifyScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [verificationCode, setVerificationCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Test API endpoint directly
  const testVerifyDirectly = async () => {
    console.log('Testing Verify API directly...');
    
    try {
      const testData = {
        email: email || 'test@example.com',
        code: '123456' // Backend expects 'code', not 'verificationCode'
      };
      
      console.log('Sending verification data:', testData);
      
      const response = await fetch('https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/auth/verify', {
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
      Alert.alert('API Test Error', error instanceof Error ? error.message : 'An unknown error occurred');
    }
  };
  
  // Validate verification code
  const validateCode = () => {
    if (!verificationCode) {
      setError('Verification code is required');
      return false;
    } else if (verificationCode.length !== 6) {
      setError('Verification code must be 6 digits');
      return false;
    }
    
    setError('');
    return true;
  };
  
  // Handle verification
  const handleVerify = async () => {
    if (!validateCode()) return;
    
    setIsLoading(true);
    
    try {
      console.log('Attempting verification with:', { email, code: verificationCode });
      
      const response = await api.post('/auth/verify', { 
        email, 
        code: verificationCode // Backend expects 'code', not 'verificationCode'
      });
      console.log('Verification response:', response);
      
      if (response.error) {
        console.error('Verification failed with error:', response.error);
        Alert.alert('Verification Failed', response.error.message || 'Invalid verification code. Please try again.');
      } else {
        console.log('Verification successful');
        Alert.alert(
          'Verification Successful',
          'Your account has been verified successfully!',
          [
            {
              text: 'OK',
              onPress: () => router.replace('/auth/login')
            }
          ]
        );
      }
    } catch (error) {
      console.error('Verification error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };
  
  // Resend verification code
  const handleResendCode = async () => {
    console.log('Attempting to resend code for:', email);
    
    try {
      const response = await api.post('/auth/resend-code', { email });
      console.log('Resend response:', response);
      
      if (response.error) {
        console.error('Resend failed with error:', response.error);
        Alert.alert('Error', response.error.message || 'Failed to resend code. Please try again.');
      } else {
        console.log('Code resent successfully');
        Alert.alert('Code Sent', 'A new verification code has been sent to your email.');
      }
    } catch (error) {
      console.error('Resend code error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
    }
  };
  
  // Navigate back to login screen
  const navigateToLogin = () => {
    router.replace('/auth/login');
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
          Verify Your Email
        </Text>
        <Text style={[styles.subtitle, { color: currentColors.foregroundSecondary }]}>
          We've sent a verification code to:
        </Text>
        <Text style={[styles.emailText, { color: currentColors.primary }]}>
          {email}
        </Text>
        
        <View style={styles.formContainer}>
          <Input
            label="Verification Code"
            placeholder="Enter 6-digit code"
            value={verificationCode}
            onChangeText={setVerificationCode}
            keyboardType="numeric"
            maxLength={6}
            error={error}
            leftIcon={<Ionicons name="shield-checkmark-outline" size={20} color={currentColors.primary} />}
          />
          
          <Button
            title="Verify Account"
            onPress={handleVerify}
            isLoading={isLoading}
            fullWidth
            size="large"
            style={styles.verifyButton}
          />
          
          <Button
            title="Test Verify API"
            onPress={testVerifyDirectly}
            variant="outline"
            fullWidth
            style={[styles.verifyButton, { marginTop: 12 }]}
          />
        </View>
        
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: currentColors.foregroundSecondary }]}>
            Didn't receive the code?
          </Text>
          <TouchableOpacity onPress={handleResendCode}>
            <Text style={[styles.resendText, { color: currentColors.primary }]}>
              Resend Code
            </Text>
          </TouchableOpacity>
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
    marginBottom: 8,
    textAlign: 'center',
    lineHeight: 24, // Better line-height for readability
  },
  emailText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 32,
    textAlign: 'center',
  },
  formContainer: {
    width: '100%',
    marginBottom: 24,
  },
  verifyButton: {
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
  resendText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
