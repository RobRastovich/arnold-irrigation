'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

interface NavLink {
  id: string
  label: string
  url: string
  openInNew: boolean
  sortOrder: number
}

interface NavGroup {
  id: string
  label: string
  sortOrder: number
  links: NavLink[]
}

interface NavData {
  groups: NavGroup[]
  topLevelLinks: NavLink[]
}

export default function Header() {
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [openGroupId, setOpenGroupId] = useState<string | null>(null)
  const [navData, setNavData] = useState<NavData>({ groups: [], topLevelLinks: [] })
  const headerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    setOpenGroupId(null)
    setMobileMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    fetch('/api/navigation')
      .then((r) => r.json())
      .then((data) => setNavData(data))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        setOpenGroupId(null)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenGroupId(null)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  const linkProps = (link: NavLink) => ({
    href: link.url,
    ...(link.openInNew ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
  })

  return (
    <header ref={headerRef} className="bg-primary-800 text-white">
      {/* Top bar */}
      <div className="bg-primary-900 py-2">
        <div className="container mx-auto px-4 flex justify-between items-center text-sm overflow-x-auto">
          <div className="flex gap-4 whitespace-nowrap">
            <Link href="/pay-bill" className="hover:text-primary-300 transition">
              Pay Bill Online
            </Link>
            <Link href="/contact" className="hover:text-primary-300 transition">
              Contact Us
            </Link>
          </div>
        </div>
      </div>

      {/* Main navigation */}
      <nav className="container mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          {/* Logo */}
          <Link href="/">
            <img
              src="/AIDLogo.png"
              alt="Arnold Irrigation District"
              style={{ height: '52px', width: 'auto' }}
            />
          </Link>

          {/* Desktop navigation */}
          <div className="hidden lg:flex items-center gap-6 xl:gap-8">
            <Link href="/" className="hover:text-primary-300 transition font-medium">
              Home
            </Link>

            {/* Top-level links (no group) */}
            {navData.topLevelLinks.map((link) => (
              <Link
                key={link.id}
                {...linkProps(link)}
                className="hover:text-primary-300 transition font-medium"
              >
                {link.label}
              </Link>
            ))}

            {/* Dropdown groups */}
            {navData.groups.map((group) => {
              const expanded = openGroupId === group.id
              const hasLinks = group.links.length > 0
              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    className="hover:text-primary-300 transition font-medium flex items-center gap-1"
                    aria-expanded={expanded}
                    aria-haspopup={hasLinks ? 'menu' : undefined}
                    onClick={() => setOpenGroupId(expanded ? null : group.id)}
                  >
                    {group.label}
                    <svg
                      className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {hasLinks && expanded && (
                    <div className="absolute left-0 top-full z-50 pt-2" role="menu">
                      <div className="w-48 rounded-lg bg-white text-gray-800 shadow-lg">
                        <div className="py-2">
                          {group.links.map((link) => (
                            <Link
                              key={link.id}
                              {...linkProps(link)}
                              role="menuitem"
                              className="block px-4 py-2 hover:bg-primary-50"
                            >
                              {link.label}
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}

            <Link href="/login" className="bg-primary-600 hover:bg-primary-500 px-4 py-2 rounded-lg transition">
              Login
            </Link>
          </div>

          {/* Mobile menu button */}
          <button
            className="lg:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-4 pb-4 border-t border-primary-700 pt-4">
            <div className="flex flex-col gap-2">
              <Link href="/" className="hover:text-primary-300 transition py-2">
                Home
              </Link>
              {navData.topLevelLinks.map((link) => (
                <Link key={link.id} {...linkProps(link)} className="hover:text-primary-300 transition py-2">
                  {link.label}
                </Link>
              ))}
              {navData.groups.map((group) => {
                const expanded = openGroupId === group.id
                return (
                  <div key={group.id} className="border-t border-primary-700/60 pt-2">
                    <button
                      type="button"
                      className="w-full flex items-center justify-between py-2 hover:text-primary-300 transition font-medium"
                      onClick={() => setOpenGroupId(expanded ? null : group.id)}
                      aria-expanded={expanded}
                    >
                      <span>{group.label}</span>
                      <svg
                        className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    {expanded && group.links.map((link) => (
                      <Link
                        key={link.id}
                        {...linkProps(link)}
                        className="block pl-3 py-2 hover:text-primary-300 transition"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )
              })}
              <Link href="/login" className="bg-primary-600 hover:bg-primary-500 px-4 py-2 rounded-lg transition text-center mt-2">
                Login
              </Link>
            </div>
          </div>
        )}
      </nav>
    </header>
  )
}
