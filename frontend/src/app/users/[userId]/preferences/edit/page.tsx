'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loader2, Clock, Target, Bell, Brain, Settings, Save, X, ArrowLeft, CheckCircle, AlertCircle } from 'lucide-react';
import { userPreferenceService, UserPreference } from '@/services/userPreferenceService';
import Sidebar from '@/components/Sidebar';

// Enhanced notification component
const Notification = ({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);

    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`fixed top-4 right-4 p-4 rounded-xl shadow-2xl transform transition-all duration-300 z-50 ${
      type === 'success' 
        ? 'bg-gradient-to-r from-green-500 to-emerald-600' 
        : 'bg-gradient-to-r from-red-500 to-pink-600'
    } text-white backdrop-blur-sm`}>
      <div className="flex items-center space-x-2">
        {type === 'success' ? (
          <CheckCircle className="w-5 h-5" />
        ) : (
          <AlertCircle className="w-5 h-5" />
        )}
        <span className="font-medium">{message}</span>
      </div>
    </div>
  );
};

export default function EditUserPreferencesPage() {
  const params = useParams();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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
            <Settings className="w-8 h-8 text-blue-500" />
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
        <div className="flex-1 overflow-hidden p-6">
          <div className="container mx-auto px-4 py-4">
            {notification && (
              <Notification
                message={notification.message}
                type={notification.type}
                onClose={() => setNotification(null)}
              />
            )}

            {/* Header Section */}
            <div className="bg-white/80 backdrop-blur-sm border-b border-white/20 sticky top-0 z-10">
              <div className="container mx-auto px-4 py-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                      <Settings className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h1 className="text-lg font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                        Edit Preferences
                      </h1>
                      <p className="text-sm text-gray-500 mt-1">Customize your learning experience</p>
                    </div>
                  </div>
                  <div className="flex space-x-3">
                    <Button 
                      type="button" 
                      onClick={() => router.back()}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-700 shadow-md hover:shadow-lg transition-all duration-300 border border-gray-200 text-sm px-3 py-2"
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                    <Button 
                      onClick={handleSubmit}
                      disabled={saving}
                      className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none text-sm px-3 py-2"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4 mr-2" />
                          Save Changes
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Content Section */}
            <form onSubmit={handleSubmit}>
              <div className="container mx-auto px-4 py-8">
                <div className="grid gap-6 md:grid-cols-2">
                  {/* Study Settings */}
                  <Card className="group hover:shadow-2xl transition-all duration-300 border-0 bg-white/80 backdrop-blur-sm hover:bg-white/90 transform hover:-translate-y-1 rounded-lg">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-blue-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow duration-300">
                          <Clock className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-gray-800">Study Settings</h3>
                          <p className="text-xs text-gray-500 font-normal">Configure your study schedule</p>
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-2">
                        <label htmlFor="optimalStudyTimes" className="text-sm font-semibold text-gray-700 block">
                          Optimal Study Times (minutes)
                        </label>
                        <div className="relative">
                          <input
                            id="optimalStudyTimes"
                            type="number"
                            min="0"
                            className="w-full p-3 border border-blue-100 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all duration-300 bg-gradient-to-r from-blue-50 to-cyan-50 text-gray-800 placeholder-gray-400 font-medium text-sm"
                            value={preferences.optimalStudyTimes || ''}
                            onChange={(e) => handleNumberChange('optimalStudyTimes', e.target.value)}
                            placeholder="e.g., 25 minutes"
                          />
                          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                            <span className="text-xs text-blue-500 bg-white px-2 py-1 rounded-full">min</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="dailyReviewGoal" className="text-sm font-semibold text-gray-700 block">
                          Daily Review Goal (items)
                        </label>
                        <div className="relative">
                          <input
                            id="dailyReviewGoal"
                            type="number"
                            min="0"
                            className="w-full p-3 border border-blue-100 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all duration-300 bg-gradient-to-r from-blue-50 to-cyan-50 text-gray-800 placeholder-gray-400 font-medium text-sm"
                            value={preferences.dailyReviewGoal || ''}
                            onChange={(e) => handleNumberChange('dailyReviewGoal', e.target.value)}
                            placeholder="e.g., 20 items"
                          />
                          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                            <span className="text-xs text-blue-500 bg-white px-2 py-1 rounded-full">items</span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Review Settings */}
                  <Card className="group hover:shadow-2xl transition-all duration-300 border-0 bg-white/80 backdrop-blur-sm hover:bg-white/90 transform hover:-translate-y-1 rounded-lg">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-emerald-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow duration-300">
                          <Target className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-gray-800">Review Settings</h3>
                          <p className="text-xs text-gray-500 font-normal">How you want to review</p>
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-2">
                        <label htmlFor="reviewDifficulty" className="text-sm font-semibold text-gray-700 block">
                          Review Difficulty
                        </label>
                        <select
                          id="reviewDifficulty"
                          className="w-full p-3 border border-green-100 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-100 transition-all duration-300 bg-gradient-to-r from-green-50 to-emerald-50 text-gray-800 font-medium cursor-pointer text-sm"
                          value={preferences.reviewDifficulty}
                          onChange={(e) =>
                            setPreferences((prev) => prev ? { ...prev, reviewDifficulty: e.target.value } : null)
                          }
                        >
                          <option value="easy">Easy - Gentle pace</option>
                          <option value="medium">Medium - Balanced challenge</option>
                          <option value="hard">Hard - Maximum challenge</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="reviewMode" className="text-sm font-semibold text-gray-700 block">
                          Review Mode
                        </label>
                        <select
                          id="reviewMode"
                          className="w-full p-3 border border-green-100 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-100 transition-all duration-300 bg-gradient-to-r from-green-50 to-emerald-50 text-gray-800 font-medium cursor-pointer text-sm"
                          value={preferences.reviewMode}
                          onChange={(e) =>
                            setPreferences((prev) => prev ? { ...prev, reviewMode: e.target.value } : null)
                          }
                        >
                          <option value="spaced">Spaced Repetition - Optimized timing</option>
                          <option value="random">Random - Surprise order</option>
                          <option value="sequential">Sequential - Linear order</option>
                        </select>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Notification Settings */}
                  <Card className="group hover:shadow-2xl transition-all duration-300 border-0 bg-white/80 backdrop-blur-sm hover:bg-white/90 transform hover:-translate-y-1 rounded-lg">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-purple-400 to-violet-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow duration-300">
                          <Bell className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-gray-800">Notifications</h3>
                          <p className="text-xs text-gray-500 font-normal">Stay updated with reminders</p>
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <label htmlFor="notificationSettings" className="text-sm font-semibold text-gray-700 block">
                          Notification Type
                        </label>
                        <select
                          id="notificationSettings"
                          className="w-full p-3 border border-purple-100 rounded-lg focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition-all duration-300 bg-gradient-to-r from-purple-50 to-violet-50 text-gray-800 font-medium cursor-pointer text-sm"
                          value={preferences.notificationSettings}
                          onChange={(e) =>
                            setPreferences((prev) => prev ? { ...prev, notificationSettings: e.target.value } : null)
                          }
                        >
                          <option value="all">All Notifications - Keep me informed</option>
                          <option value="important">Important Only - Essential updates</option>
                          <option value="none">No Notifications - Silent mode</option>
                        </select>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Learning Preferences */}
                  <Card className="group hover:shadow-2xl transition-all duration-300 border-0 bg-white/80 backdrop-blur-sm hover:bg-white/90 transform hover:-translate-y-1 rounded-lg">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-indigo-400 to-purple-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow duration-300">
                          <Brain className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-gray-800">Learning Style</h3>
                          <p className="text-xs text-gray-500 font-normal">Your personalized approach</p>
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-2">
                        <label htmlFor="learningStyle" className="text-sm font-semibold text-gray-700 block">
                          Learning Style
                        </label>
                        <select
                          id="learningStyle"
                          className="w-full p-3 border border-indigo-100 rounded-lg focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all duration-300 bg-gradient-to-r from-indigo-50 to-purple-50 text-gray-800 font-medium cursor-pointer text-sm"
                          value={preferences.learningStyle}
                          onChange={(e) =>
                            setPreferences((prev) => prev ? { ...prev, learningStyle: e.target.value } : null)
                          }
                        >
                          <option value="visual">Visual - Learn by seeing</option>
                          <option value="auditory">Auditory - Learn by hearing</option>
                          <option value="reading">Reading - Learn by reading</option>
                          <option value="kinesthetic">Kinesthetic - Learn by doing</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between p-3 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg border border-indigo-100">
                        <div>
                          <label htmlFor="autoExtractAtoms" className="text-sm font-semibold text-gray-700 block">
                            Auto Extract Atoms
                          </label>
                          <p className="text-xs text-gray-500 mt-1">Automatically extract key learning points</p>
                        </div>
                        <div className="flex items-center">
                          <div 
                            className={`w-12 h-6 rounded-full transition-colors duration-300 cursor-pointer ${preferences.autoExtractAtoms ? 'bg-indigo-500' : 'bg-gray-300'}`}
                            onClick={() => setPreferences((prev) => prev ? { ...prev, autoExtractAtoms: !prev.autoExtractAtoms } : null)}
                          >
                            <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-300 mt-0.5 ${preferences.autoExtractAtoms ? 'translate-x-6' : 'translate-x-0.5'}`}></div>
                          </div>
                          <input
                            type="checkbox"
                            id="autoExtractAtoms"
                            className="hidden"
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
              </div>
            </form>

            {/* Footer */}
            <div className="mt-8 text-center pb-4">
              <p className="text-gray-400 text-sm">Changes will be saved to your profile</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}