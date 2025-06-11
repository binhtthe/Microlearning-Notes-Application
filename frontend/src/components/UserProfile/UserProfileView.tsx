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
        
        if (response.success && response.data) {
          console.log('Profile data:', response.data);
          console.log('Avatar URL from DynamoDB:', response.data.avatar);
          setProfile(response.data);
        } else {
          console.error('Failed response:', response);
          setError(response.message || 'Failed to fetch profile');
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
    console.log('Failed image URL:', profile?.avatar);
    setImageError(true);
  };

  if (loading) return <div>Loading...</div>;
  if (error) return <div className="text-red-500">Error: {error}</div>;
  if (!profile) return <div>No profile found</div>;

  console.log('Rendering with Avatar URL:', profile.avatar);

  return (
    <div className="max-w-2xl mx-auto p-4">
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex justify-between items-start mb-6">
          <div className="flex items-center space-x-4">
            <div className="relative w-20 h-20 bg-gray-100 rounded-full overflow-hidden">
              {!imageError && profile.avatar ? (
                <Image
                  src={profile.avatar}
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
                    {profile.firstName?.[0]}{profile.lastName?.[0]}
                  </span>
                </div>
              )}
            </div>
            <div>
              <h2 className="text-2xl font-bold">
                {profile.firstName} {profile.lastName}
              </h2>
              <p className="text-gray-600">{profile.email}</p>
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
            <p>Member since: {new Date(profile.createdAt).toLocaleDateString()}</p>
            <p>Last updated: {new Date(profile.updatedAt).toLocaleDateString()}</p>
          </div>

          <div>
            <h3 className="font-semibold text-gray-700">Preferences</h3>
            <p>Timezone: {profile.timezone || 'Not set'}</p>
            <p>Language: {profile.language || 'Not set'}</p>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="font-semibold text-gray-700">Bio</h3>
          <p className="mt-2">{profile.bio || 'No bio provided'}</p>
        </div>
      </div>
    </div>
  );
}; 