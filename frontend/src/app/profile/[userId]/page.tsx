'use client';

import React, { useState } from 'react';
import { UserProfileView } from '@/components/UserProfile/UserProfileView';
import { UserProfileEdit } from '@/components/UserProfile/UserProfileEdit';
import { DeleteAccountButton } from '@/components/UserProfile/DeleteAccountButton';
import { UserProfile } from '@/types/user';
import { useRouter, useParams } from 'next/navigation';

export default function ProfilePage() {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const router = useRouter();
  const params = useParams();
  const userId = params.userId as string;

  const handleUpdate = (updatedProfile: UserProfile) => {
    setProfile(updatedProfile);
    setIsEditing(false);
  };

  const handleDelete = () => {
    // Redirect to home page or login page after account deletion
    router.push('/');
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Profile</h1>
        </div>

        {isEditing && profile ? (
          <UserProfileEdit
            userId={userId}
            initialProfile={profile}
            onUpdate={handleUpdate}
          />
        ) : (
          <>
            <UserProfileView userId={userId} />
            <div className="mt-8">
              <DeleteAccountButton userId={userId} onDelete={handleDelete} />
            </div>
          </>
        )}
      </div>
    </div>
  );
} 