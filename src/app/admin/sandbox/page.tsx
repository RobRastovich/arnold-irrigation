'use client'

import { useEffect, useState } from 'react'
import AdminSidebar from '@/components/AdminSidebar'

type RefreshStatus = {
  enabled: boolean
  reason: string | null
  targetDatabase: string | null
  sourceDatabase: string | null
}

type RefreshResult = {
  success?: boolean
  error?: string
  message?: string
  tablesCopied?: number
  rowsCopied?: number
  elapsedMs?: number
  tableCounts?: Record<string, number>
}

export default function SandboxPage() {
  const [status, setStatus] = useState<RefreshStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [confirmText, setConfirmText] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [result, setResult] = useState<RefreshResult | null>(null)

  useEffect(() => {
    fetchStatus()
  }, [])

  const fetchStatus = async () => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/admin/sandbox/refresh', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load sandbox status')
      setStatus(data)
    } catch (error: any) {
      setStatus({
        enabled: false,
        reason: error.message,
        targetDatabase: null,
        sourceDatabase: null,
      })
    } finally {
      setLoading(false)
    }
  }

  const handleRefresh = async () => {
    if (!confirm('This will erase the sandbox database and replace it with a copy of production. Continue?')) return
    setRefreshing(true)
    setResult(null)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/admin/sandbox/refresh', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ confirm: confirmText }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Refresh failed')
      setResult(data)
      setConfirmText('')
    } catch (error: any) {
      setResult({ error: error.message })
    } finally {
      setRefreshing(false)
    }
  }

  const tableEntries = Object.entries(result?.tableCounts || {}).sort(([a], [b]) => a.localeCompare(b))

  return (
    <div className="min-h-screen bg-gray-100 flex">
      <AdminSidebar />
      <main className="flex-1 p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Sandbox</h1>
            <p className="text-sm text-gray-500 mt-1">
              Refresh this environment’s database from production. Admin only.
            </p>
          </div>

          {loading ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
            </div>
          ) : (
            <>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-3">
                <h2 className="text-base font-semibold text-gray-800">Environment</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-gray-500">This database</dt>
                    <dd className="font-medium text-gray-900">{status?.targetDatabase || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Copy from</dt>
                    <dd className="font-medium text-gray-900">{status?.sourceDatabase || '—'}</dd>
                  </div>
                </dl>
                {!status?.enabled && (
                  <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                    {status?.reason || 'Sandbox refresh is not available here.'}
                  </p>
                )}
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <h2 className="text-base font-semibold text-gray-800">Refresh from production</h2>
                <p className="text-sm text-gray-600">
                  This wipes every table in the sandbox database and copies current production data
                  (patrons, turnouts, assessments, users, and the rest). Production is not changed.
                  People using the sandbox should wait until it finishes.
                </p>
                <label className="block text-sm font-medium text-gray-700">
                  Type <span className="font-mono">REFRESH</span> to enable
                  <input
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    disabled={!status?.enabled || refreshing}
                    className="sf-input w-full mt-1"
                    placeholder="REFRESH"
                    autoComplete="off"
                  />
                </label>
                <button
                  onClick={handleRefresh}
                  disabled={!status?.enabled || refreshing || confirmText !== 'REFRESH'}
                  className="sf-btn sf-btn-danger"
                >
                  {refreshing ? 'Refreshing…' : 'Refresh sandbox from production'}
                </button>
              </div>

              {result && (
                <div
                  className={`rounded-xl border p-6 ${
                    result.error
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-green-50 border-green-200 text-green-900'
                  }`}
                >
                  <p className="font-medium">{result.error || result.message}</p>
                  {result.success && (
                    <p className="text-sm mt-1">
                      {result.tablesCopied} tables, {result.rowsCopied} rows
                      {typeof result.elapsedMs === 'number' ? ` in ${(result.elapsedMs / 1000).toFixed(1)}s` : ''}.
                    </p>
                  )}
                  {tableEntries.length > 0 && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-xs uppercase text-gray-500">
                            <th className="py-1 pr-4">Table</th>
                            <th className="py-1">Rows</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tableEntries.map(([table, count]) => (
                            <tr key={table} className="border-t border-green-200/80">
                              <td className="py-1 pr-4 font-mono">{table}</td>
                              <td className="py-1">{count.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
