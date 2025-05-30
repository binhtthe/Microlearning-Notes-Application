"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  
  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: 'fa-home' },
    { name: 'Notes', path: '/dashboard/notes', icon: 'fa-book' },
    { name: 'Review', path: '/dashboard/review', icon: 'fa-sync' },
    { name: 'Knowledge Graph', path: '/dashboard/knowledge', icon: 'fa-project-diagram' },
    { name: 'Profile', path: '/dashboard/profile', icon: 'fa-user' },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white shadow-md hidden md:block">
        <div className="p-4 border-b">
          <h1 className="text-xl font-bold text-blue-600">NoteSprint</h1>
        </div>
        <nav className="p-4">
          <ul className="space-y-2">
            {navItems.map((item) => (
              <li key={item.path}>
                <Link 
                  href={item.path}
                  className={`flex items-center p-3 rounded-md transition-colors ${
                    pathname === item.path 
                      ? 'bg-blue-50 text-blue-600' 
                      : 'hover:bg-gray-100'
                  }`}
                >
                  <i className={`fas ${item.icon} w-5 mr-3`}></i>
                  <span>{item.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 bg-white shadow-sm z-10">
        <div className="flex items-center justify-between p-4">
          <h1 className="text-xl font-bold text-blue-600">NoteSprint</h1>
          <button className="p-2 rounded-md hover:bg-gray-100">
            <i className="fas fa-bars"></i>
          </button>
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1 md:ml-64 md:pt-0 pt-16">
        {children}
      </main>
    </div>
  );
}
