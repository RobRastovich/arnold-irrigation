'use client'

import { useEffect, useState } from 'react'

export interface PublicNavLink {
  id: string
  label: string
  url: string
  openInNew: boolean
  sortOrder: number
}

export interface PublicNavGroup {
  id: string
  label: string
  sortOrder: number
  links: PublicNavLink[]
}

export interface PublicNavData {
  groups: PublicNavGroup[]
  topLevelLinks: PublicNavLink[]
}

const emptyNav: PublicNavData = { groups: [], topLevelLinks: [] }

export function usePublicNavigation() {
  const [navData, setNavData] = useState<PublicNavData>(emptyNav)

  useEffect(() => {
    const load = () => {
      fetch('/api/navigation', { cache: 'no-store' })
        .then((response) => response.json())
        .then((data) => setNavData(data))
        .catch(() => {})
    }

    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [])

  return navData
}
