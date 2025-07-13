'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { UserProfile } from '@/types/user';
import { userProfileService } from '@/services/userProfileService';
import Image from 'next/image';
import { DeleteAccountButton } from '@/components/UserProfile/DeleteAccountButton';
import { Bell, Settings, Edit3, Key, BookOpen, Star } from 'lucide-react';
import Sidebar from '@/components/Sidebar';

export default function ProfilePage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.userId as string;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await userProfileService.getUserProfile(userId);
        if (response.success && response.data) {
          setProfile(response.data);
        } else {
          setError(response.message || 'Failed to fetch profile');
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
        setError('An error occurred while fetching the profile');
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
        fetchProfile();
    } else {
        setError('No user ID provided');
        setLoading(false);
    }
  }, [userId]);

  const handleDeleteAccount = () => {
    console.log('Delete account clicked for user:', userId);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-slate-600 font-medium text-sm">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-xl p-6 max-w-md mx-4">
          <div className="text-center">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <span className="text-red-600 text-xl">⚠️</span>
            </div>
            <h3 className="text-base font-semibold text-slate-800 mb-2">Something went wrong</h3>
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600 text-sm">No profile found</p>
        </div>
      </div>
    );
  }

  const handleAvatarError = () => setAvatarLoadError(true);

  const getSubscriptionColor = (tier?: string) => {
    switch (tier?.toLowerCase()) {
      case 'premium':
        return 'bg-gradient-to-r from-yellow-400 to-orange-500 text-white';
      case 'pro':
        return 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white';
      default:
        return 'bg-gradient-to-r from-slate-400 to-slate-500 text-white';
    }
  };

  return (
    <div className="no-scroll bg-[var(--background)] text-[var(--foreground)] h-screen">
      <Sidebar
        todayReviewCount={0}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} bg-[var(--background-secondary)] flex flex-col h-full overflow-auto transition-all duration-300 ease-in-out`}>
        <div className="flex-1 overflow-auto p-4 md:p-6">
          <div className="max-w-5xl mx-auto px-2 md:px-4 py-2 md:py-4">
            {/* Header với glassmorphism effect */}
            <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 border-b border-white/20 shadow-lg">
              <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2">
                    <BookOpen className="w-6 h-6 text-blue-600" />
                    <div>
                      <h1 className="text-lg font-bold text-slate-800">
                        Hello, {profile.firstName || 'User'} 👋
                      </h1>
                      <p className="text-xs text-slate-500">
                        {new Date().toLocaleDateString('en-US', { 
                          weekday: 'long', 
                          year: 'numeric', 
                          month: 'long', 
                          day: 'numeric' 
                        })}
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button className="relative p-2 hover:bg-white/50 rounded-lg transition-all duration-200 group">
                    <Bell className="w-4 h-4 text-slate-600 group-hover:text-blue-600" />
                    <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                  </button>
                  
                  <div className="w-8 h-8 rounded-lg overflow-hidden ring-2 ring-blue-200 hover:ring-blue-400 transition-all">
                    {profile.avatar && !avatarLoadError ? (
                      <Image
                        src={profile.avatar}
                        alt="User Avatar"
                        width={32}
                        height={32}
                        className="rounded-lg object-cover"
                        onError={handleAvatarError}
                        unoptimized={true}
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
                        {profile.firstName?.[0]}{profile.lastName?.[0]}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </header>

            {/* Main Content */}
            <div className="max-w-5xl mx-auto px-4 py-4">
              {/* Profile Hero Section */}
              <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 overflow-hidden mb-4">
                {/* Decorative Header với pattern */}
                <div className="h-16 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-700 relative overflow-hidden">
                  <div className="absolute inset-0 bg-black/10"></div>
                  {/* Decorative geometric shapes */}
                  <div className="absolute top-2 right-6 w-12 h-12 bg-white/10 rounded-xl transform rotate-12"></div>
                  <div className="absolute top-4 right-16 w-6 h-6 bg-white/20 rounded-full"></div>
                  <div className="absolute bottom-2 left-6 w-8 h-8 bg-white/15 rounded-lg transform -rotate-6"></div>
                  {/* Floating notes icon */}
                  <div className="absolute top-3 left-6 flex items-center space-x-2 text-white/80">
                    <BookOpen className="w-4 h-4" />
                    <span className="text-xs font-medium">MicroNotes</span>
                  </div>
                </div>

                {/* Profile Info */}
                <div className="px-6 pb-6 pt-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between">
                    <div className="flex items-center space-x-4 mb-4 sm:mb-0">
                      {/* Avatar */}
                      <div className="w-16 h-16 rounded-xl overflow-hidden ring-3 ring-white shadow-lg bg-white">
                        {profile.avatar && !avatarLoadError ? (
                          <Image
                            src={profile.avatar}
                            alt="Profile Avatar"
                            width={64}
                            height={64}
                            className="rounded-xl object-cover"
                            onError={handleAvatarError}
                            unoptimized={true}
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-lg font-bold">
                            {profile.firstName?.[0]}{profile.lastName?.[0]}
                          </div>
                        )}
                      </div>

                      {/* Name và thông tin cơ bản */}
                      <div>
                        <h2 className="text-xl font-bold text-slate-800 mb-1">
                          {profile.firstName} {profile.lastName}
                        </h2>
                        <p className="text-slate-600 mb-2 text-sm">{profile.email}</p>
                        <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getSubscriptionColor(profile.subscriptionTier)}`}>
                          <Star className="w-3 h-3 mr-1" />
                          {profile.subscriptionTier}
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => console.log('Change password clicked')}
                        className="flex items-center px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition-all duration-200 shadow-sm text-sm"
                      >
                        <Key className="w-3 h-3 mr-1" />
                        Change Password
                      </button>
                      <button
                        onClick={() => router.push(`/users/${userId}/profile/edit`)}
                        className="flex items-center px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg font-medium transition-all duration-200 shadow-lg hover:shadow-xl text-sm"
                      >
                        <Edit3 className="w-3 h-3 mr-1" />
                        Edit Profile
                      </button>
                      <button
                        onClick={() => {
                          if (userId) {
                            try {
                              router.push(`/users/${userId}/preferences`);
                            } catch {
                              window.location.href = `/users/${userId}/preferences`;
                            }
                          } else {
                            alert('User ID is missing!');
                          }
                        }}
                        className="flex items-center px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-white rounded-lg font-medium transition-all duration-200 shadow-lg hover:shadow-xl text-sm"
                      >
                        <Settings className="w-3 h-3 mr-1" />
                        View Preferences
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Personal Information */}
              <div className="bg-white/60 backdrop-blur-xl rounded-xl shadow-lg border border-white/20 p-4 mb-4">
                <div className="flex items-center mb-4">
                  <Settings className="w-5 h-5 text-slate-600 mr-2" />
                  <h3 className="text-lg font-semibold text-slate-800">Personal Information</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* First Name */}
                  <div className="group">
                    <div className="bg-white/50 border border-slate-200 rounded-lg p-3 hover:shadow-md transition-all">
                      <label className="flex items-center text-xs font-medium text-slate-600 mb-1">
                        <div className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-2"></div>
                        First Name
                      </label>
                      <p className="text-slate-800 font-medium text-sm">{profile.firstName}</p>
                    </div>
                  </div>

                  {/* Last Name */}
                  <div className="group">
                    <div className="bg-white/50 border border-slate-200 rounded-lg p-3 hover:shadow-md transition-all">
                      <label className="flex items-center text-xs font-medium text-slate-600 mb-1">
                        <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full mr-2"></div>
                        Last Name
                      </label>
                      <p className="text-slate-800 font-medium text-sm">{profile.lastName}</p>
                    </div>
                  </div>

                  {/* Timezone */}
                  <div className="group">
                    <div className="bg-white/50 border border-slate-200 rounded-lg p-3 hover:shadow-md transition-all">
                      <label className="flex items-center text-xs font-medium text-slate-600 mb-1">
                        <div className="w-1.5 h-1.5 bg-pink-500 rounded-full mr-2"></div>
                        Timezone
                      </label>
                      <p className="text-slate-800 font-medium text-sm">{profile.timezone || 'Not set'}</p>
                    </div>
                  </div>

                  {/* Language */}
                  <div className="group">
                    <div className="bg-white/50 border border-slate-200 rounded-lg p-3 hover:shadow-md transition-all">
                      <label className="flex items-center text-xs font-medium text-slate-600 mb-1">
                        <div className="w-1.5 h-1.5 bg-rose-500 rounded-full mr-2"></div>
                        Language
                      </label>
                      <p className="text-slate-800 font-medium text-sm">{profile.language || 'Not set'}</p>
                    </div>
                  </div>

                  {/* Bio */}
                  <div className="group md:col-span-2">
                    <div className="bg-white/50 border border-slate-200 rounded-lg p-3 hover:shadow-md transition-all">
                      <label className="flex items-center text-xs font-medium text-slate-600 mb-1">
                        <div className="w-1.5 h-1.5 bg-amber-500 rounded-full mr-2"></div>
                        Bio
                      </label>
                      <p className="text-slate-800 font-medium text-sm">{profile.bio || 'No bio provided'}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Delete Account Section */}
              <div className="bg-red-50/80 backdrop-blur-xl rounded-xl border border-red-200/50 p-4">
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-red-600 text-sm">⚠️</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-semibold text-red-800 mb-1">Danger Zone</h3>
                    <p className="text-red-600 mb-3 text-sm">
                      Deleting your account is irreversible. All your data will be permanently lost.
                    </p>
                    <DeleteAccountButton userId={userId} onDelete={handleDeleteAccount} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}