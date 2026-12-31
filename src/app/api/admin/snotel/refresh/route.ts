import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { clearCurrentUserId, setCurrentUserId } from '@/lib/db'
import { defaultRefreshRange } from '@/lib/snotel/query'
import { refreshSnotelData } from '@/lib/snotel/ingest'

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json().catch(() => ({}))
    const defaults = defaultRefreshRange()
    const beginDate = String(body.beginDate || defaults.beginDate)
    const endDate = String(body.endDate || defaults.endDate)

    const userName = user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.email
    setCurrentUserId(user.userId, userName)

    const result = await refreshSnotelData({ beginDate, endDate })
    clearCurrentUserId()
    return NextResponse.json({
      ...result,
      source: 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data',
      note: 'Daily SNOTEL values are provisional and may be revised by NRCS.',
    })
  } catch (error: any) {
    clearCurrentUserId()
    console.error('Error refreshing SNOTEL data:', error)
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 })
  }
}
