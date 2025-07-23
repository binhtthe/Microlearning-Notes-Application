/**
 * Color palette synchronized with web globals.css
 * Purple-themed color palette optimized for learning and focus
 * 
 * This palette ensures consistent branding between web and mobile platforms
 */

export const Colors = {
  // Light theme colors (current active theme)
  light: {
    // Background colors
    background: '#fefefe',
    backgroundSecondary: '#faf9fc',
    card: '#ffffff',
    cardHover: '#f9f8fc',
    accent: '#f6f5fa',
    accentHover: '#f0eef6',
    
    // Text colors
    text: '#2d2a3d', // Main text color (foreground)
    foreground: '#2d2a3d',
    foregroundSecondary: '#5a5568',
    muted: '#8b8794',
    mutedLight: '#e8e6f0',
    
    // Border colors
    border: '#e8e6f0',
    borderLight: '#f2f1f7',
    
    // Brand colors - Purple theme for learning and focus
    primary: '#7c3aed',
    primaryHover: '#6d28d9',
    primaryLight: '#f3f0ff',
    secondary: '#8b5cf6',
    secondaryHover: '#7c3aed',
    secondaryLight: '#ede9fe',
    
    // Legacy colors for compatibility
    tint: '#7c3aed', // Use primary as tint
    icon: '#8b8794', // Use muted for icons
    tabIconDefault: '#8b8794',
    tabIconSelected: '#7c3aed',
    
    // Status colors
    success: '#059669',
    successLight: '#ecfdf5',
    warning: '#d97706',
    warningLight: '#fffbeb',
    error: '#dc2626',
    errorLight: '#fef2f2',

    // Pink theme colors for special buttons (matching web)
    pink: '#ec4899',
    pinkHover: '#db2777',
    pinkLight: '#fdf2f8',

    // Social colors
    google: '#DB4437',
    apple: '#000000',

    // Special colors
    brainEmoji: '#e879f9', // Pink-purple for brain emoji

    // Gradient colors for enhanced visual appeal
    gradientPurple: ['#7c3aed', '#8b5cf6'] as const,
    gradientBlue: ['#3b82f6', '#1d4ed8'] as const,
    gradientPink: ['#8b5cf6', '#ec4899'] as const,
    gradientSuccess: ['#059669', '#10b981'] as const,
    gradientWarning: ['#d97706', '#f59e0b'] as const,
    gradientError: ['#dc2626', '#ef4444'] as const,
  },
  
  // Dark theme colors (for future implementation)
  dark: {
    // Background colors
    background: '#1a1625',
    backgroundSecondary: '#1e1b2e',
    card: '#211d30',
    cardHover: '#272238',
    accent: '#2f2a3d',
    accentHover: '#3a3548',
    
    // Text colors
    text: '#e2e0f0', // Main text color (foreground)
    foreground: '#e2e0f0',
    foregroundSecondary: '#b8b5c9',
    muted: '#8b8794',
    mutedLight: '#3a3548',
    
    // Border colors
    border: '#3a3548',
    borderLight: '#2f2a3d',
    
    // Brand colors
    primary: '#a855f7',
    primaryHover: '#9333ea',
    primaryLight: '#2e1065',
    secondary: '#a855f7',
    secondaryHover: '#9333ea',
    secondaryLight: '#2e1065',
    
    // Legacy colors for compatibility
    tint: '#a855f7',
    icon: '#8b8794',
    tabIconDefault: '#8b8794',
    tabIconSelected: '#a855f7',
    
    // Status colors
    success: '#10b981',
    successLight: '#064e3b',
    warning: '#f59e0b',
    warningLight: '#451a03',
    error: '#ef4444',
    errorLight: '#450a0a',
    
    // Social colors
    google: '#DB4437',
    apple: '#ffffff',
  },
};

// Export current theme (light mode for now)
export const currentColors = Colors.light;

// Shadow presets matching web CSS
export const Shadows = {
  xs: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 1,
    elevation: 1,
  },
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  default: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 8,
  },
};

// Border radius presets
export const BorderRadius = {
  sm: 4,
  default: 6,
  md: 8,
  lg: 12,
};

// Typography presets matching web
export const Typography = {
  fontFamily: {
    sans: 'System', // Will use system font
  },
  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 28,
    '4xl': 32,
  },
  fontWeight: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  lineHeight: {
    tight: 1.25,
    normal: 1.5,
    relaxed: 1.6,
  },
  // Text style presets
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400' as const,
  },
  heading: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600' as const,
  },
  subheading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '500' as const,
  },
};
