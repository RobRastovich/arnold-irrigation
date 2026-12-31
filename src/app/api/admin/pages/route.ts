import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { prisma } from '@/lib/db'
import { assertNavGroupExists, pagesWithMenuFlags, parseMenuPlacement, syncCmsPageNav } from '@/lib/cms-page-nav'

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const pages = await prisma.cmsPage.findMany({
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        showInNav: true,
        createdBy: true,
        updatedBy: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return NextResponse.json(await pagesWithMenuFlags(pages))
  } catch (error: any) {
    console.error('Error fetching pages:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { title, slug, content, status, metaTitle, metaDesc } = body
    const placement = parseMenuPlacement(body)

    if (!title || !slug || content === undefined) {
      return NextResponse.json({ error: 'title, slug, and content are required' }, { status: 400 })
    }

    if (placement.showInNav) {
      await assertNavGroupExists(placement.navGroupId)
    }

    const page = await prisma.cmsPage.create({
      data: {
        title,
        slug,
        content,
        status: status || 'DRAFT',
        metaTitle: metaTitle || null,
        metaDesc: metaDesc || null,
        showInNav: placement.showInNav ?? false,
        navGroupId: placement.navGroupId ?? null,
        navLabel: placement.navLabel || null,
        createdBy: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
        updatedBy: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
      },
    })

    await syncCmsPageNav(page)

    return NextResponse.json(page, { status: 201 })
  } catch (error: any) {
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'A page with this slug already exists' }, { status: 409 })
    }
    if (error.message === 'Selected menu group was not found') {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('Error creating page:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
