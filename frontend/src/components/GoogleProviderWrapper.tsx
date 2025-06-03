'use client'

import { GoogleOAuthProvider } from '@react-oauth/google'

export default function GoogleProviderWrapper({ children }: { children: React.ReactNode }) {
  return (
    <GoogleOAuthProvider clientId="302233547078-85ie9q3vj3ldvs17a3dqmacccvhhp9un.apps.googleusercontent.com">
      {children}
    </GoogleOAuthProvider>
  )
}
