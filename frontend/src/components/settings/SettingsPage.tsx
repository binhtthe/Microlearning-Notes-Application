'use client';

import React, { useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';
import { Settings, Lock, Globe, User, Bell } from 'lucide-react';
import PreferenceSection from './sections/PreferenceSection';
import ChangePasswordSection from './sections/ChangePasswordSection';
import LanguageSection from './sections/LanguageSection';
import NotificationSection from './sections/NotificationSection';
import { UserProfileView } from '@/components/userprofiles/UserProfileView';
import { UserProfileEdit } from '@/components/userprofiles/UserProfileEdit';
import { getCurrentUserId } from '@/utils/auth';
import Image from 'next/image';
import { userProfileService } from '@/services/userProfileService';
import { UserProfile } from '@/types/user';
import { useUserContext } from '@/contexts/UserContext';

//test

type MenuItem = 'preference' | 'changepass' | 'language' | 'notifications' | 'profile';

interface DecodedToken {
  email?: string;
  role?: string;
  firstname?: string;
  lastname?: string;
}

interface SettingsPageProps {
  onClose?: () => void;
}

export function getPopupTitle(showEditProfile: boolean, showProfile: boolean, activeMenu: MenuItem) {
  if (showProfile || showEditProfile) return 'Profile';
  switch (activeMenu) {
    case 'preference': return 'Preference';
    case 'changepass': return 'Change Password';
    // case 'language': return 'Language';
    case 'notifications': return 'Notifications';
    default: return 'Settings';
  }
}

const SettingsPage: React.FC<SettingsPageProps> = ({ onClose }) => {
  const [activeMenu, setActiveMenu] = useState<MenuItem>('preference');
  const [userInfo, setUserInfo] = useState<DecodedToken | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileData, setProfileData] = useState<UserProfile | null>(null);
  const { avatar, userName } = useUserContext();
  
  // Reset avatar error when avatar changes
  useEffect(() => {
    if (avatar) {
      setAvatarLoadError(false);
    }
  }, [avatar]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const decoded: DecodedToken = jwtDecode(token);
        setUserInfo(decoded);
        // Lấy userId đúng chuẩn
        const id = getCurrentUserId();
        setUserId(id);
      } catch (error) {
        console.error('Failed to decode token:', error);
      }
    }
    setAvatarLoadError(false);
  }, []);

  const menuItems = [
    { id: 'preference' as MenuItem, label: 'Preference', icon: Settings },
    { id: 'notifications' as MenuItem, label: 'Notifications', icon: Bell },
    { id: 'changepass' as MenuItem, label: 'Change Password', icon: Lock },
    // { id: 'language' as MenuItem, label: 'Language', icon: Globe },
  ];

  const handleMenuClick = (id: MenuItem) => {
    setActiveMenu(id);
    setShowProfile(false);
    setShowEditProfile(false); // Always exit edit mode when switching tab
  };

  const handleAvatarClick = () => {
    setShowProfile(true);
    setShowEditProfile(false); // Always exit edit mode when clicking avatar/name
  };

  const handleEditProfile = async () => {
    if (userId) {
      const res = await userProfileService.getUserProfile(userId);
      if (res.success && res.data) {
        setProfileData(res.data);
        setShowEditProfile(true);
      }
    }
  };

  const handleProfileUpdate = (updatedProfile: UserProfile) => {
    setProfileData(updatedProfile);
    setShowEditProfile(false);
    setShowProfile(true);
  };
  const handleEditCancel = () => {
    setShowEditProfile(false);
  };

  const renderContent = () => {
    if (showEditProfile && userId && profileData) {
      return (
        <UserProfileEdit
          userId={userId}
          initialProfile={profileData}
          onUpdate={handleProfileUpdate}
          onCancel={handleEditCancel}
        />
      );
    }
    if (showProfile) {
      return <UserProfileView userId={userId || ''} onEdit={handleEditProfile} />;
    }
    switch (activeMenu) {
      case 'preference':
        return <PreferenceSection />;
      case 'notifications':
        return <NotificationSection />;
      case 'changepass':
        return <ChangePasswordSection />;
      // case 'language':
      //   return <LanguageSection onClose={onClose} />;
      default:
        return null;
    }
  };

  const getHeaderTitle = () => {
    if (showProfile) return 'Profile';
    switch (activeMenu) {
      case 'preference':
        return 'Preference';
      case 'notifications':
        return 'Notifications';
      case 'changepass':
        return 'Change Password';
      // case 'language':
      //   return 'Language';
      default:
        return 'Settings';
    }
  };

  const getHeaderIcon = () => {
    if (showProfile) return <User className="w-5 h-5 text-blue-600" />;
    switch (activeMenu) {
      case 'preference':
        return <Settings className="w-5 h-5 text-blue-600" />;
      case 'notifications':
        return <Bell className="w-5 h-5 text-blue-600" />;
      case 'changepass':
        return <Lock className="w-5 h-5 text-blue-600" />;
      // case 'language':
      //   return <Globe className="w-5 h-5 text-blue-600" />;
      default:
        return <Settings className="w-5 h-5 text-blue-600" />;
    }
  };

  const getInitials = () => {
    if (userName) {
      return userName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    if (userInfo?.firstname || userInfo?.lastname) {
      return `${userInfo?.firstname?.[0] || ''}${userInfo?.lastname?.[0] || ''}`.toUpperCase();
    }
    if (userInfo?.email) {
      return userInfo.email.slice(0, 2).toUpperCase();
    }
    return 'U';
  };

  const handleAvatarError = () => setAvatarLoadError(true);

  return (
    <div className="h-full w-full bg-gray-50">
      <div className="w-full h-full px-0">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="flex min-h-[700px]">
            {/* Sidebar */}
            <div className="w-80 bg-gradient-to-br from-gray-50 to-gray-100 border-r border-gray-200 flex flex-col">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center space-x-3 cursor-pointer" onClick={handleAvatarClick}>
                  <div className="relative">
                    {avatar && !avatarLoadError ? (
                      <Image 
                        src={avatar} 
                        alt="Avatar" 
                        width={48} 
                        height={48} 
                        className="rounded-full object-cover w-12 h-12" 
                        onError={handleAvatarError} 
                        unoptimized={true}
                        key={avatar} // Force re-render when avatar changes
                      />
                    ) : (
                      <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-lg font-bold">
                        {getInitials()}
                      </div>
                    )}
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 truncate">
                      {userName || `${userInfo?.firstname || ''} ${userInfo?.lastname || ''}`}
                    </h3>
                  </div>
                </div>
              </div>

              <nav className="flex-1 p-6">
                <ul className="space-y-2">
                  {menuItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.id}>
                        <button
                          onClick={() => handleMenuClick(item.id)}
                          className={`w-full flex items-center space-x-3 px-4 py-3 text-left rounded-xl transition-all duration-200 ${
                            activeMenu === item.id && !showProfile
                              ? 'bg-blue-50 text-blue-700 shadow-sm border border-blue-200'
                              : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                          <span className="font-medium">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-white">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    {getHeaderIcon()}
                  </div>
                  <h1 className="text-xl font-bold text-gray-900">{getHeaderTitle()}</h1>
                </div>
              </div>
              <div className="flex-1 p-6 overflow-y-auto bg-gray-50">
                {renderContent()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;