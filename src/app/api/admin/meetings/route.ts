import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { prisma, setCurrentUserId, clearCurrentUserId } from '@/lib/db'
import { parseMeetingPayload, staffDisplayName } from '@/lib/public-meetings'

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const meetings = await prisma.publicMeeting.findMany({
      orderBy: { startsAt: 'desc' },
    })

    return NextResponse.json(meetings)
  } catch (error: any) {
    console.error('Error fetching meetings:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = parseMeetingPayload(await request.json())
    const userName = staffDisplayName(user)
    setCurrentUserId(user.userId, userName)

    const meeting = await prisma.publicMeeting.create({
      data: {
        ...payload,
        createdBy: userName,
        updatedBy: userName,
      },
    })

    return NextResponse.json(meeting, { status: 201 })
  } catch (error: any) {
    console.error('Error creating meeting:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 400 })
  } finally {
    clearCurrentUserId()
  }
}
