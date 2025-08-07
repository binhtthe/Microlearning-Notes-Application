import React, { useState, useEffect } from 'react';
import { UserProfile, UpdateUserProfileRequest } from '@/types/user';
import { userProfileService } from '@/services/userProfileService';
import Image from 'next/image';
import { Camera, BookOpen } from 'lucide-react';
import { useUserContext } from '@/contexts/UserContext';

interface UserProfileEditProps {
  userId: string;
  initialProfile: UserProfile;
  onUpdate: (profile: UserProfile) => void;
  onCancel: () => void;
}

export const UserProfileEdit: React.FC<UserProfileEditProps> = ({
  userId,
  initialProfile,
  onUpdate,
  onCancel,
}) => {
  const [formData, setFormData] = useState<UpdateUserProfileRequest>({
    firstName: initialProfile.firstName,
    lastName: initialProfile.lastName,
    email: initialProfile.email,
    avatar: initialProfile.avatar,
    timezone: initialProfile.timezone,
    language: initialProfile.language,
    bio: initialProfile.bio,
  });

  const [loading, setLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{
    firstName?: string;
    lastName?: string;
  }>({});
  const [imagePreview, setImagePreview] = useState<string | null>(initialProfile.avatar || null);
  const [imageError, setImageError] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const { setAvatar, updateUserProfile } = useUserContext();

  // Supported image formats
  const supportedFormats = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  const maxFileSize = 5 * 1024 * 1024; // 5MB

  useEffect(() => {
    setImagePreview(initialProfile.avatar || null);
  }, [initialProfile.avatar]);

  const validateForm = () => {
    const errors: { firstName?: string; lastName?: string } = {};
    
    if (!formData.firstName || formData.firstName.trim() === '') {
      errors.firstName = 'First name is required';
    }
    
    if (!formData.lastName || formData.lastName.trim() === '') {
      errors.lastName = 'Last name is required';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateImageFile = (file: File): string | null => {
    // Check file type
    if (!supportedFormats.includes(file.type)) {
      return 'Please select a valid image file (JPEG, PNG, JPG)';
    }
    
    // Check file size
    if (file.size > maxFileSize) {
      return 'File size must be less than 5MB';
    }
    
    return null;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    
    // Clear validation error when user starts typing
    if (validationErrors[name as keyof typeof validationErrors]) {
      setValidationErrors(prev => ({
        ...prev,
        [name]: undefined
      }));
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Clear previous upload error
      setUploadError(null);
      
      // Validate file
      const validationError = validateImageFile(file);
      if (validationError) {
        setUploadError(validationError);
        // Clear the file input
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        return;
      }

      setLoading(true);
      try {
        // Upload file lên server, nhận về URL
        const response = await userProfileService.uploadUserAvatar(userId, file);
        if (response.success && response.data?.url) {
          const newAvatarUrl = response.data.url;
          setImagePreview(newAvatarUrl);
          setImageError(false);
          setFormData((prev) => ({ ...prev, avatar: newAvatarUrl }));
        } else {
          setUploadError('Failed to upload image. Please try again.');
        }
      } catch{
        setUploadError('An error occurred while uploading the image. Please try again.');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleImageError = () => {
    console.log('Image failed to load, using fallback');
    setImageError(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate form before submitting
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    try {
      const dataToSend = { ...formData, avatar: imagePreview || '' };
      const response = await userProfileService.updateUserProfile(userId, dataToSend);
      if (response.success && response.data) {
        setAvatar(response.data.avatar || null);
        // Update user profile in context
        updateUserProfile(
          response.data.firstName || '',
          response.data.lastName || '',
          response.data.avatar || null
        );
        onUpdate(response.data);
      }
    } catch {
      // handle error
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col items-center p-0">
      <form onSubmit={handleSubmit} className="w-full px-4 mt-0 pt-0">
        {/* Avatar Section */}
        <div className="w-full flex items-center gap-7 mt-0 pt-0 mb-4">
          <div className="w-28 h-28 rounded-xl overflow-hidden ring-2 ring-white shadow-lg flex-shrink-0 ml-0 flex items-center justify-center">
            {imagePreview && !imageError ? (
              <Image
                src={imagePreview}
                alt="Profile Avatar"
                width={112}
                height={112}
                className="rounded-xl object-cover"
                onError={handleImageError}
                unoptimized={true}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold">
                {initialProfile.firstName?.[0]}{initialProfile.lastName?.[0]}
              </div>
            )}
          </div>
          <div className="flex flex-col justify-center">
            <button
              type="button"
              className="flex items-center px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold transition-all duration-200 text-base border border-slate-200"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
            >
              <Camera className="w-5 h-5 mr-2" />
              {loading ? 'Uploading...' : 'Change Avatar'}
            </button>
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              style={{ display: 'none' }}
              onChange={handleImageChange}
            />
            {/* Upload error message */}
            {uploadError && (
              <p className="text-red-500 text-sm mt-2 max-w-xs">{uploadError}</p>
            )}
          </div>
        </div>
        {/* Name Section */}
        <div className="w-full mb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="group">
              <div className="p-0">
                <label className="flex items-center text-base font-semibold text-slate-700 mb-2">
                  <div className="w-2.5 h-2.5 bg-blue-500 rounded-full mr-2"></div>
                  First Name
                </label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  className={`w-full bg-white border rounded-lg focus:ring-2 focus:ring-blue-400 p-3 text-slate-800 font-medium text-base ${
                    validationErrors.firstName 
                      ? 'border-red-500 focus:ring-red-400' 
                      : 'border-slate-300'
                  }`}
                />
                {validationErrors.firstName && (
                  <p className="text-red-500 text-sm mt-1">{validationErrors.firstName}</p>
                )}
              </div>
            </div>
            <div className="group">
              <div className="p-0">
                <label className="flex items-center text-base font-semibold text-slate-700 mb-2">
                  <div className="w-2.5 h-2.5 bg-indigo-500 rounded-full mr-2"></div>
                  Last Name
                </label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  className={`w-full bg-white border rounded-lg focus:ring-2 focus:ring-blue-400 p-3 text-slate-800 font-medium text-base ${
                    validationErrors.lastName 
                      ? 'border-red-500 focus:ring-red-400' 
                      : 'border-slate-300'
                  }`}
                />
                {validationErrors.lastName && (
                  <p className="text-red-500 text-sm mt-1">{validationErrors.lastName}</p>
                )}
              </div>
            </div>
          </div>
        </div>
        {/* Bio Section */}
        <div className="w-full mb-4">
          <div className="flex items-center mb-2">
            <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-emerald-500 rounded-lg flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div className="ml-3">
              <h3 className="text-base font-semibold text-slate-800">About Me</h3>
              <p className="text-slate-500 text-sm">Tell us about yourself</p>
            </div>
          </div>
          <textarea
            name="bio"
            value={formData.bio}
            onChange={handleChange}
            className="w-full bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-400 p-3 text-slate-800 font-medium resize-none text-base"
            rows={4}
            placeholder="Write something about yourself..."
          />
        </div>
        {/* Action Buttons */}
        <div className="flex justify-end space-x-4 pb-2 mt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium transition-all duration-200 text-base"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg font-medium transition-all duration-200 shadow-lg hover:shadow-xl text-base"
            disabled={loading}
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};