import { NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  try {
    const groups = await prisma.navGroup.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        links: { orderBy: { sortOrder: 'asc' } },
      },
    })

    const topLevelLinks = await prisma.navLink.findMany({
      where: { groupId: null },
      orderBy: { sortOrder: 'asc' },
    })

    return NextResponse.json(
      { groups, topLevelLinks },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  } catch (error: any) {
    console.error('Error fetching public navigation:', error)
    return NextResponse.json(
      { groups: [], topLevelLinks: [] },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    )
  }
}
