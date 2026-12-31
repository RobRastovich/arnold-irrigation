import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { prisma, setCurrentUserId, clearCurrentUserId } from '@/lib/db'
import { parseMeetingPayload, staffDisplayName } from '@/lib/public-meetings'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const meeting = await prisma.publicMeeting.findUnique({ where: { id: params.id } })
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 })
    }

    return NextResponse.json(meeting)
  } catch (error: any) {
    console.error('Error fetching meeting:', error)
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

    const existing = await prisma.publicMeeting.findUnique({ where: { id: params.id } })
    if (!existing) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 })
    }

    const payload = parseMeetingPayload(await request.json(), existing)
    const userName = staffDisplayName(user)
    setCurrentUserId(user.userId, userName)

    const meeting = await prisma.publicMeeting.update({
      where: { id: params.id },
      data: {
        ...payload,
        updatedBy: userName,
      },
    })

    return NextResponse.json(meeting)
  } catch (error: any) {
    if (error.code === 'P2025') {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 })
    }
    console.error('Error updating meeting:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 400 })
  } finally {
    clearCurrentUserId()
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

    const userName = staffDisplayName(user)
    setCurrentUserId(user.userId, userName)

    await prisma.publicMeeting.delete({ where: { id: params.id } })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    if (error.code === 'P2025') {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 })
    }
    console.error('Error deleting meeting:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  } finally {
    clearCurrentUserId()
  }
}
