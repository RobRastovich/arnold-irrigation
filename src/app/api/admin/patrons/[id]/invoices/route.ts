import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { authenticateRequest } from '@/lib/api-auth'

const patronSelect = {
  id: true,
  firstName: true,
  lastName: true,
  legalName: true,
  accountNumber: true,
} as const

// GET all assessments for a patron
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await authenticateRequest(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const patron = await prisma.patron.findUnique({
      where: { id: params.id },
      select: { accountNumber: true },
    })

    if (!patron) {
      return NextResponse.json({ error: 'Patron not found' }, { status: 404 })
    }

    const invoices = await prisma.invoice.findMany({
      where: { accountNumber: patron.accountNumber },
      include: {
        rate: { select: { year: true } },
        patron: { select: patronSelect },
      },
      orderBy: { invoiceDate: 'desc' },
    })

    return NextResponse.json(invoices)
  } catch (error) {
    console.error('Error fetching patron assessments:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
