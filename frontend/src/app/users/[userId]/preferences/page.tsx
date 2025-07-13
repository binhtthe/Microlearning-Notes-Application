'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Clock, Target, Bell, Brain, Settings, User, Edit3, ArrowLeft } from 'lucide-react';
import { userPreferenceService, UserPreference } from '@/services/userPreferenceService';
import Sidebar from '@/components/Sidebar';

export default function UserPreferencesPage() {
  const params = useParams();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto"></div>
            <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-indigo-400 rounded-full animate-ping mx-auto"></div>
          </div>
          <p className="mt-4 text-gray-600 font-medium">Loading preferences...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-pink-50 to-rose-100 flex items-center justify-center">
        <div className="text-center p-8 bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-red-100">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Settings className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Oops! Something went wrong</h2>
          <p className="text-red-600 mb-6">{error}</p>
          <Button 
            onClick={() => router.back()}
            className="bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600 text-white shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  if (!preferences) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-cyan-100 flex items-center justify-center">
        <div className="text-center p-8 bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-gray-100">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="w-8 h-8 text-blue-500" />
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">No Preferences Found</h2>
          <p className="text-gray-500 mb-6">Let&apos;s set up your learning preferences to get started</p>
          <Button 
            onClick={() => router.push(`/users/${params.userId}/preferences/edit`)}
            className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white shadow-lg hover:shadow-xl transition-all duration-300"
          >
            <Settings className="w-4 h-4 mr-2" />
            Create Preferences
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      <Sidebar
        todayReviewCount={0}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} bg-[var(--background-secondary)] flex flex-col h-full overflow-hidden transition-all duration-300 ease-in-out`}>
        {/* Header Section */}
        <div className="bg-white/80 backdrop-blur-sm border-b border-white/20 sticky top-0 z-10 mb-0">
          <div className="container mx-auto px-4 py-3 flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                <Settings className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                  Preferences
                </h1>
                <p className="text-sm text-gray-500 mt-1">Your learning preferences</p>
              </div>
            </div>
            <Button
              onClick={() => router.push(`/users/${params.userId}/preferences/edit`)}
              className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white shadow-lg hover:shadow-xl transition-all duration-300 text-sm px-4 py-2"
            >
              <Edit3 className="w-4 h-4 mr-2" />
              Edit Preferences
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-hidden p-6">
          <div className="container mx-auto px-4 py-8">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Study Settings */}
              <Card className="group hover:shadow-2xl transition-all duration-300 border-0 bg-white/80 backdrop-blur-sm hover:bg-white/90 transform hover:-translate-y-1">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-blue-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow duration-300">
                      <Clock className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">Study Settings</h3>
                      <p className="text-sm text-gray-500 font-normal">Your optimal learning times</p>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-lg border border-blue-100">
                    <span className="text-sm font-medium text-gray-700">Optimal Study Times</span>
                    <div className="flex items-center space-x-2">
                      <span className="text-blue-600 font-semibold">{preferences.optimalStudyTimes}</span>
                      <span className="text-xs text-gray-500 bg-white px-2 py-1 rounded-full">minutes</span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-lg border border-blue-100">
                    <span className="text-sm font-medium text-gray-700">Daily Review Goal</span>
                    <div className="flex items-center space-x-2">
                      <span className="text-blue-600 font-semibold">{preferences.dailyReviewGoal}</span>
                      <span className="text-xs text-gray-500 bg-white px-2 py-1 rounded-full">items</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Review Settings */}
              <Card className="group hover:shadow-2xl transition-all duration-300 border-0 bg-white/80 backdrop-blur-sm hover:bg-white/90 transform hover:-translate-y-1">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-emerald-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow duration-300">
                      <Target className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">Review Settings</h3>
                      <p className="text-sm text-gray-500 font-normal">How you want to review</p>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-100">
                    <span className="text-sm font-medium text-gray-700">Review Difficulty</span>
                    <span className="text-green-600 font-semibold capitalize bg-white px-3 py-1 rounded-full text-xs">{preferences.reviewDifficulty}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-100">
                    <span className="text-sm font-medium text-gray-700">Review Mode</span>
                    <span className="text-green-600 font-semibold capitalize bg-white px-3 py-1 rounded-full text-xs">{preferences.reviewMode}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Notification Settings */}
              <Card className="group hover:shadow-2xl transition-all duration-300 border-0 bg-white/80 backdrop-blur-sm hover:bg-white/90 transform hover:-translate-y-1">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-purple-400 to-violet-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow duration-300">
                      <Bell className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">Notifications</h3>
                      <p className="text-sm text-gray-500 font-normal">Stay updated with reminders</p>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-purple-50 to-violet-50 rounded-lg border border-purple-100">
                    <span className="text-sm font-medium text-gray-700">Notification Type</span>
                    <span className="text-purple-600 font-semibold capitalize bg-white px-3 py-1 rounded-full text-xs">{preferences.notificationSettings}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Learning Preferences */}
              <Card className="group hover:shadow-2xl transition-all duration-300 border-0 bg-white/80 backdrop-blur-sm hover:bg-white/90 transform hover:-translate-y-1">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-indigo-400 to-purple-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow duration-300">
                      <Brain className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-800">Learning Style</h3>
                      <p className="text-sm text-gray-500 font-normal">Your personalized approach</p>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg border border-indigo-100">
                    <span className="text-sm font-medium text-gray-700">Learning Style</span>
                    <span className="text-indigo-600 font-semibold capitalize bg-white px-3 py-1 rounded-full text-xs">{preferences.learningStyle}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg border border-indigo-100">
                    <span className="text-sm font-medium text-gray-700">Auto Extract Atoms</span>
                    <div className="flex items-center">
                      <div className={`w-12 h-6 rounded-full transition-colors duration-300 ${preferences.autoExtractAtoms ? 'bg-indigo-500' : 'bg-gray-300'}`}>
                        <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-300 mt-0.5 ${preferences.autoExtractAtoms ? 'translate-x-6' : 'translate-x-0.5'}`}></div>
                      </div>
                      <span className="ml-2 text-xs text-gray-500">{preferences.autoExtractAtoms ? 'Enabled' : 'Disabled'}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}