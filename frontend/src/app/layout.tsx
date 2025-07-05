import "./globals.css"
import "./scrollbar.css"
import "../styles/sliders.css"
import { Geist, Geist_Mono } from "next/font/google"
import type { Metadata } from "next"
import GoogleProviderWrapper from "../components/GoogleProviderWrapper"
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "AtomNote - Intelligent Learning System",
  description: "Transform your knowledge into atomic insights with AI-powered spaced repetition and knowledge graphs",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <GoogleProviderWrapper>
          {children}
          <ToastContainer />
        </GoogleProviderWrapper>
      </body>
    </html>
  )
}