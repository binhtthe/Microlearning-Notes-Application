// app/payment/components/UserStatusCard.tsx
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { UserAPI } from '../lib/user-api';
import { UserProfileResponse, UserRoles, SubscriptionTiers } from '../types/payment';
import { Card } from './ui/Card';
import { Button } from './ui/Button';

interface UserStatusCardProps {
  userId: string;
  onUpgrade?: () => void;
  onRefresh?: () => void;
}

export const UserStatusCard: React.FC<UserStatusCardProps> = ({ 
  userId, 
  onUpgrade,
  onRefresh 
}) => {
  const [userProfile, setUserProfile] = useState<UserProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  const checkAndAutoDowngrade = useCallback(async (profile: UserProfileResponse) => {
  try {
    // Chỉ downgrade nếu:
    // 1. User có premium/teams role
    // 2. Subscription đã hết hạn (daysUntilExpiry <= 0)
    // 3. Không phải free tier
    const shouldDowngrade = (
      profile.daysUntilExpiry !== undefined && 
      profile.daysUntilExpiry <= 0 &&
      (profile.role === UserRoles.Premium) &&
      profile.subscriptionTier !== SubscriptionTiers.Free
    );

    if (shouldDowngrade) {
      console.log(`Auto-downgrading user ${profile.userId} - expired ${Math.abs(profile.daysUntilExpiry || 0)} days ago`);
      
      // Call downgrade API
      const downgradeResult = await UserAPI.downgradeUser(profile.userId);
      
      console.log('Downgrade successful:', downgradeResult);
      
      // Reload user profile để get updated data
      const updatedProfile = await UserAPI.getUserProfile(profile.userId);
      setUserProfile(updatedProfile);
      
      // Callback để parent component biết có update
      onRefresh?.();
    }
  } catch (error) {
    // Silent failure - không show error cho user
    console.error('Auto-downgrade failed:', error);
    // Không setError() vì muốn silent
  }
}, [onRefresh]);

  // ✅ Use useCallback to memoize loadUserProfile
  const loadUserProfile = useCallback(async () => {
  try {
    setError('');
    const profile = await UserAPI.getUserProfile(userId);
    setUserProfile(profile);
    
    // ✅ THÊM DÒNG NÀY:
    await checkAndAutoDowngrade(profile);
    
    onRefresh?.(); 
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Failed to load user profile');
    console.error('Error loading user profile:', err);
  } finally {
    setLoading(false);
  }
}, [userId, onRefresh, checkAndAutoDowngrade]); 

  // Tìm dòng kết thúc của loadUserProfile (khoảng dòng 45), thêm function mới:



  // ✅ Now useEffect has proper dependency
  useEffect(() => {
    loadUserProfile();
  }, [loadUserProfile]);

  const handleRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await loadUserProfile();
    } finally {
      setRefreshing(false);
    }
  }, [loadUserProfile]);

  const getRoleColor = useCallback((role: string) => {
    switch (role.toLowerCase()) {
      case UserRoles.Premium:
        return 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white';
      case UserRoles.Teams:
        return 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white';
      default:
        return 'bg-gray-200 text-gray-700';
    }
  }, []);

  const getSubscriptionStatus = useCallback(() => {
    if (!userProfile) return null;
    
    if (userProfile.subscriptionTier === SubscriptionTiers.Free) {
      return {
        status: 'Free Plan',
        color: 'text-gray-600',
        bgColor: 'bg-gray-100',
        icon: '🆓'
      };
    }

    if (userProfile.daysUntilExpiry === undefined || userProfile.daysUntilExpiry === null) {
      return {
        status: 'Active',
        color: 'text-green-600',
        bgColor: 'bg-green-100',
        icon: '✅'
      };
    }

    if (userProfile.daysUntilExpiry > 7) {
      return {
        status: 'Active',
        color: 'text-green-600',
        bgColor: 'bg-green-100', 
        icon: '✅'
      };
    } else if (userProfile.daysUntilExpiry > 0) {
      return {
        status: 'Expiring Soon',
        color: 'text-yellow-600',
        bgColor: 'bg-yellow-100',
        icon: '⚠️'
      };
    } else {
      return {
        status: 'Expired',
        color: 'text-red-600',
        bgColor: 'bg-red-100',
        icon: '❌'
      };
    }
  }, [userProfile]);

  if (loading) {
    return (
      <Card className="animate-pulse">
        <div className="flex items-center space-x-4 mb-4">
          <div className="w-12 h-12 bg-gray-300 rounded-full"></div>
          <div className="space-y-2">
            <div className="h-4 bg-gray-300 rounded w-32"></div>
            <div className="h-3 bg-gray-300 rounded w-24"></div>
          </div>
        </div>
        <div className="space-y-3">
          <div className="h-4 bg-gray-300 rounded w-3/4"></div>
          <div className="h-4 bg-gray-300 rounded w-1/2"></div>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="border-red-200 bg-red-50">
        <div className="text-center py-4">
          <div className="text-red-600 text-sm mb-3">
            <span className="block font-medium">⚠️ Error Loading Profile</span>
            <span className="text-xs">{error}</span>
          </div>
          <Button 
            onClick={handleRefresh} 
            variant="outline" 
            size="sm"
            disabled={refreshing}
          >
            {refreshing ? 'Retrying...' : 'Try Again'}
          </Button>
        </div>
      </Card>
    );
  }

  if (!userProfile) {
    return (
      <Card className="border-gray-200 bg-gray-50">
        <div className="text-center py-4 text-gray-600">
          No user profile found
        </div>
      </Card>
    );
  }

  const subscriptionStatus = getSubscriptionStatus();

  return (
    <Card className="border border-gray-200 hover:shadow-lg transition-shadow duration-200">
      <div className="space-y-4">
        {/* User Info Header */}
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full flex items-center justify-center shadow-sm">
            <span className="text-white font-bold text-lg">
              {userProfile.firstName?.charAt(0) || userProfile.email?.charAt(0) || '?'}
            </span>
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-900 text-lg">
              {userProfile.firstName} {userProfile.lastName}
            </h3>
            <p className="text-gray-600 text-sm">{userProfile.email}</p>
          </div>
        </div>

        {/* Role & Status Badges */}
        <div className="flex flex-wrap items-center gap-3">
          <span className={`px-4 py-2 rounded-full text-sm font-semibold shadow-sm ${getRoleColor(userProfile.role)}`}>
            {userProfile.role.charAt(0).toUpperCase() + userProfile.role.slice(1)} User
          </span>
          
          {subscriptionStatus && (
            <span className={`px-3 py-1 rounded-full text-xs font-medium ${subscriptionStatus.bgColor} ${subscriptionStatus.color}`}>
              {subscriptionStatus.icon} {subscriptionStatus.status}
            </span>
          )}
        </div>

        {/* Subscription Details */}
        <div className="bg-gray-50 rounded-lg p-4 space-y-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-600 font-medium">Subscription Tier:</span>
            <span className="font-semibold text-gray-900 capitalize">
              {userProfile.subscriptionTier}
            </span>
          </div>
          
          {userProfile.subscriptionTier !== SubscriptionTiers.Free && (
            <>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600 font-medium">Expires:</span>
                <span className="font-semibold text-gray-900">
                  {new Date(userProfile.subscriptionExpiry).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short', 
                    day: 'numeric'
                  })}
                </span>
              </div>
              
              {userProfile.daysUntilExpiry !== undefined && userProfile.daysUntilExpiry !== null && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-600 font-medium">Days Remaining:</span>
                  <span className={`font-semibold ${
                    userProfile.daysUntilExpiry > 7 ? 'text-green-600' : 
                    userProfile.daysUntilExpiry > 0 ? 'text-yellow-600' : 'text-red-600'
                  }`}>
                    {userProfile.daysUntilExpiry > 0 ? userProfile.daysUntilExpiry : 'Expired'}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Upgrade/Renew Button */}
          {(userProfile.subscriptionTier === SubscriptionTiers.Free || 
            (userProfile.daysUntilExpiry !== undefined && userProfile.daysUntilExpiry <= 7)) && (
            <Button 
              onClick={onUpgrade}
              variant="primary"
              className="flex-1"
            >
              {userProfile.subscriptionTier === SubscriptionTiers.Free 
                ? '⬆️ Upgrade to Premium' 
                : '🔄 Renew Subscription'
              }
            </Button>
          )}
          
          {/* Refresh Button */}
          <Button 
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            disabled={refreshing}
            className="sm:flex-shrink-0"
          >
            {refreshing ? '🔄 Refreshing...' : '🔄 Refresh'}
          </Button>
        </div>

        {/* Expiry Warning */}
        {userProfile.daysUntilExpiry !== undefined && 
         userProfile.daysUntilExpiry > 0 && 
         userProfile.daysUntilExpiry <= 3 && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <span className="text-red-500 text-lg">⚠️</span>
              <div>
                <p className="text-red-800 font-medium text-sm">
                  Subscription Expiring Soon!
                </p>
                <p className="text-red-700 text-xs mt-1">
                  Your subscription will expire in {userProfile.daysUntilExpiry} day{userProfile.daysUntilExpiry > 1 ? 's' : ''}. 
                  Renew now to avoid losing premium features.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};