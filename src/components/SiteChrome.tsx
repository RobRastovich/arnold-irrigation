'use client'

import { usePathname } from 'next/navigation'
import Header from '@/components/Header'
import Footer from '@/components/Footer'

export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || ''
  const isAdmin = pathname.startsWith('/admin') || pathname.startsWith('/oauth')

  if (isAdmin) {
    return <div className="min-h-screen min-w-0">{children}</div>
  }

  return (
    <>
      <Header />
      <main className="flex-1 min-w-0 overflow-x-auto">{children}</main>
      <Footer />
    </>
  )
}
