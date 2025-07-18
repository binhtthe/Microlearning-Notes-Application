import React, { useState, useEffect } from 'react';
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
import { Button, Input } from '@/src/components/shared/ui';

// Hooks and services
import { api } from '@/src/services/api/client';
import { currentColors } from '@/src/constants';

export default function VerifyScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
  
  // Timer effects
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  useEffect(() => {
    if (expirySeconds > 0) {
      const timer = setTimeout(() => setExpirySeconds(expirySeconds - 1), 1000);
      return () => clearTimeout(timer);
    } else if (expirySeconds === 0 && !isExpired) {
      setIsExpired(true);
      setError('Verification time expired. Your registration has been cancelled.');
    }
  }, [expirySeconds, isExpired]);

  // Format time display
  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };
  const [verificationCode, setVerificationCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(30 * 60); // 30 minutes
  const [isExpired, setIsExpired] = useState(false);
  
  // Remove test API function - not needed in production
  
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

  // Handle registration again for expired accounts
  const handleRegisterAgain = () => {
    router.replace('/(auth)/register');
  };
  
  // Handle verification
  const handleVerify = async () => {
    if (!validateCode()) return;
    
    if (isExpired) {
      setError('Verification time expired. Please register again.');
      return;
    }
    
    setIsLoading(true);
    setError('');
    setMessage('');
    
    try {
      console.log('Attempting verification with:', { email, code: verificationCode });
      
      const response = await api.post('/auth/verify', { 
        email, 
        code: verificationCode // Backend expects 'code', not 'verificationCode'
      });
      console.log('Verification response:', response);
      
      if (response.error) {
        console.error('Verification failed with error:', response.error);
        const errorMessage = response.error.message || 'Invalid verification code. Please try again.';
        
        // Check if the error indicates account was deleted due to expiration
        if (errorMessage.includes('expired') || errorMessage.includes('cancelled')) {
          setIsExpired(true);
          setError(errorMessage);
        } else {
          setError(errorMessage);
        }
      } else {
        console.log('Verification successful');
        setMessage('Email verified successfully!');
        setTimeout(() => router.replace('/(auth)/login'), 1500);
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
    if (!email || resendCooldown > 0 || isExpired) return;
    
    setError('');
    setMessage('');
    
    try {
      const response = await api.post('/auth/resend-code', { email });
      console.log('Resend response:', response);
      
      if (response.error) {
        console.error('Resend failed with error:', response.error);
        const errorMessage = response.error.message || 'Failed to resend code. Please try again.';
        setError(errorMessage);
      } else {
        console.log('Code resent successfully');
        setMessage('Verification code resent to your email.');
        setResendCooldown(30);
        setExpirySeconds(30 * 60); // Reset to 30 minutes
        setIsExpired(false);
      }
    } catch (error) {
      console.error('Resend code error:', error);
      setError('An unexpected error occurred. Please try again later.');
    }
  };
  
  // Navigate back to login screen
  const navigateToLogin = () => {
    router.replace('/(auth)/login');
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
          We&apos;ve sent a verification code to:
        </Text>
        <Text style={[styles.emailText, { color: currentColors.primary }]}>
          {email}
        </Text>
        
        <View style={styles.timerContainer}>
          <Text style={[styles.timerText, { color: expirySeconds < 300 ? '#EF4444' : '#10B981' }]}>
            Code expires in: {formatTime(expirySeconds)}
          </Text>
        </View>
        
        {expirySeconds < 300 && expirySeconds > 0 && (
          <View style={styles.warningContainer}>
            <Text style={styles.warningText}>
              ⚠️ Warning: Your verification will expire soon! After expiration, your account will be deleted.
            </Text>
          </View>
        )}
        
        {isExpired && (
          <View style={styles.expiredContainer}>
            <Text style={styles.expiredText}>
              🚫 Verification Expired - Your registration has been cancelled for security reasons.
            </Text>
            <Button
              title="Register Again"
              onPress={handleRegisterAgain}
              variant="primary"
              fullWidth
              style={styles.registerAgainButton}
            />
          </View>
        )}
        
        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
        
        {message && (
          <View style={styles.successContainer}>
            <Text style={styles.successText}>{message}</Text>
          </View>
        )}
        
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
            disabled={isLoading || isExpired || expirySeconds <= 0 || verificationCode.length !== 6}
            fullWidth
            size="large"
            style={styles.verifyButton}
          />
        </View>
        
        {!isExpired && (
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: currentColors.foregroundSecondary }]}>
              Didn&apos;t receive the code?
            </Text>
            <TouchableOpacity 
              onPress={handleResendCode}
              disabled={resendCooldown > 0 || isExpired}
              style={[styles.resendButton, { opacity: resendCooldown > 0 || isExpired ? 0.5 : 1 }]}
            >
              <Text style={[styles.resendText, { color: currentColors.primary }]}>
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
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
  timerContainer: {
    alignItems: 'center',
    marginVertical: 16,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '600',
  },
  warningContainer: {
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  warningText: {
    color: '#92400E',
    fontSize: 14,
    textAlign: 'center',
  },
  expiredContainer: {
    backgroundColor: '#FEE2E2',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  expiredText: {
    color: '#DC2626',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
  },
  registerAgainButton: {
    marginTop: 8,
  },
  errorContainer: {
    backgroundColor: '#FEE2E2',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 14,
    textAlign: 'center',
  },
  successContainer: {
    backgroundColor: '#D1FAE5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  successText: {
    color: '#065F46',
    fontSize: 14,
    textAlign: 'center',
  },
  resendButton: {
    padding: 4,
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
