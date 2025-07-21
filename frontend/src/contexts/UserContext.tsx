'use client';
import React, { createContext, useContext, useState } from 'react';

export interface UserContextType {
  avatar: string | null;
  setAvatar: (avatar: string | null) => void;
}

const UserContext = createContext<UserContextType>({
  avatar: null,
  setAvatar: () => {},
});

export const useUserContext = () => useContext(UserContext);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [avatar, setAvatar] = useState<string | null>(null);

  return (
    <UserContext.Provider value={{ avatar, setAvatar }}>
      {children}
    </UserContext.Provider>
  );
}; 