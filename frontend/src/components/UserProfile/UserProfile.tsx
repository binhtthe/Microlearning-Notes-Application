import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UserProfile } from '@/types/user';
import { userProfileService } from '@/services/userProfileService';
import styles from './UserProfile.module.css';

interface UserProfileProps {
  user: UserProfile;
  onUpdate: (updatedUser: UserProfile) => void;
}

export default function UserProfile({ user, onUpdate }: UserProfileProps) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [editedUser, setEditedUser] = useState<UserProfile>(user);

  const handleEdit = () => {
    console.log('Navigating to:', `/profile/${user.UserId}/edit`);
    router.push(`/profile/${user.UserId}/edit`);
  };

  const handleSave = async () => {
    try {
      const response = await userProfileService.updateUserProfile(user.UserId, editedUser);
      if (response.Success && response.Data) {
        onUpdate(response.Data);
        setIsEditing(false);
      } else {
        console.error('Error updating user:', response.Error);
      }
    } catch (error) {
      console.error('Error updating user:', error);
    }
  };

  const handleCancel = () => {
    setEditedUser(user);
    setIsEditing(false);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>User Profile</h1>
        <button 
          onClick={handleEdit} 
          className={styles.button}
          type="button"
        >
          Edit Profile
        </button>
      </div>

      <div className={styles.profileSection}>
        <div className={styles.profileItem}>
          <span className={styles.label}>Email:</span>
          <span className={styles.value}>{user.Email}</span>
        </div>
        <div className={styles.profileItem}>
          <span className={styles.label}>First Name:</span>
          <span className={styles.value}>{user.FirstName}</span>
        </div>
        <div className={styles.profileItem}>
          <span className={styles.label}>Last Name:</span>
          <span className={styles.value}>{user.LastName}</span>
        </div>
        <div className={styles.profileItem}>
          <span className={styles.label}>Subscription:</span>
          <span className={styles.value}>{user.SubscriptionTier}</span>
        </div>
      </div>

      {isEditing && (
        <div className={styles.buttonGroup}>
          <button onClick={handleSave} className={styles.button}>
            Save Changes
          </button>
          <button onClick={handleCancel} className={styles.buttonSecondary}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
} 