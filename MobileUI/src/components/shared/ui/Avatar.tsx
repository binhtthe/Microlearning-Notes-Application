import React, { useState } from 'react';
import { View, Image, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { currentColors } from '@/src/constants';

export interface AvatarProps {
  /** Avatar image URL */
  uri?: string;
  /** Fallback text (usually initials) */
  fallbackText?: string;
  /** Avatar size in pixels */
  size?: number;
  /** Background color for fallback */
  backgroundColor?: string;
  /** Text color for fallback */
  textColor?: string;
  /** Whether to show verified badge */
  showVerifiedBadge?: boolean;
  /** Whether the avatar is pressable */
  onPress?: () => void;
  /** Custom style for the container */
  style?: any;
  /** Whether to show a border */
  showBorder?: boolean;
  /** Border color */
  borderColor?: string;
  /** Border width */
  borderWidth?: number;
}

/**
 * Reusable Avatar component that handles image loading, error states, and consistent sizing
 */
export const Avatar: React.FC<AvatarProps> = ({
  uri,
  fallbackText = 'U',
  size = 44,
  backgroundColor = currentColors.primary,
  textColor = 'white',
  showVerifiedBadge = false,
  onPress,
  style,
  showBorder = false,
  borderColor = currentColors.border,
  borderWidth = 2,
}) => {
  const [imageLoadError, setImageLoadError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);

  // Debug avatar URI
  React.useEffect(() => {
    console.log('🖼️ [AVATAR] Avatar component rendered with:', {
      hasUri: !!uri,
      uri,
      uriLength: uri?.length || 0,
      fallbackText,
      size
    });
  }, [uri, fallbackText, size]);

  const handleImageError = (error: any) => {
    console.log('❌ [AVATAR] Image failed to load:', {
      uri,
      error: error?.nativeEvent?.error || 'Unknown error',
      hasUri: !!uri,
      uriLength: uri?.length || 0
    });
    setImageLoadError(true);
    setImageLoading(false);
  };

  const handleImageLoad = () => {
    console.log('🖼️ [AVATAR] Image loaded successfully:', uri);
    setImageLoading(false);
    setImageLoadError(false);
  };

  const avatarStyle = [
    styles.avatar,
    {
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: imageLoadError || !uri ? backgroundColor : 'transparent',
    },
    showBorder && {
      borderWidth,
      borderColor,
    },
    style,
  ];

  const textStyle = [
    styles.avatarText,
    {
      color: textColor,
      fontSize: size * 0.4, // Scale text size with avatar size
      fontWeight: '700' as const,
    },
  ];

  const renderContent = () => {
    if (uri && !imageLoadError) {
      return (
        <Image
          source={{ uri }}
          style={[
            styles.avatarImage,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
            },
          ]}
          onError={handleImageError}
          onLoad={handleImageLoad}
          onLoadStart={() => setImageLoading(true)}
        />
      );
    }

    // Show fallback text
    return (
      <Text style={textStyle} numberOfLines={1}>
        {fallbackText.charAt(0).toUpperCase()}
      </Text>
    );
  };

  const AvatarContainer = onPress ? TouchableOpacity : View;

  return (
    <View style={styles.container}>
      <AvatarContainer
        style={avatarStyle}
        onPress={onPress}
        activeOpacity={onPress ? 0.7 : 1}
      >
        {renderContent()}
        
        {/* Loading indicator */}
        {imageLoading && uri && !imageLoadError && (
          <View style={[styles.loadingOverlay, { borderRadius: size / 2 }]}>
            <View style={styles.loadingDot} />
          </View>
        )}
      </AvatarContainer>

      {/* Verified badge */}
      {showVerifiedBadge && (
        <View style={[styles.verifiedBadge, { 
          bottom: -2, 
          right: -2,
          width: size * 0.3,
          height: size * 0.3,
          borderRadius: size * 0.15,
        }]}>
          <Ionicons 
            name="checkmark-circle" 
            size={size * 0.3} 
            color={currentColors.success} 
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  avatar: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    resizeMode: 'cover',
  },
  avatarText: {
    textAlign: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: currentColors.primary,
    opacity: 0.8,
  },
  verifiedBadge: {
    position: 'absolute',
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

// Standard avatar sizes for consistency
export const AvatarSizes = {
  small: 32,    // For headers, lists
  medium: 44,   // For home screen, navigation
  large: 60,    // For profile cards
  xlarge: 80,   // For profile editing
} as const;

export type AvatarSize = keyof typeof AvatarSizes;

/**
 * Avatar component with predefined sizes
 */
export const SizedAvatar: React.FC<Omit<AvatarProps, 'size'> & { size: AvatarSize }> = ({
  size,
  ...props
}) => {
  return <Avatar {...props} size={AvatarSizes[size]} />;
};
