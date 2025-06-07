'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loader2, Clock, Target, Bell, Brain } from 'lucide-react';
import { userPreferenceService, UserPreference } from '@/services/userPreferenceService';

export default function UserPreferencesPage() {
  const params = useParams();
  const router = useRouter();
  const [preferences, setPreferences] = useState<UserPreference | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">User Preferences</h1>
        <Button onClick={() => router.push(`/users/${params.userId}/preferences/edit`)}>
          Edit Preferences
        </Button>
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
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Optimal Study Times</span>
                <span className="text-gray-600">{preferences.optimalStudyTimes} minutes</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Daily Review Goal</span>
                <span className="text-gray-600">{preferences.dailyReviewGoal} items</span>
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
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Review Difficulty</span>
                <span className="text-gray-600 capitalize">{preferences.reviewDifficulty}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Review Mode</span>
                <span className="text-gray-600 capitalize">{preferences.reviewMode}</span>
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
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Notification Type</span>
                <span className="text-gray-600 capitalize">{preferences.notificationSettings}</span>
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
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Learning Style</span>
                <span className="text-gray-600 capitalize">{preferences.learningStyle}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Auto Extract Atoms</span>
                <span className="text-gray-600">{preferences.autoExtractAtoms ? 'Enabled' : 'Disabled'}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
} 