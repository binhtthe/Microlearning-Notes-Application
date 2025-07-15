import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { UserProfile } from '@/types/user';
import { userProfileService } from '@/services/userProfileService';
import { toast } from 'react-toastify';
import { Star, Edit3 } from 'lucide-react';

interface UserProfileViewProps {
  userId: string;
  onEdit?: () => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({ userId, onEdit }) => {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  // const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await userProfileService.getUserProfile(userId);
        if (response.success && response.data) {
          setProfile(response.data);
        } else {
          // setError(response.message || 'Failed to fetch profile');
        }
      } catch {
        // setError('An error occurred while fetching the profile');
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
      fetchProfile();
    } else {
      // setError('No user ID provided');
      setLoading(false);
    }
  }, [userId]);

  const handleEdit = () => {
    if (onEdit) {
      onEdit();
    } else {
      router.push(`/profile/${userId}/edit`);
    }
  };

  const handleImageError = () => {
    setImageError(true);
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const response = await userProfileService.deleteUserAccount(userId);
      if (response.success) {
        toast.success('Account deleted successfully.');
        localStorage.clear();
        setTimeout(() => {
          router.push('/login');
        }, 800);
      } else {
        toast.error(response.message || 'Failed to delete account.');
      }
    } catch {
      toast.error('An error occurred while deleting the account.');
    } finally {
      setDeleting(false);
      setShowConfirm(false);
    }
  };

  // const getSubscriptionColor = (tier?: string) => {
  //   switch (tier?.toLowerCase()) {
  //     case 'premium':
  //       return 'bg-gradient-to-r from-yellow-400 to-orange-500 text-white';
  //     case 'pro':
  //       return 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white';
  //     default:
  //       return 'bg-gradient-to-r from-slate-400 to-slate-500 text-white';
  //   }
  // };

  if (loading) return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="flex items-center gap-3">
        <svg className="animate-spin h-7 w-7 text-blue-500" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
        <span className="text-slate-600 font-medium text-lg">Loading...</span>
      </div>
    </div>
  );
  if (!profile) return <div>No profile found</div>;

  return (
    <div className="w-full h-full p-0">
        {/* Header: Avatar + Name + Badge + Edit */}
        <div className="flex items-center gap-8 mb-6 pt-2 pl-0">
          {/* Avatar */}
          <div className="relative w-36 h-36 flex-shrink-0">
            <div className="relative w-36 h-36 rounded-xl overflow-hidden border border-slate-200 shadow-md">
              {!imageError && profile!.avatar ? (
                <Image
                  src={profile!.avatar}
                  alt="Profile"
                  fill
                  className="object-cover"
                  onError={handleImageError}
                  sizes="(max-width: 144px) 100vw, 144px"
                  unoptimized={true}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-indigo-100 text-indigo-500">
                  <span className="text-4xl font-bold">
                    {profile!.firstName?.[0]}{profile!.lastName?.[0]}
                  </span>
                </div>
              )}
            </div>
          </div>
          {/* Name + Badge + Edit */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4">
              <h2 className="text-3xl font-bold text-slate-800">{profile!.firstName} {profile!.lastName}</h2>
              <button
                onClick={handleEdit}
                className="ml-2 flex items-center justify-center w-10 h-10 p-0 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl text-base"
              >
                <Edit3 className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-semibold bg-green-600 text-white">
                <Star className="w-4 h-4 mr-2" />
                {(profile!.subscriptionTier || 'free').toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        {/* User Info Card: Email & Bio only */}
        <div className="flex flex-col gap-6 mb-0 max-w-2xl">
          <div className="grid grid-cols-1 gap-4">
            {/* Email */}
            <div>
              <label className="flex items-center text-base font-semibold text-slate-800 mb-1">
                <span className="w-2 h-2 bg-green-500 rounded-full mr-2 inline-block"></span>
                Email
              </label>
              <div className="w-full bg-white border border-slate-300 rounded-lg p-2 text-slate-800 font-medium text-base break-all">
                {profile!.email}
              </div>
            </div>
          </div>
          {/* Bio Section */}
          <div>
            <div className="flex items-center mb-1">
              <span className="w-2 h-2 bg-amber-400 rounded-full mr-2 inline-block"></span>
              <h3 className="text-base font-semibold text-slate-800">Bio</h3>
            </div>
            <div className="w-full bg-white border border-slate-300 rounded-lg p-6 text-slate-800 font-medium text-lg min-h-[120px] flex items-start">
              <span className="text-left w-full">{profile!.bio || 'No bio provided'}</span>
            </div>
          </div>
        </div>

        {/* Delete Account button */}
        <div className="w-full flex justify-start mt-0">
          <button
            onClick={() => setShowConfirm(true)}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-full font-semibold shadow-sm transition disabled:opacity-60 max-w-xs text-sm"
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete Account'}
          </button>
        </div>

        {/* Popup xác nhận xóa tài khoản giữ nguyên */}
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-xl shadow-xl p-10 max-w-sm w-full flex flex-col">
              <h2 className="text-lg font-bold text-red-600 mb-8">Confirm Delete</h2>
              <p className="text-gray-700 text-base mb-10">Are you sure you want to delete your account? This action cannot be undone.</p>
              <div className="flex justify-end gap-4 mt-3">
                <button
                  className="px-5 py-2 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
                  onClick={() => setShowConfirm(false)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  className="px-5 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700"
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}; 