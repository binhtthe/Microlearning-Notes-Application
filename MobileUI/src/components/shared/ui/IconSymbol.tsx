import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StyleProp, ViewStyle, TextStyle } from 'react-native';

// Import iOS-specific component when available
let IconSymbolIOS: any = null;
if (Platform.OS === 'ios') {
  try {
    IconSymbolIOS = require('./IconSymbol.ios').IconSymbol;
  } catch (e) {
    // Fall back to Ionicons if iOS symbols are not available
  }
}

// Map SF Symbols to Ionicons for cross-platform compatibility
const symbolToIonicon: Record<string, keyof typeof Ionicons.glyphMap> = {
  'house.fill': 'home',
  'note.text': 'document-text',
  'doc.text.fill': 'document-text',
  'square.and.pencil': 'create',
  'brain.head.profile': 'school',
  'network': 'git-network',
  'person.fill': 'person',
  'person.circle.fill': 'person-circle',
  'plus': 'add',
  'magnifyingglass': 'search',
  'bell': 'notifications',
  'gear': 'settings',
  'arrow.right': 'arrow-forward',
  'arrow.left': 'arrow-back',
  'checkmark': 'checkmark',
  'xmark': 'close',
};

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
  weight = 'regular',
}: {
  name: string;
  size?: number;
  color: string;
  style?: any;
  weight?: string;
}) {
  // Use iOS-specific IconSymbol on iOS if available
  if (Platform.OS === 'ios' && IconSymbolIOS) {
    return (
      <IconSymbolIOS
        name={name}
        size={size}
        color={color}
        style={style}
        weight={weight}
      />
    );
  }

  // Fall back to Ionicons for Android or when iOS symbols are not available
  const ioniconName = symbolToIonicon[name] || 'help-circle';
  
  return (
    <Ionicons
      name={ioniconName}
      size={size}
      color={color}
      style={style}
    />
  );
}