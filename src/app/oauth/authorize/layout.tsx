import { Suspense } from 'react'

export default function OAuthAuthorizeLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="min-h-screen bg-gray-100" />}>{children}</Suspense>
}
