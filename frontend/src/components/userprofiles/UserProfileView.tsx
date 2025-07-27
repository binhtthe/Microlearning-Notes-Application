import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { UserProfile } from '@/types/user';
import { userProfileService } from '@/services/userProfileService';
import { toast } from 'react-toastify';
import { Star, Edit3 } from 'lucide-react';
import Notification from '@/components/common/Notification';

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
  const [showSuccess, setShowSuccess] = useState(false);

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
        setShowSuccess(true);
        localStorage.clear();
        setTimeout(() => {
          router.push('/login');
        }, 3000);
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
                className="ml-2 flex items-center justify-center w-10 h-10 p-0 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all duration-200 text-base"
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
        <div className="w-full flex justify-start mt-4">
          <button
            onClick={() => setShowConfirm(true)}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-full font-semibold shadow-sm transition disabled:opacity-60 max-w-xs text-sm"
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete Account'}
          </button>
        </div>

        {/* Delete Account Confirmation Modal */}
        {showConfirm && (
          <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
            <div className="bg-white p-8 rounded-2xl shadow-2xl w-96 max-w-[90vw] flex flex-col items-center animate-fadeIn">
              <h3 className="text-lg font-semibold mb-6 mt-0 flex items-center gap-2 justify-center text-red-700">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Delete Account
              </h3>
              
              <div className="w-full flex flex-col items-center mt-2 gap-4">
                <p className="text-gray-700 text-center text-sm mb-4">
                  Are you sure you want to delete your account? This action cannot be undone and will permanently delete all your data.
                </p>
                
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                  className="px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md disabled:opacity-60 w-3/4 bg-red-600 hover:bg-red-700 flex items-center justify-center gap-2"
                >
                  {deleting ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Deleting...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      Delete Account
                    </>
                  )}
                </button>
                
                <button
                  onClick={() => setShowConfirm(false)}
                  disabled={deleting}
                  className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors w-3/4"
                >
                  Cancel
                </button>
              </div>
            </div>
            <style jsx global>{`
              @keyframes fadeIn {
                from { opacity: 0; transform: translateY(20px); }
                to { opacity: 1; transform: none; }
              }
              .animate-fadeIn { animation: fadeIn 0.25s ease; }
              @keyframes fadeInOverlay {
                from { opacity: 0; }
                to { opacity: 1; }
              }
              .animate-fadeInOverlay { animation: fadeInOverlay 0.25s ease; }
            `}</style>
          </div>
        )}

        {/* Success Notification */}
        {showSuccess && (
          <Notification
            title="Account Deleted Successfully"
            message="Your account has been permanently deleted. You will be redirected to the login page in a few seconds."
            type="success"
            onClose={() => setShowSuccess(false)}
            duration={3000}
          />
        )}
    </div>
  );
}; 