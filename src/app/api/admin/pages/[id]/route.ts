import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import {
  assertNavGroupExists,
  parseMenuPlacement,
  removeCmsPageNav,
  resolvePageMenuPlacement,
  syncCmsPageNav,
} from '@/lib/cms-page-nav'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const page = await prisma.cmsPage.findUnique({ where: { id: params.id } })
    if (!page) {
      return NextResponse.json({ error: 'Page not found' }, { status: 404 })
    }

    const placement = await resolvePageMenuPlacement(page)
    return NextResponse.json({ ...page, ...placement })
  } catch (error: any) {
    console.error('Error fetching page:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const existing = await prisma.cmsPage.findUnique({ where: { id: params.id } })
    if (!existing) {
      return NextResponse.json({ error: 'Page not found' }, { status: 404 })
    }

    const body = await request.json()
    const { title, slug, content, status, metaTitle, metaDesc } = body
    const placement = parseMenuPlacement(body)
    const currentPlacement = await resolvePageMenuPlacement(existing)

    if (!title || !slug || content === undefined) {
      return NextResponse.json({ error: 'title, slug, and content are required' }, { status: 400 })
    }

    const nextShowInNav = placement.showInNav ?? currentPlacement.showInNav
    const nextNavGroupId =
      placement.navGroupId !== undefined ? placement.navGroupId : currentPlacement.navGroupId
    if (nextShowInNav) {
      await assertNavGroupExists(nextNavGroupId)
    }

    const page = await prisma.cmsPage.update({
      where: { id: params.id },
      data: {
        title,
        slug,
        content,
        status,
        metaTitle: metaTitle || null,
        metaDesc: metaDesc || null,
        showInNav: placement.showInNav ?? currentPlacement.showInNav,
        navGroupId: placement.navGroupId !== undefined ? placement.navGroupId : currentPlacement.navGroupId,
        navLabel:
          placement.navLabel !== undefined
            ? placement.navLabel || null
            : currentPlacement.navLabel || existing.navLabel,
        updatedBy: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
      },
    })

    await syncCmsPageNav(page, existing.slug)

    const resolved = await resolvePageMenuPlacement(page)
    return NextResponse.json({ ...page, ...resolved })
  } catch (error: any) {
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'A page with this slug already exists' }, { status: 409 })
    }
    if (error.code === 'P2025') {
      return NextResponse.json({ error: 'Page not found' }, { status: 404 })
    }
    if (error.message === 'Selected menu group was not found') {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('Error updating page:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const page = await prisma.cmsPage.findUnique({ where: { id: params.id } })
    if (!page) {
      return NextResponse.json({ error: 'Page not found' }, { status: 404 })
    }

    await removeCmsPageNav(page)
    await prisma.cmsPage.delete({ where: { id: params.id } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error.code === 'P2025') {
      return NextResponse.json({ error: 'Page not found' }, { status: 404 })
    }
    console.error('Error deleting page:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
