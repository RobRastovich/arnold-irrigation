import type { Metadata } from 'next'
import './globals.css'
import SiteChrome from '@/components/SiteChrome'

export const metadata: Metadata = {
  title: 'Arnold Irrigation District',
  description: 'Irrigation Management System',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="flex flex-col min-h-screen overflow-x-auto">
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  )
}
