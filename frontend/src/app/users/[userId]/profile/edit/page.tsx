'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { UserProfile } from '@/types/user';
import { userProfileService } from '@/services/userProfileService';
import Image from 'next/image';
import { Settings, Globe, Clock, BookOpen, Camera } from 'lucide-react';

export default function EditProfilePage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.userId as string;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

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

  const handleSubmit = async () => {
    if (!profile) return;

    try {
      const response = await userProfileService.updateUserProfile(userId, profile);
      if (response.success) {
        setSuccessMessage('Profile updated successfully!');
        setError(null);
        setToastMessage('Profile updated successfully!');
        setToastType('success');
        setShowToast(true);
        setTimeout(() => {
          setShowToast(false);
          router.push(`/users/${userId}/profile`);
        }, 1500);
      } else {
        setError(response.message || 'Failed to update profile');
        setSuccessMessage(null);
        setToastMessage(response.message || 'Failed to update profile');
        setToastType('error');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 1500);
      }
    } catch {
      setError('An error occurred while updating the profile');
      setSuccessMessage(null);
      setToastMessage('An error occurred while updating the profile');
      setToastType('error');
      setShowToast(true);
      setTimeout(() => setShowToast(false), 1500);
    }
  };

  const handleAvatarChangeClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploading(true);
    setError(null);
    try {
      const response = await userProfileService.uploadUserAvatar(userId, file);
      if (response.success && response.data?.url) {
        const newAvatarUrl = response.data.url;
        setProfile({ ...profile, avatar: newAvatarUrl });
        setAvatarLoadError(false);
        // Gọi tiếp API update profile để lưu avatar vào DynamoDB
        try {
          await userProfileService.updateUserProfile(userId, { ...profile, avatar: newAvatarUrl });
        } catch {
          setError('Uploaded avatar but failed to save to profile');
        }
      } else {
        setError(response.message || 'Failed to upload avatar');
      }
    } catch {
      setError('An error occurred while uploading avatar');
    } finally {
      setUploading(false);
    }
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 border-b border-white/20 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <BookOpen className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-xl font-bold text-slate-800">
                  Edit Profile
                </h1>
                <p className="text-sm text-slate-500">
                  Update your personal information
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Toast notification */}
        {showToast && (
          <div
            className={`fixed top-6 right-6 z-50 px-6 py-4 rounded-xl shadow-lg font-semibold text-white transition-all duration-300
              ${toastType === 'success' ? 'bg-green-600' : 'bg-red-600'}`}
          >
            {toastMessage}
          </div>
        )}
        {/* Success/Error message */}
        {successMessage && (
          <div className="mb-4 p-4 rounded-xl bg-green-100 text-green-800 font-semibold text-center shadow">
            {successMessage}
          </div>
        )}
        {error && (
          <div className="mb-4 p-4 rounded-xl bg-red-100 text-red-800 font-semibold text-center shadow">
            {error}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
          {/* Profile Hero Section */}
          <div className="bg-white/60 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 overflow-hidden mb-8">
            {/* Avatar Section */}
            <div className="px-8 py-6">
              <div className="flex items-center space-x-6">
                <div className="w-24 h-24 rounded-2xl overflow-hidden ring-4 ring-white shadow-xl bg-white">
                  {profile.avatar && !avatarLoadError ? (
                    <Image
                      src={profile.avatar}
                      alt="Profile Avatar"
                      width={96}
                      height={96}
                      className="rounded-2xl object-cover"
                      onError={handleAvatarError}
                      unoptimized={true}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold">
                      {profile.firstName?.[0]}{profile.lastName?.[0]}
                    </div>
                  )}
                </div>
                <div>
                  <button
                    type="button"
                    className="flex items-center px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium transition-all duration-200"
                    onClick={handleAvatarChangeClick}
                    disabled={uploading}
                  >
                    <Camera className="w-4 h-4 mr-2" />
                    {uploading ? 'Uploading...' : 'Change Avatar'}
                  </button>
                  <input
                    type="file"
                    accept="image/*"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    onChange={handleAvatarFileChange}
                  />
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
                  <input
                    type="text"
                    value={profile.firstName}
                    onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                    className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-800 font-medium"
                  />
                </div>
              </div>

              {/* Last Name */}
              <div className="group">
                <div className="bg-white/50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all">
                  <label className="flex items-center text-sm font-medium text-slate-600 mb-2">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full mr-2"></div>
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={profile.lastName}
                    onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                    className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-800 font-medium"
                  />
                </div>
              </div>

              {/* Language */}
              <div className="group">
                <div className="bg-white/50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all">
                  <label className="flex items-center text-sm font-medium text-slate-600 mb-2">
                    <Globe className="w-4 h-4 mr-2 text-green-500" />
                    Language
                  </label>
                  <select
                    value={profile.language || ''}
                    onChange={(e) => setProfile({ ...profile, language: e.target.value })}
                    className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-800 font-medium"
                  >
                    <option value="en">English</option>
                    <option value="vi">Vietnamese</option>
                  </select>
                </div>
              </div>

              {/* Timezone */}
              <div className="group">
                <div className="bg-white/50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-all">
                  <label className="flex items-center text-sm font-medium text-slate-600 mb-2">
                    <Clock className="w-4 h-4 mr-2 text-purple-500" />
                    Timezone
                  </label>
                  <select
                    value={profile.timezone || ''}
                    onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
                    className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-800 font-medium"
                  >
                    <option value="UTC">UTC</option>
                    <option value="Asia/Ho_Chi_Minh">Asia/Ho Chi Minh</option>
                  </select>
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
              <textarea
                value={profile.bio || ''}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                className="w-full bg-transparent border-none focus:ring-0 p-0 text-slate-800 font-medium resize-none"
                rows={4}
                placeholder="Write something about yourself..."
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end space-x-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium transition-all duration-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}