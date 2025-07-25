'use client'

import dynamic from 'next/dynamic'

// Dynamically import ChatWidget to prevent SSR issues
const ChatWidget = dynamic(() => import('@/components/chatcomponent'), {
  ssr: false,
  loading: () => null
})
//hh
export default function ClientChatWidget() {
  return <ChatWidget />
}
