import { NextRequest } from 'next/server'
import { generateInternalToken, type JWTPayload } from '@/lib/auth'

type RouteHandler = (request: NextRequest, context?: { params: Record<string, string> }) => Promise<Response>
type RouteModule = Record<string, RouteHandler | undefined>

const ROUTE_LOADERS: Record<string, () => Promise<any>> = {
  '/api/admin/me/features': () => import('@/app/api/admin/me/features/route'),
  '/api/admin/list-views': () => import('@/app/api/admin/list-views/route'),
  '/api/admin/list-views/:id': () => import('@/app/api/admin/list-views/[id]/route'),
  '/api/admin/patrons': () => import('@/app/api/admin/patrons/route'),
  '/api/admin/patrons/:id': () => import('@/app/api/admin/patrons/[id]/route'),
  '/api/admin/patrons/:id/notes': () => import('@/app/api/admin/patrons/[id]/notes/route'),
  '/api/admin/patrons/:id/contacts': () => import('@/app/api/admin/patrons/[id]/contacts/route'),
  '/api/admin/patrons/:id/documents': () => import('@/app/api/admin/patrons/[id]/documents/route'),
  '/api/admin/patrons/:id/documents/presign': () => import('@/app/api/admin/patrons/[id]/documents/presign/route'),
  '/api/admin/patrons/:id/communications': () => import('@/app/api/admin/patrons/[id]/communications/route'),
  '/api/admin/patrons/:id/transactions': () => import('@/app/api/admin/patrons/[id]/transactions/route'),
  '/api/admin/patrons/:id/invoices': () => import('@/app/api/admin/patrons/[id]/invoices/route'),
  '/api/admin/turnouts': () => import('@/app/api/admin/turnouts/route'),
  '/api/admin/turnouts/:id': () => import('@/app/api/admin/turnouts/[id]/route'),
  '/api/admin/turnouts/:id/notes': () => import('@/app/api/admin/turnouts/[id]/notes/route'),
  '/api/admin/transactions': () => import('@/app/api/admin/transactions/route'),
  '/api/admin/transactions/:id': () => import('@/app/api/admin/transactions/[id]/route'),
  '/api/admin/rates': () => import('@/app/api/admin/rates/route'),
  '/api/admin/rates/:id': () => import('@/app/api/admin/rates/[id]/route'),
  '/api/admin/rates/:id/items': () => import('@/app/api/admin/rates/[id]/items/route'),
  '/api/admin/rates/:id/items/:itemId': () => import('@/app/api/admin/rates/[id]/items/[itemId]/route'),
  '/api/admin/rates/:id/generate-assessment': () => import('@/app/api/admin/rates/[id]/generate-assessment/route'),
  '/api/admin/rate-types': () => import('@/app/api/admin/rate-types/route'),
  '/api/admin/rate-types/:id': () => import('@/app/api/admin/rate-types/[id]/route'),
  '/api/admin/invoices': () => import('@/app/api/admin/invoices/route'),
  '/api/admin/invoices/:id': () => import('@/app/api/admin/invoices/[id]/route'),
  '/api/admin/weir-books': () => import('@/app/api/admin/weir-books/route'),
  '/api/admin/weir-books/:id': () => import('@/app/api/admin/weir-books/[id]/route'),
  '/api/admin/weir-books/:id/items': () => import('@/app/api/admin/weir-books/[id]/items/route'),
  '/api/admin/weir-books/:id/items/presign': () => import('@/app/api/admin/weir-books/[id]/items/presign/route'),
  '/api/admin/weir-books/:id/items/:itemId': () => import('@/app/api/admin/weir-books/[id]/items/[itemId]/route'),
  '/api/admin/storage-reports': () => import('@/app/api/admin/storage-reports/route'),
  '/api/admin/storage-reports/:id': () => import('@/app/api/admin/storage-reports/[id]/route'),
  '/api/admin/storage-reports/:id/run': () => import('@/app/api/admin/storage-reports/[id]/run/route'),
  '/api/admin/storage-reports/:id/gages': () => import('@/app/api/admin/storage-reports/[id]/gages/route'),
  '/api/admin/storage-reports/gages/refresh': () => import('@/app/api/admin/storage-reports/gages/refresh/route'),
  '/api/admin/snotel': () => import('@/app/api/admin/snotel/route'),
  '/api/admin/snotel/daily': () => import('@/app/api/admin/snotel/daily/route'),
  '/api/admin/snotel/history': () => import('@/app/api/admin/snotel/history/route'),
  '/api/admin/snotel/refresh': () => import('@/app/api/admin/snotel/refresh/route'),
  '/api/admin/pages': () => import('@/app/api/admin/pages/route'),
  '/api/admin/pages/:id': () => import('@/app/api/admin/pages/[id]/route'),
  '/api/admin/pages/upload': () => import('@/app/api/admin/pages/upload/route'),
  '/api/admin/pages/menu': () => import('@/app/api/admin/pages/menu/route'),
  '/api/admin/meetings': () => import('@/app/api/admin/meetings/route'),
  '/api/admin/meetings/:id': () => import('@/app/api/admin/meetings/[id]/route'),
  '/api/admin/meetings/upload': () => import('@/app/api/admin/meetings/upload/route'),
  '/api/admin/navigation': () => import('@/app/api/admin/navigation/route'),
  '/api/admin/navigation/groups': () => import('@/app/api/admin/navigation/groups/route'),
  '/api/admin/navigation/groups/:id': () => import('@/app/api/admin/navigation/groups/[id]/route'),
  '/api/admin/navigation/links': () => import('@/app/api/admin/navigation/links/route'),
  '/api/admin/navigation/links/:id': () => import('@/app/api/admin/navigation/links/[id]/route'),
  '/api/admin/tickets': () => import('@/app/api/admin/tickets/route'),
  '/api/admin/tickets/:id': () => import('@/app/api/admin/tickets/[id]/route'),
  '/api/admin/tickets/:id/notes': () => import('@/app/api/admin/tickets/[id]/notes/route'),
  '/api/admin/schedulers': () => import('@/app/api/admin/schedulers/route'),
  '/api/admin/schedulers/:id': () => import('@/app/api/admin/schedulers/[id]/route'),
  '/api/admin/schedulers/:id/notes': () => import('@/app/api/admin/schedulers/[id]/notes/route'),
  '/api/admin/schedulers/:id/documents': () => import('@/app/api/admin/schedulers/[id]/documents/route'),
  '/api/admin/schedulers/:id/documents/presign': () => import('@/app/api/admin/schedulers/[id]/documents/presign/route'),
  '/api/admin/audit-logs': () => import('@/app/api/admin/audit-logs/route'),
  '/api/admin/users': () => import('@/app/api/admin/users/route'),
  '/api/admin/users/:id': () => import('@/app/api/admin/users/[id]/route'),
  '/api/admin/users/:id/features': () => import('@/app/api/admin/users/[id]/features/route'),
  '/api/admin/features': () => import('@/app/api/admin/features/route'),
  '/api/admin/features/:id': () => import('@/app/api/admin/features/[id]/route'),
  '/api/admin/features/:id/users': () => import('@/app/api/admin/features/[id]/users/route'),
  '/api/admin/features/:id/users/:userId': () => import('@/app/api/admin/features/[id]/users/[userId]/route'),
  '/api/admin/sandbox/refresh': () => import('@/app/api/admin/sandbox/refresh/route'),
}

