import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Switch,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { notificationService } from '../../services/api';
import { NotificationPreferences, UpdateNotificationPreferencesRequest } from '../../types/notification';
import { colors } from '../../theme';

interface NotificationPreferencesProps {
  onSave?: (preferences: NotificationPreferences) => void;
}

const NotificationPreferencesComponent: React.FC<NotificationPreferencesProps> = ({
  onSave,
}) => {
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await notificationService.getPreferences();
      
      if (response.success && response.data) {
        setPreferences(response.data);
      } else {
        setError(response.message || 'Failed to load notification preferences');
      }
    } catch (err) {
      setError('An error occurred while loading preferences');
      console.error('Error loading preferences:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!preferences) return;

    try {
      setSaving(true);
      setError(null);

      const updateRequest: UpdateNotificationPreferencesRequest = {
        studyReminderEnabled: preferences.studyReminderEnabled,
        achievementEnabled: preferences.achievementEnabled,
        contentUpdateEnabled: preferences.contentUpdateEnabled,
        progressAlertEnabled: preferences.progressAlertEnabled,
        systemEnabled: preferences.systemEnabled,
        optimalStudyTimes: preferences.optimalStudyTimes,
        dailyReviewGoal: preferences.dailyReviewGoal,
        quietHoursStart: preferences.quietHoursStart,
        quietHoursEnd: preferences.quietHoursEnd,
        timezone: preferences.timezone,
        language: preferences.language
      };

      const response = await notificationService.updatePreferences(updateRequest);
      
      if (response.success && response.data) {
        setPreferences(response.data);
        onSave?.(response.data);
        Alert.alert('Success', 'Preferences saved successfully!');
      } else {
        setError(response.message || 'Failed to save preferences');
        Alert.alert('Error', response.message || 'Failed to save preferences');
      }
    } catch (err) {
      setError('An error occurred while saving preferences');
      console.error('Error saving preferences:', err);
      Alert.alert('Error', 'An error occurred while saving preferences');
    } finally {
      setSaving(false);
    }
  };

  const updatePreference = (key: keyof NotificationPreferences, value: any) => {
    if (!preferences) return;
    
    setPreferences(prev => prev ? { ...prev, [key]: value } : null);
  };

  const renderToggleItem = (
    title: string,
    subtitle: string,
    icon: keyof typeof Ionicons.glyphMap,
    iconColor: string,
    value: boolean,
    onToggle: (value: boolean) => void
  ) => (
    <View style={styles.toggleItem}>
      <View style={styles.toggleContent}>
        <View style={styles.toggleIcon}>
          <Ionicons name={icon} size={24} color={iconColor} />
        </View>
        <View style={styles.toggleText}>
          <Text style={styles.toggleTitle}>{title}</Text>
          <Text style={styles.toggleSubtitle}>{subtitle}</Text>
        </View>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: colors.lightGray, true: colors.blue + '40' }}
        thumbColor={value ? colors.blue : colors.gray}
      />
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }

  if (error && !preferences) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadPreferences}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!preferences) {
    return null;
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Notification Preferences</Text>
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <>
              <Ionicons name="save-outline" size={16} color="white" />
              <Text style={styles.saveButtonText}>Save</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Error Message */}
      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{error}</Text>
        </View>
      )}

      {/* Notification Types */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notification Types</Text>
        
        {renderToggleItem(
          'Study Reminders',
          'Daily reminders, overdue alerts, and study goals',
          'time-outline',
          colors.blue,
          preferences.studyReminderEnabled,
          (value) => updatePreference('studyReminderEnabled', value)
        )}

        {renderToggleItem(
          'Achievements',
          'Study streaks, milestones, and accomplishments',
          'trophy-outline',
          colors.yellow,
          preferences.achievementEnabled,
          (value) => updatePreference('achievementEnabled', value)
        )}

        {renderToggleItem(
          'Content Updates',
          'New notes, atom extractions, and mindmap updates',
          'book-outline',
          colors.green,
          preferences.contentUpdateEnabled,
          (value) => updatePreference('contentUpdateEnabled', value)
        )}

        {renderToggleItem(
          'Progress Alerts',
          'Behind goals, streak risks, and weekly reports',
          'alert-circle-outline',
          colors.orange,
          preferences.progressAlertEnabled,
          (value) => updatePreference('progressAlertEnabled', value)
        )}

        {renderToggleItem(
          'System Notifications',
          'Maintenance notices, feature updates, and security alerts',
          'settings-outline',
          colors.gray,
          preferences.systemEnabled,
          (value) => updatePreference('systemEnabled', value)
        )}
      </View>

      {/* Study Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Study Settings</Text>
        
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Daily Review Goal (atoms)</Text>
          <TextInput
            style={styles.textInput}
            value={preferences.dailyReviewGoal.toString()}
            onChangeText={(text) => {
              const value = parseInt(text) || 15;
              updatePreference('dailyReviewGoal', value);
            }}
            keyboardType="numeric"
            placeholder="15"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Timezone</Text>
          <TextInput
            style={styles.textInput}
            value={preferences.timezone}
            onChangeText={(text) => updatePreference('timezone', text)}
            placeholder="e.g., America/New_York"
          />
        </View>
      </View>

      {/* Quiet Hours */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quiet Hours</Text>
        <Text style={styles.sectionSubtitle}>
          Set times when you don't want to receive notifications
        </Text>
        
        <View style={styles.timeInputRow}>
          <View style={styles.timeInputGroup}>
            <Text style={styles.inputLabel}>Start Time</Text>
            <TextInput
              style={styles.textInput}
              value={preferences.quietHoursStart}
              onChangeText={(text) => updatePreference('quietHoursStart', text)}
              placeholder="22:00"
            />
          </View>
          
          <View style={styles.timeInputGroup}>
            <Text style={styles.inputLabel}>End Time</Text>
            <TextInput
              style={styles.textInput}
              value={preferences.quietHoursEnd}
              onChangeText={(text) => updatePreference('quietHoursEnd', text)}
              placeholder="07:00"
            />
          </View>
        </View>
      </View>

      <View style={styles.bottomPadding} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 16,
    color: colors.red,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: colors.red,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {
    color: 'white',
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.blue,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: 'white',
    fontWeight: '600',
    marginLeft: 4,
  },
  errorBanner: {
    backgroundColor: '#fef2f2',
    padding: 16,
    margin: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorBannerText: {
    color: '#dc2626',
    fontSize: 14,
  },
  section: {
    backgroundColor: 'white',
    margin: 16,
    borderRadius: 12,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
  },
  toggleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  toggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  toggleIcon: {
    marginRight: 12,
  },
  toggleText: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 2,
  },
  toggleSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: 'white',
  },
  timeInputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeInputGroup: {
    flex: 0.48,
  },
  bottomPadding: {
    height: 32,
  },
});

export default NotificationPreferencesComponent;
