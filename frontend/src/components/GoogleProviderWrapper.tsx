'use client'

import { GoogleOAuthProvider } from '@react-oauth/google'

export default function GoogleProviderWrapper({ children }: { children: React.ReactNode }) {
  return (
    <GoogleOAuthProvider clientId="916500698287-g6987pu1vp5uvi51tklkrukcmn8ets00.apps.googleusercontent.com">
      {children}
    </GoogleOAuthProvider>
  )
}
