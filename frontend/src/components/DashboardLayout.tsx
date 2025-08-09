'use client';

import { ReactNode, useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search, Plus, Target, TrendingUp, BarChart3, Network, FileText, Star, ChevronRight,
  ChevronLeft, Settings, Bell, RotateCcw
} from 'lucide-react';
import NotificationBell from './notifications/NotificationBell';

interface Props {
  children: ReactNode;
}

interface JwtPayload {
  Email: string;
  FirstName?: string;
  LastName?: string;
}

export default function DashboardLayout({ children }: Props) {
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      const decoded = jwtDecode<JwtPayload>(token);
      setUserEmail(decoded.Email);
      setUserName(`${decoded.FirstName ?? ''} ${decoded.LastName ?? ''}`.trim());
    }
  }, []);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <header className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
        <div className="flex items-center justify-between px-6 py-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="relative flex items-center space-x-3 group">
              <div className="relative w-10 h-10 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-2xl flex items-center justify-center shadow-lg">
                <div className="relative">
                  <div className="w-2 h-2 bg-white rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"></div>
                  <div className="w-6 h-6 border border-white/60 rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 animate-spin" style={{animationDuration: '8s'}}></div>
                  <div className="w-4 h-4 border border-white/40 rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 rotate-45 animate-spin" style={{animationDuration: '6s', animationDirection: 'reverse'}}></div>
                  <div className="w-1 h-1 bg-white rounded-full absolute -top-0.5 left-1/2 transform -translate-x-1/2 animate-pulse"></div>
                  <div className="w-1 h-1 bg-white rounded-full absolute top-1/2 -right-0.5 transform -translate-y-1/2 animate-pulse" style={{animationDelay: '0.5s'}}></div>
                </div>
              </div>
              <div className="flex flex-col min-w-0">
                <h1 className="text-primary text-xl font-bold">MicroNotes</h1>
                <p className="text-xs text-[var(--muted)] font-medium tracking-wide">Microlearning application</p>
              </div>
            </div>
          </div>

          <div className="flex-1 max-w-xl mx-8">
            <div className="relative group">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[var(--muted)]" />
                <input
                  type="text"
                  placeholder="Search atoms, notes, or concepts..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-20 py-2.5 bg-[var(--accent)] border border-[var(--border)] rounded-xl text-sm placeholder:text-[var(--muted)]"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-1">
            <button className="relative p-2.5 hover:bg-[var(--accent)] rounded-xl">
              <Plus className="w-5 h-5 text-[var(--foreground-secondary)]" />
            </button>
            <NotificationBell
              onViewAll={() => router.push('/notifications')}
              onSettings={() => router.push('/notifications')}
              className="relative"
            />
            <button className="p-2.5 hover:bg-[var(--accent)] rounded-xl">
              <Settings className="w-5 h-5 text-[var(--foreground-secondary)]" />
            </button>
            <div className="relative ml-2">
              <button className="flex items-center space-x-3 pl-3 pr-4 py-2 hover:bg-[var(--accent)] rounded-xl">
                <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md">
                  <span className="text-white font-semibold text-sm">JD</span>
                </div>
                <div className="hidden lg:block text-left">
                  <p className="text-sm font-medium">{userName || userEmail}</p>
                  <p className="text-xs text-[var(--muted)]">Pro Plan</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex relative">
        <aside className={`${sidebarCollapsed ? 'w-20' : 'w-64'} bg-[var(--card)] border-r border-[var(--border)] min-h-[calc(100vh-73px)] transition-all duration-300 relative`}>
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute -right-3 top-6 w-6 h-6 bg-[var(--secondary)] text-white rounded-full flex items-center justify-center border-2 border-white shadow-md z-10"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <div className="p-4">
            {sidebarCollapsed ? (
              <Link href="/notes/create">
                <button className="w-12 h-12 mx-auto flex items-center justify-center bg-[var(--primary)] text-white rounded-xl">
                  <Plus className="w-7 h-7" />
                </button>
              </Link>
            ) : (
              <Link href="/notes/create">
                <button className="w-full flex items-center justify-center space-x-2 bg-[var(--primary)] text-white px-4 py-2 rounded-lg">
                  <Plus className="w-4 h-4" />
                  <span>New Note</span>
                </button>
              </Link>
            )}
          </div>

          <nav className="px-4 space-y-1">
          {!sidebarCollapsed && (
              <div className="mb-4">
                <h3 className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider mb-2">Workspace</h3>
              </div>
            )}
            <Link href="/home" className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} hover:bg-[var(--accent)]`}>
                <BarChart3 className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
                {!sidebarCollapsed && <span>Dashboard</span>}
            </Link>
            <Link href="/notes/by-user" className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} bg-[var(--accent)] text-[var(--primary)] transition-all hover:shadow-sm]`}>
              <FileText className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
              {!sidebarCollapsed && <span>All Notes</span>}
            </Link>
            <Link href="#" className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} hover:bg-[var(--accent)]`}>
              <Network className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
              {!sidebarCollapsed && <span>Knowledge Graph</span>}
            </Link>
            <Link href="/reviews/unified/atomDueReview" className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} hover:bg-[var(--accent)]`}>
              <RotateCcw className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
              {!sidebarCollapsed && <span>Review</span>}
            </Link>
            <Link href="#" className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} hover:bg-[var(--accent)]`}>
              <Target className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
              {!sidebarCollapsed && <span>Recall Studio</span>}
            </Link>
            <Link href="#" className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} hover:bg-[var(--accent)]`}>
              <TrendingUp className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
              {!sidebarCollapsed && <span>Progress</span>}
            </Link> 
            <Link href="#" className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} hover:bg-[var(--accent)]`}>
              <Star className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
              {!sidebarCollapsed && <span>Favorites</span>}
            </Link>
            <Link href="/notifications" className={`flex items-center ${sidebarCollapsed ? 'justify-center h-12 rounded-xl' : 'space-x-3 px-3 py-2 rounded-lg'} hover:bg-[var(--accent)]`}>
              <Bell className={sidebarCollapsed ? "w-6 h-6" : "w-4 h-4"} />
              {!sidebarCollapsed && <span>Notifications</span>}
            </Link>
          </nav>
        </aside>

        <main className="flex-1 p-6 bg-[var(--background-secondary)]">
          {children}
        </main>
      </div>
    </div>
  );
}
