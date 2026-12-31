import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { getSnowpackSummary, listSnotelStations } from '@/lib/snotel/query'
import { isIsoDate } from '@/lib/snotel/dates'

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const date = request.nextUrl.searchParams.get('date') || undefined
    if (date && !isIsoDate(date)) {
      return NextResponse.json({ error: 'date must be YYYY-MM-DD' }, { status: 400 })
    }

    const [summary, stations] = await Promise.all([getSnowpackSummary(date), listSnotelStations()])
    return NextResponse.json({ summary, stations })
  } catch (error: any) {
    console.error('Error fetching SNOTEL summary:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
