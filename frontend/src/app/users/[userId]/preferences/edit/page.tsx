'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loader2, Clock, Target, Bell, Brain } from 'lucide-react';
import { userPreferenceService, UserPreference } from '@/services/userPreferenceService';

// Custom notification component
const Notification = ({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);

    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`fixed top-4 right-4 p-4 rounded-md shadow-lg ${
      type === 'success' ? 'bg-green-500' : 'bg-red-500'
    } text-white`}>
      {message}
    </div>
  );
};

export default function EditUserPreferencesPage() {
  const params = useParams();
  const router = useRouter();
  const [preferences, setPreferences] = useState<UserPreference | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    const fetchPreferences = async () => {
      try {
        if (!params.userId) {
          throw new Error('User ID is required');
        }
        const data = await userPreferenceService.getUserPreferences(params.userId as string);
        setPreferences(data);
      } catch (err) {
        console.error('Error fetching preferences:', err);
        setError(err instanceof Error ? err.message : 'Failed to load preferences');
      } finally {
        setLoading(false);
      }
    };

    fetchPreferences();
  }, [params.userId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preferences) return;

    // Ensure numeric fields have valid values before submitting
    const updatedPreferences = {
      ...preferences,
      optimalStudyTimes: preferences.optimalStudyTimes || 0,
      dailyReviewGoal: preferences.dailyReviewGoal || 0,
    };

    setSaving(true);
    try {
      await userPreferenceService.updateUserPreferences(params.userId as string, updatedPreferences);
      setNotification({ message: 'Preferences updated successfully', type: 'success' });
      setTimeout(() => {
        router.push(`/users/${params.userId}/preferences`);
      }, 1000);
    } catch (err) {
      setNotification({ 
        message: err instanceof Error ? err.message : 'Failed to update preferences', 
        type: 'error' 
      });
    } finally {
      setSaving(false);
    }
  };

  const handleNumberChange = (field: keyof UserPreference, value: string) => {
    const numValue = value === '' ? undefined : parseInt(value);
    setPreferences(prev => prev ? { ...prev, [field]: numValue } : null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="text-red-500 mb-4">{error}</p>
        <Button onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

  if (!preferences) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="text-gray-500 mb-4">No preferences found</p>
        <Button onClick={() => router.push(`/users/${params.userId}/preferences/edit`)}>
          Create Preferences
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}
      <form onSubmit={handleSubmit}>
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Edit Preferences</h1>
          <div className="space-x-4">
            <Button type="button" variant="outline" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Changes
            </Button>
          </div>
        </div>

        <div className="grid gap-6">
          {/* Study Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-500" />
                Study Settings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                <div className="space-y-2">
                  <label htmlFor="optimalStudyTimes" className="text-sm font-medium">Optimal Study Times (minutes)</label>
                  <input
                    id="optimalStudyTimes"
                    type="number"
                    min="0"
                    className="w-full p-2 border rounded-md"
                    value={preferences.optimalStudyTimes || ''}
                    onChange={(e) => handleNumberChange('optimalStudyTimes', e.target.value)}
                    placeholder="Enter study time in minutes"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="dailyReviewGoal" className="text-sm font-medium">Daily Review Goal (items)</label>
                  <input
                    id="dailyReviewGoal"
                    type="number"
                    min="0"
                    className="w-full p-2 border rounded-md"
                    value={preferences.dailyReviewGoal || ''}
                    onChange={(e) => handleNumberChange('dailyReviewGoal', e.target.value)}
                    placeholder="Enter daily review goal"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Review Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="w-5 h-5 text-green-500" />
                Review Settings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                <div className="space-y-2">
                  <label htmlFor="reviewDifficulty" className="text-sm font-medium">Review Difficulty</label>
                  <select
                    id="reviewDifficulty"
                    className="w-full p-2 border rounded-md"
                    value={preferences.reviewDifficulty}
                    onChange={(e) =>
                      setPreferences((prev) => prev ? { ...prev, reviewDifficulty: e.target.value } : null)
                    }
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="reviewMode" className="text-sm font-medium">Review Mode</label>
                  <select
                    id="reviewMode"
                    className="w-full p-2 border rounded-md"
                    value={preferences.reviewMode}
                    onChange={(e) =>
                      setPreferences((prev) => prev ? { ...prev, reviewMode: e.target.value } : null)
                    }
                  >
                    <option value="spaced">Spaced Repetition</option>
                    <option value="random">Random</option>
                    <option value="sequential">Sequential</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notification Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-purple-500" />
                Notification Settings
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                <div className="space-y-2">
                  <label htmlFor="notificationSettings" className="text-sm font-medium">Notification Type</label>
                  <select
                    id="notificationSettings"
                    className="w-full p-2 border rounded-md"
                    value={preferences.notificationSettings}
                    onChange={(e) =>
                      setPreferences((prev) => prev ? { ...prev, notificationSettings: e.target.value } : null)
                    }
                  >
                    <option value="all">All Notifications</option>
                    <option value="important">Important Only</option>
                    <option value="none">No Notifications</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Learning Preferences */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="w-5 h-5 text-indigo-500" />
                Learning Preferences
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                <div className="space-y-2">
                  <label htmlFor="learningStyle" className="text-sm font-medium">Learning Style</label>
                  <select
                    id="learningStyle"
                    className="w-full p-2 border rounded-md"
                    value={preferences.learningStyle}
                    onChange={(e) =>
                      setPreferences((prev) => prev ? { ...prev, learningStyle: e.target.value } : null)
                    }
                  >
                    <option value="visual">Visual</option>
                    <option value="auditory">Auditory</option>
                    <option value="reading">Reading</option>
                    <option value="kinesthetic">Kinesthetic</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <label htmlFor="autoExtractAtoms" className="text-sm font-medium">Auto Extract Atoms</label>
                  <input
                    type="checkbox"
                    id="autoExtractAtoms"
                    className="w-4 h-4"
                    checked={preferences.autoExtractAtoms}
                    onChange={(e) =>
                      setPreferences((prev) => prev ? { ...prev, autoExtractAtoms: e.target.checked } : null)
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
} 