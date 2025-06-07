import React from 'react';
import { View, TouchableOpacity, Text, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { currentColors } from '@/constants/Colors';

// Google Icon sử dụng ảnh chính thống
const GoogleIcon = () => (
  <Image 
    source={{ uri: 'https://developers.google.com/identity/images/g-logo.png' }}
    style={{ width: 20, height: 20 }}
    resizeMode="contain"
  />
);

interface GoogleSignInButtonProps {
  onPress: () => void;
  userInfo?: {
    name: string;
    email: string;
    picture?: string;
  } | null;
}

export function GoogleSignInButton({ onPress, userInfo }: GoogleSignInButtonProps) {
  if (userInfo) {
    // Show user profile when signed in
    return (
      <TouchableOpacity style={styles.profileContainer} onPress={onPress}>
        <View style={styles.profileContent}>
          {userInfo.picture ? (
            <Image source={{ uri: userInfo.picture }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Ionicons name="person" size={20} color={currentColors.muted} />
            </View>
          )}
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{userInfo.name}</Text>
            <Text style={styles.userEmail}>{userInfo.email}</Text>
          </View>
          <View style={styles.dropdownIcon}>
            <Ionicons name="chevron-down" size={16} color={currentColors.muted} />
          </View>
        </View>
        <View style={styles.googleLogo}>
          <Ionicons name="logo-google" size={20} color={currentColors.foreground} />
        </View>
      </TouchableOpacity>
    );
  }

  // Show sign-in button when not signed in
  return (
    <TouchableOpacity style={styles.signInButton} onPress={onPress}>
      <GoogleIcon />
      <Text style={styles.signInText}>Continue with Gmail</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  profileContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: currentColors.card,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: currentColors.border,
    padding: 12,
    marginBottom: 24,
  },
  profileContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 12,
  },
  avatarPlaceholder: {
    backgroundColor: currentColors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.foreground,
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 12,
    color: currentColors.muted,
  },
  dropdownIcon: {
    marginLeft: 8,
  },
  googleLogo: {
    marginLeft: 12,
  },
  signInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: currentColors.border,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  signInText: {
    fontSize: 16,
    fontWeight: '700',
    color: currentColors.foreground,
    marginLeft: 12,
  },
});
