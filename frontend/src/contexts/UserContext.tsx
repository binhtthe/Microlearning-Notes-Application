'use client';
import React, { createContext, useContext, useState } from 'react';

export interface UserContextType {
  avatar: string | null;
  setAvatar: (avatar: string | null) => void;
  userName: string;
  setUserName: (userName: string) => void;
  updateUserProfile: (firstName: string, lastName: string, avatar?: string | null) => void;
}

const UserContext = createContext<UserContextType>({
  avatar: null,
  setAvatar: () => {},
  userName: '',
  setUserName: () => {},
  updateUserProfile: () => {},
});

export const useUserContext = () => useContext(UserContext);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [avatar, setAvatar] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');

  const updateUserProfile = (firstName: string, lastName: string, avatar?: string | null) => {
    const fullName = `${firstName} ${lastName}`.trim();
    setUserName(fullName);
    if (avatar !== undefined) {
      setAvatar(avatar);
    }
  };

  return (
    <UserContext.Provider value={{ 
      avatar, 
      setAvatar, 
      userName, 
      setUserName,
      updateUserProfile 
    }}>
      {children}
    </UserContext.Provider>
  );
}; 