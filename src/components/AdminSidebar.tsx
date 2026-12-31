'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAdminFeatures, visibleAdminMenuItems } from '@/components/AdminFeatureContext'
import AdminEnvBadge from '@/components/AdminEnvBadge'

const MENU_GROUPS: { id: string; label: string; keys: string[] }[] = [
  { id: 'office', label: 'Office', keys: ['patrons', 'turnouts', 'rates', 'invoices'] },
  { id: 'operations', label: 'Operations', keys: ['weir-books', 'storage-reports', 'snowpack'] },
  { id: 'website', label: 'Website', keys: ['pages', 'meetings', 'navigation'] },
  { id: 'support', label: 'Support', keys: ['tickets', 'schedulers'] },
  { id: 'system', label: 'System', keys: ['audit-logs', 'users', 'features', 'sandbox'] },
]

type MenuItem = {
  name: string
  icon: string
  href: string
  key: string
}

function itemIsActive(item: MenuItem, pathname: string) {
  return pathname === item.href || pathname.startsWith(item.href + '/')
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  )
}

export default function AdminSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { featureKeys, role } = useAdminFeatures()
  const menuItems = visibleAdminMenuItems(featureKeys, role)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const ungrouped = useMemo(
    () => menuItems.filter((item) => !MENU_GROUPS.some((group) => group.keys.includes(item.key))),
    [menuItems]
  )

  const groups = useMemo(
    () =>
      MENU_GROUPS.map((group) => ({
        ...group,
        items: menuItems.filter((item) => group.keys.includes(item.key)),
      })).filter((group) => group.items.length > 0),
    [menuItems]
  )

  const activeGroupId = useMemo(() => {
    const match = groups.find((group) => group.items.some((item) => itemIsActive(item, pathname)))
    return match?.id ?? null
  }, [groups, pathname])

  const [openGroupIds, setOpenGroupIds] = useState<string[]>(() =>
    activeGroupId ? [activeGroupId] : groups.map((group) => group.id)
  )

  useEffect(() => {
    if (!activeGroupId) return
    setOpenGroupIds((current) =>
      current.includes(activeGroupId) ? current : [...current, activeGroupId]
    )
  }, [activeGroupId])

  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  useEffect(() => {
    document.body.classList.add('admin-mobile-nav')
    return () => document.body.classList.remove('admin-mobile-nav')
  }, [])

  useEffect(() => {
    if (!drawerOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [drawerOpen])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    router.push('/admin/login')
  }

  const toggleGroup = (id: string) => {
    setOpenGroupIds((current) =>
      current.includes(id) ? current.filter((groupId) => groupId !== id) : [...current, id]
    )
  }

  const renderLink = (item: MenuItem) => {
    const isActive = itemIsActive(item, pathname)
    return (
      <Link
        key={item.key}
        href={item.href}
        onClick={() => setDrawerOpen(false)}
        className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition ${
          isActive
            ? 'bg-gray-800 text-white'
            : 'hover:bg-gray-800 text-gray-300 hover:text-white'
        }`}
      >
        <span className="text-xl">{item.icon}</span>
        <span className="font-medium">{item.name}</span>
      </Link>
    )
  }

  const nav = (
    <>
      <div className="p-4 border-b border-gray-700 flex items-center justify-between gap-2">
        <div className="flex flex-col items-start gap-1">
          <img
            src="/AquaCore.png"
            alt="AquaCore"
            style={{ width: '168px', height: 'auto' }}
          />
          <p className="text-xs text-gray-400 pl-1">Admin Portal</p>
          <div className="pl-1 mt-1">
            <AdminEnvBadge variant="dark" />
          </div>
        </div>
        <button
          type="button"
          className="lg:hidden text-gray-300 hover:text-white p-2 rounded-lg hover:bg-gray-800"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {ungrouped.map(renderLink)}

        {groups.map((group) => {
          const expanded = openGroupIds.includes(group.id)
          return (
            <div key={group.id} className="pt-2">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={expanded}
                className="w-full flex items-center justify-between px-3 py-2.5 text-sm font-semibold text-gray-200 hover:text-white rounded-lg hover:bg-gray-800"
              >
                <span>{group.label}</span>
                <Chevron open={expanded} />
              </button>
              {expanded && <div className="mt-1 space-y-1">{group.items.map(renderLink)}</div>}
            </div>
          )
        })}
      </nav>

      <div className="p-4 border-t border-gray-700">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-800 transition text-gray-300 hover:text-white w-full"
        >
          <span className="text-xl">🚪</span>
          <span className="font-medium">Logout</span>
        </button>
      </div>
    </>
  )

  return (
    <>
      <div className="lg:hidden fixed inset-x-0 top-0 z-40 h-12 bg-gray-900 text-white flex items-center px-2 gap-2 shadow">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="p-2 rounded-lg hover:bg-gray-800"
          aria-label="Open menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <img src="/AquaCore.png" alt="AquaCore" className="h-7 w-auto" />
        <div className="ml-auto pr-2">
          <AdminEnvBadge variant="dark" />
        </div>
      </div>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-gray-900 text-white flex flex-col shadow-2xl">
            {nav}
          </aside>
        </div>
      )}

      <aside className="hidden lg:flex w-64 shrink-0 bg-gray-900 text-white flex-col min-h-screen">
        {nav}
      </aside>
    </>
  )
}
