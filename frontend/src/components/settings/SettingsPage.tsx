'use client';

import React, { useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';
import { Settings, Lock, Globe, User } from 'lucide-react';
import PreferenceSection from './sections/PreferenceSection';
import ChangePasswordSection from './sections/ChangePasswordSection';
import LanguageSection from './sections/LanguageSection';

type MenuItem = 'preference' | 'changepass' | 'language';

interface DecodedToken {
  email?: string;
  role?: string;
  firstname?: string;
  lastname?: string;
}

const SettingsPage: React.FC = () => {
  const [activeMenu, setActiveMenu] = useState<MenuItem>('preference');
  const [userInfo, setUserInfo] = useState<DecodedToken | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const decoded: DecodedToken = jwtDecode(token);
        setUserInfo(decoded);
      } catch (error) {
        console.error('Failed to decode token:', error);
      }
    }
  }, []);

  const menuItems = [
    { id: 'preference' as MenuItem, label: 'Preference', icon: Settings },
    { id: 'changepass' as MenuItem, label: 'Change Password', icon: Lock },
    { id: 'language' as MenuItem, label: 'Language', icon: Globe }
  ];

  const renderContent = () => {
    switch (activeMenu) {
      case 'preference':
        return <PreferenceSection />;
      case 'changepass':
        return <ChangePasswordSection />;
      case 'language':
        return <LanguageSection />;
      default:
        return null;
    }
  };

  return (
    <div className="h-full w-full bg-gray-50">
      <div className="w-full h-full px-0">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="flex min-h-[700px]">
            {/* Sidebar */}
            <div className="w-80 bg-gradient-to-br from-gray-50 to-gray-100 border-r border-gray-200 flex flex-col">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                      <User className="w-6 h-6 text-white" />
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 truncate">
                      {userInfo?.firstname || ''} {userInfo?.lastname || ''}
                    </h3>
                    <p className="text-sm text-gray-500 truncate">{userInfo?.email}</p>
                  </div>
                </div>
              </div>

              <nav className="flex-1 p-6">
                <ul className="space-y-2">
                  {menuItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.id}>
                        <button
                          onClick={() => setActiveMenu(item.id)}
                          className={`w-full flex items-center space-x-3 px-4 py-3 text-left rounded-xl transition-all duration-200 ${
                            activeMenu === item.id
                              ? 'bg-blue-50 text-blue-700 shadow-sm border border-blue-200'
                              : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                          <span className="font-medium">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-white">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Settings className="w-5 h-5 text-blue-600" />
                  </div>
                  <h1 className="text-xl font-bold text-gray-900">Settings</h1>
                </div>
              </div>
              <div className="flex-1 p-6 overflow-y-auto bg-gray-50">
                {renderContent()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
