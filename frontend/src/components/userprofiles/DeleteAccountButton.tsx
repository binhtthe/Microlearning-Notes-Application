import React, { useState } from 'react';
import { userProfileService } from '@/services/userProfileService';
import Notification from '@/components/common/Notification';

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
  const [showSuccess, setShowSuccess] = useState(false);

  const handleDelete = async () => {
    if (!isConfirming) {
      setIsConfirming(true);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await userProfileService.deleteUserAccount(userId);
      setShowSuccess(true);
      setTimeout(() => {
        onDelete();
      }, 3000);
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
                onClick={handleDelete}
                disabled={loading}
                className="px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md disabled:opacity-60 w-3/4 bg-red-600 hover:bg-red-700 flex items-center justify-center gap-2"
              >
                {loading ? (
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
                onClick={() => setIsConfirming(false)}
                disabled={loading}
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
      ) : showSuccess ? (
        <Notification
          title="Account Deleted Successfully"
          message="Your account has been permanently deleted. You will be redirected to the login page in a few seconds."
          type="success"
          onClose={() => setShowSuccess(false)}
          duration={3000}
        />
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