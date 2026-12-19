import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest } from '@/lib/api-auth'
import { sandboxRefreshStatus } from '@/lib/sandbox-db'
import { refreshSandboxFromProduction } from '@/lib/refresh-sandbox-db'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function GET(request: NextRequest) {
  const user = await authenticateRequest(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (user.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  return NextResponse.json(sandboxRefreshStatus())
}

export async function POST(request: NextRequest) {
  const user = await authenticateRequest(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (user.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let confirm = ''
  try {
    const body = await request.json()
    confirm = String(body?.confirm || '').trim()
  } catch {
    confirm = ''
  }

  if (confirm !== 'REFRESH') {
    return NextResponse.json(
      { error: 'Type REFRESH to confirm overwriting the sandbox database.' },
      { status: 400 }
    )
  }

  try {
    const result = await refreshSandboxFromProduction()
    return NextResponse.json({
      success: true,
      message: `Copied ${result.rowsCopied} rows across ${result.tablesCopied} tables from ${result.sourceDatabase} to ${result.targetDatabase}.`,
      ...result,
    })
  } catch (error: any) {
    console.error('Sandbox refresh failed:', error)
    return NextResponse.json(
      { error: error.message || 'Sandbox refresh failed' },
      { status: 400 }
    )
  }
}
