'use client'

import dynamic from 'next/dynamic'

// Dynamically import ChatWidget to prevent SSR issues
const ChatWidget = dynamic(() => import('@/components/chatwidget'), {
  ssr: false,
  loading: () => null
})

export default function ClientChatWidget() {
  return <ChatWidget />
}
