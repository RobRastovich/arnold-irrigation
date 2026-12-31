'use client'

import { useEffect, useState } from 'react'
import AdminSidebar from '@/components/AdminSidebar'

interface StationSummary {
  stationTriplet: string
  name: string
  elevationFt: number | null
  wteqIn: number | null
  wteqMedianIn: number | null
  wteqPercentOfMedian: number | null
  precIn: number | null
  precMedianIn: number | null
  precPercentOfMedian: number | null
  snwdIn: number | null
}

interface BasinMetric {
  stationCount: number
  averageValue: number | null
  averageMedian: number | null
  percentOfMedian: number | null
}

interface Summary {
  basinName: string
  plotUrl: string
  asOf: string | null
  waterYear: number | null
  snowWater: BasinMetric | null
  precipitation: BasinMetric | null
  snowDepth: BasinMetric | null
  stations: StationSummary[]
  note?: string
}

function formatInches(value: number | null | undefined) {
  return value == null ? '—' : `${value.toFixed(1)}"`
}

function formatPercent(value: number | null | undefined) {
  return value == null ? '—' : `${Math.round(value)}%`
}

export default function SnowpackPage() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const load = async () => {
    const token = localStorage.getItem('token')
    const response = await fetch('/api/admin/snotel', {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Failed to load snowpack data')
    setSummary(data.summary)
  }

  useEffect(() => {
    load()
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const refresh = async () => {
    setRefreshing(true)
    setError(null)
    setMessage(null)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/admin/snotel/refresh', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Refresh failed')
      setMessage(`Imported ${data.imported} daily values for ${data.beginDate} through ${data.endDate}.`)
      await load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <AdminSidebar />
      <main className="flex-1 p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Upper Deschutes Snowpack</h1>
            <p className="text-gray-600 mt-1">
              NRCS SNOTEL snow water, precipitation, and snow depth for the Upper Deschutes-Crooked basin.
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="sf-btn sf-btn-primary"
          >
            {refreshing ? 'Refreshing…' : 'Refresh from NRCS'}
          </button>
        </div>

        {error && <div className="mb-4 rounded-lg bg-red-50 text-red-700 px-4 py-3">{error}</div>}
        {message && <div className="mb-4 rounded-lg bg-green-50 text-green-800 px-4 py-3">{message}</div>}

        {loading ? (
          <p className="text-gray-500">Loading snowpack data…</p>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-3 mb-6">
              <MetricCard
                title="Snow water equivalent"
                metric={summary?.snowWater}
                asOf={summary?.asOf}
              />
              <MetricCard
                title="Water-year precipitation"
                metric={summary?.precipitation}
                asOf={summary?.asOf}
              />
              <MetricCard
                title="Snow depth"
                metric={summary?.snowDepth}
                asOf={summary?.asOf}
              />
            </div>

            {summary?.note && (
              <p className="mb-4 text-sm text-gray-600">{summary.note}</p>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between gap-3">
                <h2 className="font-semibold text-gray-900">
                  Basin stations{summary?.asOf ? ` · ${summary.asOf}` : ''}
                  {summary?.waterYear ? ` · WY ${summary.waterYear}` : ''}
                </h2>
                {summary?.plotUrl && (
                  <a
                    href={summary.plotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-blue-600 hover:text-blue-800"
                  >
                    NRCS basin plot
                  </a>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 text-left text-gray-600">
                    <tr>
                      <th className="px-4 py-2 font-medium">Station</th>
                      <th className="px-4 py-2 font-medium">Elev</th>
                      <th className="px-4 py-2 font-medium">SWE</th>
                      <th className="px-4 py-2 font-medium">SWE %</th>
                      <th className="px-4 py-2 font-medium">Precip</th>
                      <th className="px-4 py-2 font-medium">Precip %</th>
                      <th className="px-4 py-2 font-medium">Depth</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary?.stations || []).map((station) => (
                      <tr key={station.stationTriplet} className="border-t border-gray-100">
                        <td className="px-4 py-2">
                          <div className="font-medium text-gray-900">{station.name}</div>
                          <div className="text-xs text-gray-500">{station.stationTriplet}</div>
                        </td>
                        <td className="px-4 py-2">{station.elevationFt ? `${Math.round(station.elevationFt)} ft` : '—'}</td>
                        <td className="px-4 py-2">{formatInches(station.wteqIn)}</td>
                        <td className="px-4 py-2">{formatPercent(station.wteqPercentOfMedian)}</td>
                        <td className="px-4 py-2">{formatInches(station.precIn)}</td>
                        <td className="px-4 py-2">{formatPercent(station.precPercentOfMedian)}</td>
                        <td className="px-4 py-2">{station.snwdIn == null ? '—' : `${Math.round(station.snwdIn)}"`}</td>
                      </tr>
                    ))}
                    {(!summary?.stations || summary.stations.length === 0) && (
                      <tr>
                        <td className="px-4 py-6 text-gray-500" colSpan={7}>
                          No station readings stored yet. Refresh from NRCS to download the current water year.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function MetricCard({
  title,
  metric,
  asOf,
}: {
  title: string
  metric: BasinMetric | null | undefined
  asOf: string | null | undefined
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-3xl font-semibold text-gray-900 mt-1">{formatPercent(metric?.percentOfMedian)}</p>
      <p className="text-sm text-gray-600 mt-1">
        {formatInches(metric?.averageValue)} basin average
        {metric?.averageMedian != null ? ` · median ${formatInches(metric.averageMedian)}` : ''}
      </p>
      <p className="text-xs text-gray-400 mt-2">
        {metric?.stationCount ?? 0} stations{asOf ? ` · ${asOf}` : ''}
      </p>
    </div>
  )
}
