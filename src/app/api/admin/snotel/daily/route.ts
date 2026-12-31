import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { SNOTEL_ELEMENTS, type SnotelElementCode } from '@/lib/snotel/constants'
import { isIsoDate } from '@/lib/snotel/dates'
import { getSnotelDaily, SNOTEL_DAILY_LIMIT } from '@/lib/snotel/query'

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const beginDate = request.nextUrl.searchParams.get('beginDate') || ''
    const endDate = request.nextUrl.searchParams.get('endDate') || ''
    const elementParam = request.nextUrl.searchParams.get('element') || undefined
    const stationTriplet = request.nextUrl.searchParams.get('stationTriplet') || undefined

    if (!isIsoDate(beginDate) || !isIsoDate(endDate)) {
      return NextResponse.json({ error: 'beginDate and endDate must be YYYY-MM-DD' }, { status: 400 })
    }
    if (elementParam && !(SNOTEL_ELEMENTS as readonly string[]).includes(elementParam)) {
      return NextResponse.json({ error: 'element must be WTEQ, PREC, or SNWD' }, { status: 400 })
    }

    const rows = await getSnotelDaily({
      beginDate,
      endDate,
      element: elementParam as SnotelElementCode | undefined,
      stationTriplet,
    })
    return NextResponse.json({
      beginDate,
      endDate,
      count: rows.length,
      truncated: rows.length === SNOTEL_DAILY_LIMIT,
      values: rows,
    })
  } catch (error: any) {
    console.error('Error fetching SNOTEL daily values:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
