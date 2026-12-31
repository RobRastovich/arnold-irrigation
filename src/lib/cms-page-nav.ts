import type { CmsPage, NavLink } from '@prisma/client'
import { prisma } from '@/lib/db'

export type PageMenuPlacement = {
  showInNav: boolean
  navGroupId: string | null
  navLabel: string
}

export function cmsPagePath(slug: string) {
  return `/${slug.trim().replace(/^\/+/, '')}`
}

export function slugFromNavUrl(url: string) {
  return url.trim().replace(/^\/+/, '').replace(/\/+$/, '')
}

export function linkMatchesPage(
  link: { url: string; cmsPageId?: string | null },
  page: { id: string; slug: string }
) {
  if (link.cmsPageId && link.cmsPageId === page.id) return true
  if (link.cmsPageId && link.cmsPageId !== page.id) return false
  const path = cmsPagePath(page.slug)
  return link.url === path || link.url === page.slug
}

export function parseMenuPlacement(body: {
  showInNav?: unknown
  navGroupId?: unknown
  navLabel?: unknown
}): Partial<PageMenuPlacement> {
  const placement: Partial<PageMenuPlacement> = {}

  if (body.showInNav !== undefined) {
    placement.showInNav = Boolean(body.showInNav)
  }

  if (body.navGroupId !== undefined) {
    placement.navGroupId =
      typeof body.navGroupId === 'string' && body.navGroupId.trim() ? body.navGroupId.trim() : null
  }

  if (body.navLabel !== undefined) {
    placement.navLabel = typeof body.navLabel === 'string' ? body.navLabel.trim() : ''
  }

  return placement
}

export async function findNavLinkForPage(page: { id: string; slug: string }): Promise<NavLink | null> {
  const byPage = await prisma.navLink.findUnique({ where: { cmsPageId: page.id } })
  if (byPage) return byPage

  const path = cmsPagePath(page.slug)
  return prisma.navLink.findFirst({
    where: {
      cmsPageId: null,
      OR: [{ url: path }, { url: page.slug }],
    },
  })
}

export async function resolvePageMenuPlacement(page: CmsPage): Promise<PageMenuPlacement> {
  const link = await findNavLinkForPage(page)
  if (page.status === 'PUBLISHED' && link) {
    return {
      showInNav: true,
      navGroupId: link.groupId,
      navLabel: link.label,
    }
  }

  return {
    showInNav: page.showInNav,
    navGroupId: page.navGroupId,
    navLabel: page.navLabel || '',
  }
}

async function nextSortOrder(groupId: string | null) {
  const links = await prisma.navLink.findMany({
    where: { groupId },
    select: { sortOrder: true },
  })
  return Math.max(0, ...links.map((link) => link.sortOrder)) + 1
}

export async function syncCmsPageNav(page: CmsPage, previousSlug?: string) {
  const existing =
    (await findNavLinkForPage({ id: page.id, slug: previousSlug || page.slug })) ||
    (previousSlug && previousSlug !== page.slug ? await findNavLinkForPage(page) : null)

  if (existing?.cmsPageId && existing.cmsPageId !== page.id) {
    throw new Error('That menu link belongs to another page')
  }

  const shouldShow = page.status === 'PUBLISHED' && page.showInNav

  if (!shouldShow) {
    if (existing) {
      await prisma.navLink.delete({ where: { id: existing.id } })
    }
    return
  }

  if (page.navGroupId) {
    const group = await prisma.navGroup.findUnique({ where: { id: page.navGroupId } })
    if (!group) {
      throw new Error('Selected menu group was not found')
    }
  }

  const label = (page.navLabel || page.title).trim() || page.title
  const url = cmsPagePath(page.slug)
  const groupChanged = Boolean(existing && existing.groupId !== page.navGroupId)

  if (existing) {
    await prisma.navLink.update({
      where: { id: existing.id },
      data: {
        label,
        url,
        groupId: page.navGroupId,
        cmsPageId: page.id,
        sortOrder: groupChanged ? await nextSortOrder(page.navGroupId) : existing.sortOrder,
      },
    })
    return
  }

  await prisma.navLink.create({
    data: {
      label,
      url,
      groupId: page.navGroupId,
      cmsPageId: page.id,
      sortOrder: await nextSortOrder(page.navGroupId),
      openInNew: false,
    },
  })
}

export async function removeCmsPageNav(page: { id: string; slug: string }) {
  const existing = await findNavLinkForPage(page)
  if (existing) {
    await prisma.navLink.delete({ where: { id: existing.id } })
  }
}

export async function clearPagesForDeletedNavLinks(
  links: Array<{ cmsPageId?: string | null; url: string }>
) {
  const pageIds = Array.from(
    new Set(links.map((link) => link.cmsPageId).filter((id): id is string => Boolean(id)))
  )
  const slugs = Array.from(
    new Set(
      links
        .filter((link) => !link.cmsPageId)
        .map((link) => slugFromNavUrl(link.url))
        .filter(Boolean)
    )
  )

  if (pageIds.length === 0 && slugs.length === 0) return

  await prisma.cmsPage.updateMany({
    where: {
      OR: [
        ...(pageIds.length ? [{ id: { in: pageIds } }] : []),
        ...(slugs.length ? [{ slug: { in: slugs } }] : []),
      ],
    },
    data: { showInNav: false },
  })
}

export async function assertNavGroupExists(navGroupId: string | null | undefined) {
  if (!navGroupId) return
  const group = await prisma.navGroup.findUnique({ where: { id: navGroupId } })
  if (!group) {
    throw new Error('Selected menu group was not found')
  }
}

export async function pagesWithMenuFlags<T extends { id: string; slug: string; status: string; showInNav: boolean }>(
  pages: T[]
) {
  const links = await prisma.navLink.findMany({
    select: { cmsPageId: true, url: true },
  })

  return pages.map((page) => {
    const inMenu =
      page.status === 'PUBLISHED' &&
      links.some((link) => linkMatchesPage(link, page))
    return { ...page, inMenu }
  })
}
