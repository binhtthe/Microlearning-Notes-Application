'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { API_URL } from '@/API/URIB';

export default function LogoutPage() {
  const router = useRouter();

  useEffect(() => {
    const doLogout = async () => {
      try {
        // Kiểm tra xem có phải môi trường client không
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        
        if (token) {
          await axios.post(`${API_URL}/auth/logout`, {}, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          });
        }
      } catch (error) {
        console.error('Logout error:', error);
      } finally {
        // Chỉ thao tác với localStorage khi ở client-side
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('userRole');
        }
        router.push("/login");
      }
    };

    doLogout();
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div>Logging out...</div>
    </div>
  );
}