import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const groups = await prisma.navGroup.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { id: true, label: true, sortOrder: true },
    })

    return NextResponse.json({ groups })
  } catch (error: any) {
    console.error('Error fetching page menu options:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
