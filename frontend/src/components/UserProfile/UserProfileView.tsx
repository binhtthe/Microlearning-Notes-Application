import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { UserProfile } from '@/types/user';
import { userProfileService } from '@/services/userProfileService';

interface UserProfileViewProps {
  userId: string;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({ userId }) => {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      console.log('Fetching profile for userId:', userId);
      try {
        const response = await userProfileService.getUserProfile(userId);
        console.log('API Response:', response);
        
        if (response.Success && response.Data) {
          console.log('Profile data:', response.Data);
          console.log('Avatar URL from DynamoDB:', response.Data.Avatar);
          setProfile(response.Data);
        } else {
          console.error('Failed response:', response);
          setError(response.Message || 'Failed to fetch profile');
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
        if (error instanceof Error) {
          console.error('Error details:', error.message);
        }
        setError('An error occurred while fetching the profile');
      } finally {
        setLoading(false);
      }
    };

    if (userId) {
      fetchProfile();
    } else {
      console.error('No userId provided');
      setError('No user ID provided');
      setLoading(false);
    }
  }, [userId]);

  const handleEdit = () => {
    console.log('Navigating to:', `/profile/${userId}/edit`);
    router.push(`/profile/${userId}/edit`);
  };

  const handleImageError = () => {
    console.log('Image failed to load, using fallback');
    console.log('Failed image URL:', profile?.Avatar);
    setImageError(true);
  };

  if (loading) return <div>Loading...</div>;
  if (error) return <div className="text-red-500">Error: {error}</div>;
  if (!profile) return <div>No profile found</div>;

  console.log('Rendering with Avatar URL:', profile.Avatar);

  return (
    <div className="max-w-2xl mx-auto p-4">
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex justify-between items-start mb-6">
          <div className="flex items-center space-x-4">
            <div className="relative w-20 h-20 bg-gray-100 rounded-full overflow-hidden">
              {!imageError && profile.Avatar ? (
                <Image
                  src={profile.Avatar}
                  alt="Profile"
                  fill
                  className="rounded-full object-cover"
                  onError={handleImageError}
                  sizes="(max-width: 80px) 100vw, 80px"
                  unoptimized={true}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-indigo-100 text-indigo-500">
                  <span className="text-2xl font-bold">
                    {profile.FirstName?.[0]}{profile.LastName?.[0]}
                  </span>
                </div>
              )}
            </div>
            <div>
              <h2 className="text-2xl font-bold">
                {profile.FirstName} {profile.LastName}
              </h2>
              <p className="text-gray-600">{profile.Email}</p>
            </div>
          </div>
          <button
            onClick={handleEdit}
            className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            Edit Profile
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <h3 className="font-semibold text-gray-700">Account Details</h3>
            <p>Subscription: {profile.SubscriptionTier}</p>
            <p>Verified: {profile.IsVerified ? 'Yes' : 'No'}</p>
            <p>Member since: {new Date(profile.CreatedAt).toLocaleDateString()}</p>
          </div>

          <div>
            <h3 className="font-semibold text-gray-700">Preferences</h3>
            <p>Timezone: {profile.Timezone}</p>
            <p>Language: {profile.Language}</p>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="font-semibold text-gray-700">Bio</h3>
          <p className="mt-2">{profile.Bio || 'No bio provided'}</p>
        </div>
      </div>
    </div>
  );
}; 