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
    <div className="mt-3">
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded-lg mb-3 text-sm">
          {error}
        </div>
      )}

      {isConfirming ? (
        <div className="bg-red-50 p-3 rounded-lg">
          <p className="text-red-700 mb-3 text-sm">
            Are you sure you want to delete your account? This action cannot be undone.
          </p>
          <div className="flex space-x-3">
            <button
              onClick={handleDelete}
              disabled={loading}
              className="flex-1 bg-red-600 text-white px-3 py-2 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50 text-sm"
            >
              {loading ? 'Deleting...' : 'Yes, Delete My Account'}
            </button>
            <button
              onClick={() => setIsConfirming(false)}
              disabled={loading}
              className="flex-1 bg-gray-200 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={handleDelete}
          className="w-full bg-red-600 text-white px-3 py-2 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 text-sm"
        >
          Delete Account
        </button>
      )}
    </div>
  );
}; 