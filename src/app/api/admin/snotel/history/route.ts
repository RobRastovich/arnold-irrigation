import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { SNOTEL_ELEMENTS, type SnotelElementCode } from '@/lib/snotel/constants'
import { getSnowpackHistory } from '@/lib/snotel/query'

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const monthDay = request.nextUrl.searchParams.get('monthDay') || ''
    const elementParam = request.nextUrl.searchParams.get('element') || 'WTEQ'
    if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(monthDay)) {
      return NextResponse.json({ error: 'monthDay must be MM-DD' }, { status: 400 })
    }
    if (!(SNOTEL_ELEMENTS as readonly string[]).includes(elementParam)) {
      return NextResponse.json({ error: 'element must be WTEQ, PREC, or SNWD' }, { status: 400 })
    }

    const years = await getSnowpackHistory({
      monthDay,
      element: elementParam as SnotelElementCode,
    })
    return NextResponse.json({ monthDay, element: elementParam, years })
  } catch (error: any) {
    console.error('Error fetching SNOTEL history:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
