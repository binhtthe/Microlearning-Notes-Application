/**
 * Mindmap Controls Component
 * 
 * Control panel for mindmap visualization with theme switching,
 * zoom controls, and other interactive features
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { MindmapTheme } from '@/src/types/mindmap';

interface MindmapControlsProps {
  theme: MindmapTheme;
  onThemeChange: (theme: MindmapTheme) => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomToFit?: () => void;
  onAddNode?: () => void;
  readOnly?: boolean;
  nodeCount: number;
}

export function MindmapControls({
  theme,
  onThemeChange,
  onZoomIn,
  onZoomOut,
  onZoomToFit,
  onAddNode,
  readOnly = false,
  nodeCount
}: MindmapControlsProps) {
  const textColor = useThemeColor({}, 'text');
  const cardBackground = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');

  return (
    <View style={[styles.container, { backgroundColor: cardBackground, borderColor }]}>
      {/* Info Section */}
      <View style={styles.infoSection}>
        <View style={styles.infoItem}>
          <Ionicons name="git-network-outline" size={16} color="#007AFF" />
          <Text style={[styles.infoText, { color: textColor }]}>
            {nodeCount} node{nodeCount !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>

      {/* Controls Section */}
      <View style={styles.controlsSection}>
        {/* Theme Toggle */}
        <TouchableOpacity
          style={[styles.controlButton, { borderColor }]}
          onPress={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}
        >
          <Ionicons 
            name={theme === 'light' ? 'moon-outline' : 'sunny-outline'} 
            size={18} 
            color={textColor} 
          />
        </TouchableOpacity>

        {/* Zoom Controls */}
        {onZoomIn && (
          <TouchableOpacity
            style={[styles.controlButton, { borderColor }]}
            onPress={onZoomIn}
          >
            <Ionicons name="add-outline" size={18} color={textColor} />
          </TouchableOpacity>
        )}

        {onZoomOut && (
          <TouchableOpacity
            style={[styles.controlButton, { borderColor }]}
            onPress={onZoomOut}
          >
            <Ionicons name="remove-outline" size={18} color={textColor} />
          </TouchableOpacity>
        )}

        {onZoomToFit && (
          <TouchableOpacity
            style={[styles.controlButton, { borderColor }]}
            onPress={onZoomToFit}
          >
            <Ionicons name="scan-outline" size={18} color={textColor} />
          </TouchableOpacity>
        )}

        {/* Add Node Button */}
        {!readOnly && onAddNode && (
          <TouchableOpacity
            style={[styles.controlButton, styles.primaryButton]}
            onPress={onAddNode}
          >
            <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    backgroundColor: '#FFFFFF',
  },
  infoSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 6,
  },
  controlsSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  controlButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  primaryButton: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
});
