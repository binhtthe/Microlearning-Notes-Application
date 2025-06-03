import React, { useState } from 'react';
import { userProfileService } from '@/services/userProfileService';

interface DeleteAccountButtonProps {
  userId: string;
  onDelete: () => void;
}

export const DeleteAccountButton: React.FC<DeleteAccountButtonProps> = ({
  userId,
  onDelete,
}) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!isConfirming) {
      setIsConfirming(true);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await userProfileService.deleteUserAccount(userId);
      onDelete();
    } catch (error) {
      console.error('Failed to delete account:', error);
      setError('An error occurred while deleting the account');
      setIsConfirming(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-6">
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {isConfirming ? (
        <div className="bg-red-50 p-4 rounded-lg">
          <p className="text-red-700 mb-4">
            Are you sure you want to delete your account? This action cannot be undone.
          </p>
          <div className="flex space-x-4">
            <button
              onClick={handleDelete}
              disabled={loading}
              className="flex-1 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {loading ? 'Deleting...' : 'Yes, Delete My Account'}
            </button>
            <button
              onClick={() => setIsConfirming(false)}
              disabled={loading}
              className="flex-1 bg-gray-200 text-gray-700 px-4 py-2 rounded hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={handleDelete}
          className="w-full bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
        >
          Delete Account
        </button>
      )}
    </div>
  );
}; 