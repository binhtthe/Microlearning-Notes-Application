import "./globals.css"
import "./scrollbar.css"
import "../styles/sliders.css"
import { Geist, Geist_Mono } from "next/font/google"
import type { Metadata } from "next"
import GoogleProviderWrapper from "../components/GoogleProviderWrapper"
import { LanguageProvider } from '../contexts/LanguageContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ClientChatWidget from '@/components/ClientChatWidget'
import { UserProvider } from '@/contexts/UserContext';
import TokenRefresher from '@/components/TokenRefresher'

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "MicroNotes - Microlearning Application",
  description: "Transform your knowledge into atomic insights with AI-powered spaced repetition and knowledge graphs",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <GoogleProviderWrapper>
          <LanguageProvider>
            <UserProvider>
              <TokenRefresher />
              {children}
              <ToastContainer />
  
              {/* 👈 Thêm ChatWidget ở đây */}
              <ClientChatWidget />
            </UserProvider>
          </LanguageProvider>
        </GoogleProviderWrapper>
      </body>
    </html>
  )
}