'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { UserProfile } from '@/types/user';
import { userProfileService } from '@/services/userProfileService';
import Image from 'next/image';
import { DeleteAccountButton } from '@/components/UserProfile/DeleteAccountButton';
import { Bell, Settings, Edit3, Key, Globe, Clock, BookOpen, Star } from 'lucide-react';

export default function ProfilePage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.userId as string;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await userProfileService.getUserProfile(userId);
        if (response.Success && response.Data) {
          setProfile(response.Data);
        } else {
          setError(response.Message || 'Failed to fetch profile');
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
          <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600 font-medium">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md mx-4">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-red-600 text-2xl">⚠️</span>
            </div>
            <h3 className="text-lg font-semibold text-slate-800 mb-2">Something went wrong</h3>
            <p className="text-red-600">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600">No profile found</p>
        </div>
      </div>
    );
  }

  const handleAvatarError = () => setAvatarLoadError(true);

  const getSubscriptionColor = (tier: string) => {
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header với glassmorphism effect */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 border-b border-white/20 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <BookOpen className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-xl font-bold text-slate-800">
                  Hello, {profile.FirstName || 'User'} 👋
                </h1>
                <p className="text-sm text-slate-500">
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
          
          <div className="flex items-center space-x-3">
            <button className="relative p-3 hover:bg-white/50 rounded-xl transition-all duration-200 group">
              <Bell className="w-5 h-5 text-slate-600 group-hover:text-blue-600" />
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
            </button>
            
            <div className="w-10 h-10 rounded-xl overflow-hidden ring-2 ring-blue-200 hover:ring-blue-400 transition-all">
              {profile.Avatar && !avatarLoadError ? (
                <Image
                  src={profile.Avatar}
                  alt="User Avatar"
                  width={40}
                  height={40}
                  className="rounded-xl object-cover"
                  onError={handleAvatarError}
                  unoptimized={true}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold">
                  {profile.FirstName?.[0]}{profile.LastName?.[0]}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Profile Hero Section */}
        <div className="bg-white/60 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 overflow-hidden mb-8">
          {/* Decorative Header với pattern */}
          <div className="h-24 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-700 relative overflow-hidden">
            <div className="absolute inset-0 bg-black/10"></div>
            {/* Decorative geometric shapes */}
            <div className="absolute top-4 right-8 w-16 h-16 bg-white/10 rounded-2xl transform rotate-12"></div>
            <div className="absolute top-8 right-20 w-8 h-8 bg-white/20 rounded-full"></div>
            <div className="absolute bottom-4 left-8 w-12 h-12 bg-white/15 rounded-xl transform -rotate-6"></div>
            {/* Floating notes icon */}
            <div className="absolute top-6 left-8 flex items-center space-x-2 text-white/80">
              <BookOpen className="w-6 h-6" />
              <span className="text-sm font-medium">MicroNotes</span>
            </div>
          </div>

          {/* Profile Info */}
          <div className="px-8 pb-8 pt-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between">
              <div className="flex items-center space-x-6 mb-6 sm:mb-0">
                {/* Avatar */}
                <div className="w-24 h-24 rounded-2xl overflow-hidden ring-4 ring-white shadow-xl bg-white">
                  {profile.Avatar && !avatarLoadError ? (
                    <Image
                      src={profile.Avatar}
                      alt="Profile Avatar"
                      width={96}
                      height={96}
                      className="rounded-2xl object-cover"
                      onError={handleAvatarError}
                      unoptimized={true}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold">
                      {profile.FirstName?.[0]}{profile.LastName?.[0]}
                    </div>
                  )}
                </div>

                {/* Name và thông tin cơ bản */}
                <div>
                  <h2 className="text-3xl font-bold text-slate-800 mb-2">
                    {profile.FirstName} {profile.LastName}
                  </h2>
                  <p className="text-slate-600 mb-3">{profile.Email}</p>
                  <div className={`inline-flex items-center px-4 py-2 rounded-full text-sm font-medium ${getSubscriptionColor(profile.SubscriptionTier)}`}>
                    <Star className="w-4 h-4 mr-2" />
                    {profile.SubscriptionTier}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => console.log('Change password clicked')}
                  className="flex items-center px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium transition-all duration-200 shadow-sm"
                >
                  <Key className="w-4 h-4 mr-2" />
                  Change Password
                </button>
                <button
                  onClick={() => router.push(`/users/${userId}/profile/edit`)}
                  className="flex items-center px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
                >
                  <Edit3 className="w-4 h-4 mr-2" />
                  Edit Profile
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Personal Information */}
        <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-6 mb-6">
          <div className="flex items-center mb-6">
            <Settings className="w-6 h-6 text-slate-600 mr-3" />
            <h3 className="text-xl font-semibold text-slate-800">Personal Information</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* First Name */}
            <div className="group">
              <div className="bg-white/50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all">
                <label className="flex items-center text-sm font-medium text-slate-600 mb-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
                  First Name
                </label>
                <p className="text-slate-800 font-medium">{profile.FirstName}</p>
              </div>
            </div>

            {/* Last Name */}
            <div className="group">
              <div className="bg-white/50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all">
                <label className="flex items-center text-sm font-medium text-slate-600 mb-2">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full mr-2"></div>
                  Last Name
                </label>
                <p className="text-slate-800 font-medium">{profile.LastName}</p>
              </div>
            </div>

            {/* Language */}
            <div className="group">
              <div className="bg-white/50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all">
                <label className="flex items-center text-sm font-medium text-slate-600 mb-2">
                  <Globe className="w-4 h-4 mr-2 text-green-500" />
                  Language
                </label>
                <p className="text-slate-800 font-medium">{profile.Language}</p>
              </div>
            </div>

            {/* Timezone */}
            <div className="group">
              <div className="bg-white/50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all">
                <label className="flex items-center text-sm font-medium text-slate-600 mb-2">
                  <Clock className="w-4 h-4 mr-2 text-purple-500" />
                  Timezone
                </label>
                <p className="text-slate-800 font-medium">{profile.Timezone}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bio Card */}
        <div className="bg-white/60 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-6 mb-8">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-gradient-to-br from-green-400 to-emerald-500 rounded-xl flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-semibold text-slate-800">About Me</h3>
              <p className="text-slate-500 text-sm">Tell us about yourself</p>
            </div>
          </div>
          <div className="bg-white/50 rounded-xl p-4 border border-slate-100">
            <p className="text-slate-700 leading-relaxed">
              {profile.Bio || 'No bio provided yet. Add a few lines about yourself to let others know who you are!'}
            </p>
          </div>
        </div>

        {/* Delete Account Section */}
        <div className="mt-8 bg-red-50/80 backdrop-blur-xl rounded-2xl border border-red-200/50 p-6">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <span className="text-red-600 text-xl">⚠️</span>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-red-800 mb-2">Danger Zone</h3>
              <p className="text-red-600 mb-4">
                Deleting your account is irreversible. All your data will be permanently lost.
              </p>
              <DeleteAccountButton userId={userId} onDelete={handleDeleteAccount} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}