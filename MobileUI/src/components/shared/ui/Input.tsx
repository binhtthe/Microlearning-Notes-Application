import React, { useState, useRef, useEffect } from 'react';
import { 
  TextInput, 
  View, 
  Text, 
  StyleSheet, 
  TextInputProps,
  TouchableOpacity,
  Animated
} from 'react-native';
import { currentColors } from '@/src/constants';
import { Ionicons } from '@expo/vector-icons';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  isPassword?: boolean;
  helperText?: string;
  containerStyle?: any;
}

export function Input({
  label,
  error,
  leftIcon,
  rightIcon,
  isPassword = false,
  helperText,
  containerStyle,
  style,
  value,
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(!isPassword);
  const labelAnimation = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    if (value) {
      labelAnimation.setValue(1);
    } else {
      labelAnimation.setValue(0);
    }
  }, [value, labelAnimation]);

  const handleFocus = (event?: any) => {
    setIsFocused(true);
    Animated.timing(labelAnimation, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start();

    // Call custom onFocus handler if provided
    if (onFocus) {
      onFocus(event);
    }
  };

  const handleBlur = (event?: any) => {
    setIsFocused(false);
    if (!value) {
      Animated.timing(labelAnimation, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }

    // Call custom onBlur handler if provided
    if (onBlur) {
      onBlur(event);
    }
  };
  
  const togglePasswordVisibility = () => setIsPasswordVisible(!isPasswordVisible);

  const labelStyle = {
    position: 'absolute' as const,
    left: leftIcon ? 50 : 16,
    top: labelAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [rest.multiline ? 24 : 16, -8],
    }),
    fontSize: labelAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [16, 12],
    }),
    color: error ? currentColors.error : isFocused ? currentColors.primary : currentColors.muted,
    backgroundColor: currentColors.background,
    paddingHorizontal: 4,
    zIndex: 1,
  };

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={[
        styles.inputContainer,
        {
          borderColor: error ? currentColors.error : isFocused ? currentColors.primary : currentColors.border,
          backgroundColor: currentColors.card,
        },
        isFocused && styles.focused,
        rest.multiline && styles.multilineContainer
      ]}>
        {label && (
          <Animated.Text style={labelStyle}>
            {label}
          </Animated.Text>
        )}
        {leftIcon && (
          <View style={styles.leftIcon}>
            {leftIcon}
          </View>
        )}
        
        <TextInput
          style={[
            styles.input,
            { color: currentColors.foreground },
            leftIcon ? styles.inputWithLeftIcon : null,
            (rightIcon || isPassword) ? styles.inputWithRightIcon : null,
            rest.multiline && styles.multilineInput,
            style
          ]}
          placeholderTextColor="transparent"
          onFocus={handleFocus}
          onBlur={handleBlur}
          secureTextEntry={isPassword && !isPasswordVisible}
          value={value}
          {...rest}
        />
        
        {isPassword && (
          <TouchableOpacity 
            style={styles.rightIcon} 
            onPress={togglePasswordVisibility}
            activeOpacity={0.7}
          >
            <Ionicons 
              name={isPasswordVisible ? 'eye-off' : 'eye'} 
              size={20} 
              color={currentColors.muted} 
            />
          </TouchableOpacity>
        )}
        
        {rightIcon && !isPassword && (
          <View style={styles.rightIcon}>
            {rightIcon}
          </View>
        )}
      </View>
      
      {(error || helperText) && (
        <Text style={[
          styles.helperText,
          { color: error ? currentColors.error : currentColors.muted }
        ]}>
          {error || helperText}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
    width: '100%',
  },
  inputContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    minHeight: 56,
  },
  input: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  inputWithLeftIcon: {
    paddingLeft: 8,
  },
  inputWithRightIcon: {
    paddingRight: 8,
  },
  leftIcon: {
    paddingLeft: 16,
  },
  rightIcon: {
    paddingRight: 16,
  },
  focused: {
    borderWidth: 2,
  },
  multilineContainer: {
    alignItems: 'flex-start',
    paddingTop: 8,
  },
  multilineInput: {
    textAlignVertical: 'top',
    paddingTop: 20, // Extra padding for multiline to account for label
  },
  helperText: {
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
});
