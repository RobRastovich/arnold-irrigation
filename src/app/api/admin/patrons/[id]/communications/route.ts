import { NextRequest, NextResponse } from 'next/server'
import { prisma, setCurrentUserId, clearCurrentUserId } from '@/lib/db'
import { authenticateRequest } from '@/lib/api-auth'
import {
  awsErrorMessage,
  resolveRecipient,
  sendEmailMessage,
  sendSmsMessage,
  type CommunicationChannel,
} from '@/lib/communications'

function isChannel(value: unknown): value is CommunicationChannel {
  return value === 'EMAIL' || value === 'SMS'
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await authenticateRequest(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const communications = await prisma.communication.findMany({
      where: { patronId: params.id },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(communications)
  } catch (error) {
    console.error('Error fetching communications:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await authenticateRequest(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const userName = user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.email

  try {
    const body = await request.json()
    const channel = body.channel
    const additionalContactId =
      typeof body.additionalContactId === 'string' && body.additionalContactId.trim()
        ? body.additionalContactId.trim()
        : null
    const subject = typeof body.subject === 'string' ? body.subject.trim() : ''
    const messageBody = typeof body.body === 'string' ? body.body.trim() : ''

    if (!isChannel(channel)) {
      return NextResponse.json({ error: 'Channel must be EMAIL or SMS.' }, { status: 400 })
    }
    if (!messageBody) {
      return NextResponse.json({ error: 'Message body is required.' }, { status: 400 })
    }
    if (channel === 'EMAIL' && !subject) {
      return NextResponse.json({ error: 'Email subject is required.' }, { status: 400 })
    }

    const patron = await prisma.patron.findUnique({
      where: { id: params.id },
      include: { additionalContacts: true },
    })
    if (!patron) {
      return NextResponse.json({ error: 'Patron not found' }, { status: 404 })
    }

    const contact = additionalContactId
      ? patron.additionalContacts.find((item) => item.id === additionalContactId) || null
      : null
    if (additionalContactId && !contact) {
      return NextResponse.json({ error: 'Additional contact not found.' }, { status: 400 })
    }

    const recipient = resolveRecipient(channel, patron, contact)
    if ('error' in recipient) {
      return NextResponse.json({ error: recipient.error }, { status: 400 })
    }

    let status: 'SENT' | 'FAILED' = 'SENT'
    let providerMessageId: string | null = null
    let errorMessage: string | null = null

    try {
      const result =
        channel === 'EMAIL'
          ? await sendEmailMessage({
              to: recipient.recipientAddress,
              subject,
              body: messageBody,
            })
          : await sendSmsMessage({
              to: recipient.recipientAddress,
              body: messageBody,
            })
      providerMessageId = result.messageId
    } catch (error) {
      status = 'FAILED'
      errorMessage = awsErrorMessage(error)
      console.error('Error sending communication:', error)
    }

    setCurrentUserId(user.userId, userName)
    const communication = await prisma.communication.create({
      data: {
        patronId: patron.id,
        additionalContactId: contact?.id || null,
        channel,
        recipientName: recipient.recipientName,
        recipientAddress: recipient.recipientAddress,
        subject: channel === 'EMAIL' ? subject : null,
        body: messageBody,
        status,
        providerMessageId,
        errorMessage,
        sentBy: userName,
        sentById: user.userId,
      },
    })
    clearCurrentUserId()

    if (status === 'FAILED') {
      return NextResponse.json(
        { error: errorMessage || 'Failed to send message.', communication },
        { status: 502 }
      )
    }

    return NextResponse.json(communication, { status: 201 })
  } catch (error: any) {
    clearCurrentUserId()
    console.error('Error creating communication:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