function fillPath(route: string, params: Record<string, string>) {
  return route.replace(/:([A-Za-z]+)/g, (_, key) => {
    const value = params[key]
    if (!value) throw new Error(`Missing path parameter ${key}`)
    return encodeURIComponent(value)
  })
}

export async function dispatchAdminApi(
  user: JWTPayload,
  options: {
    method: string
    route: string
    params?: Record<string, string>
    query?: Record<string, string | number | boolean | undefined | null>
    body?: unknown
  }
) {
  const loader = ROUTE_LOADERS[options.route]
  if (!loader) {
    throw new Error(`Unknown admin route ${options.route}`)
  }

  const params = options.params || {}
  const path = fillPath(options.route, params)
  const url = new URL(path, 'http://localhost')
  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value === undefined || value === null || value === '') continue
      url.searchParams.set(key, String(value))
    }
  }

  const token = generateInternalToken({
    userId: user.userId,
    email: user.email,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    timezone: user.timezone,
  })

  const headers = new Headers({
    authorization: `Bearer ${token}`,
  })
  let body: string | undefined
  if (options.body !== undefined && options.method !== 'GET' && options.method !== 'DELETE') {
    headers.set('content-type', 'application/json')
    body = JSON.stringify(options.body)
  } else if (options.body !== undefined && options.method === 'DELETE') {
    headers.set('content-type', 'application/json')
    body = JSON.stringify(options.body)
  }

  const request = new NextRequest(url, {
    method: options.method,
    headers,
    body,
  })

  const routeModule = await loader()
  const handler = routeModule[options.method]
  if (!handler) {
    throw new Error(`Route ${options.route} does not support ${options.method}`)
  }

  const response = await handler(request, { params })
  const text = await response.text()
  let data: unknown = text
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  }
}

export function toolResult(result: { ok: boolean; status: number; data: unknown }) {
  const text = JSON.stringify(result.data, null, 2)
  if (!result.ok) {
    return {
      isError: true,
      content: [{ type: 'text' as const, text: `HTTP ${result.status}: ${text}` }],
    }
  }
  return {
    content: [{ type: 'text' as const, text }],
  }
}
