'use client'

import { useEffect, useMemo, useState, Suspense } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import AdminSidebar from '@/components/AdminSidebar'
import { applyFilters, FILTER_OPERATORS, ListFilter, matchesSearch } from '@/lib/list-filters'
import { getRelatedList } from '@/lib/related-lists'
import { nextSortConfig, sortItems, SortConfig } from '@/lib/sort-utils'

function RelatedListContent() {
  const params = useParams()
  const searchParams = useSearchParams()
  const listKey = String(params.listKey || '')
  const definition = getRelatedList(listKey)

  const parentId = searchParams.get('parentId') || ''
  const parentHref = searchParams.get('parentHref') || '/admin/dashboard'
  const parentName = searchParams.get('parentName') || 'Record'
  const accountNumber = searchParams.get('accountNumber') || undefined

  const [records, setRecords] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<ListFilter[]>([])
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: null, direction: 'asc' })

  useEffect(() => {
    if (!definition || !parentId) {
      setLoading(false)
      return
    }

    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const token = localStorage.getItem('token')
        if (!token) throw new Error('Not signed in')
        const data = await definition.fetchRecords(
          { parentId, parentHref, parentName, accountNumber },
          token
        )
        setRecords(Array.isArray(data) ? data : [])
      } catch (err: any) {
        setError(err.message || 'Failed to load related records')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [definition, parentId, parentHref, parentName, accountNumber])

  const filtered = useMemo(() => {
    if (!definition) return []
    const searched = records.filter((row) =>
      matchesSearch(row, search, definition.getValue, definition.columns.map((column) => column.id))
    )
    const applied = applyFilters(searched, filters, definition.getValue)
    return sortItems(applied, sortConfig, (row, column) => definition.getValue(row, column))
  }, [records, search, filters, sortConfig, definition])

  const addFilter = () => {
    setFilters((current) => [
      ...current,
      { field: definition?.columns[0]?.id || '', operator: 'contains', value: '' },
    ])
  }

  const updateFilter = (index: number, patch: Partial<ListFilter>) => {
    setFilters((current) => current.map((filter, i) => (i === index ? { ...filter, ...patch } : filter)))
  }

  const removeFilter = (index: number) => {
    setFilters((current) => current.filter((_, i) => i !== index))
  }

  if (!definition) {
    return (
      <div className="min-h-screen bg-gray-100 flex">
        <AdminSidebar />
        <div className="flex-1 p-8">
          <p className="text-red-600">Unknown related list.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100 flex">
      <AdminSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-wrap gap-2">
          <div>
            <Link href={parentHref} className="text-sm text-gray-500 hover:text-gray-800">
              ← {parentName}
            </Link>
            <h2 className="text-xl font-semibold text-gray-900 mt-1">
              {definition.title}
              <span className="ml-2 text-sm font-normal text-gray-500">
                {filtered.length} of {records.length}
              </span>
            </h2>
          </div>
        </header>

        <main className="flex-1 p-4 overflow-auto">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-4 border-b border-gray-200 space-y-3">
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search ${definition.title.toLowerCase()}...`}
                className="sf-input w-full max-w-md"
              />

              <div className="space-y-2">
                {filters.map((filter, index) => (
                  <div key={index} className="flex flex-wrap gap-2 items-center">
                    <select
                      value={filter.field}
                      onChange={(event) => updateFilter(index, { field: event.target.value })}
                      className="sf-input"
                    >
                      {definition.columns.map((column) => (
                        <option key={column.id} value={column.id}>
                          {column.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={filter.operator}
                      onChange={(event) => updateFilter(index, { operator: event.target.value })}
                      className="sf-input"
                    >
                      {FILTER_OPERATORS.map((operator) => (
                        <option key={operator.value} value={operator.value}>
                          {operator.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={filter.value}
                      onChange={(event) => updateFilter(index, { value: event.target.value })}
                      placeholder="Value"
                      className="sf-input flex-1 min-w-[8rem]"
                    />
                    <button
                      type="button"
                      onClick={() => removeFilter(index)}
                      className="text-sm text-red-600 hover:text-red-800"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button type="button" onClick={addFilter} className="sf-btn sf-btn-secondary text-xs">
                  + Add filter
                </button>
              </div>
            </div>

            {error && (
              <div className="m-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">{error}</div>
            )}

            {loading ? (
              <p className="p-6 text-gray-500">Loading…</p>
            ) : filtered.length === 0 ? (
              <p className="p-6 text-gray-500">No matching records</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="sf-table">
                  <thead>
                    <tr>
                      {definition.columns.map((column) => (
                        <th key={column.id}>
                          <button
                            type="button"
                            className="uppercase tracking-wide"
                            onClick={() => setSortConfig((current) => nextSortConfig(current, column.id))}
                          >
                            {column.label}
                            {sortConfig.column === column.id ? (sortConfig.direction === 'asc' ? ' ↑' : ' ↓') : ''}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row, index) => {
                      const href = definition.getHref?.(row) || null
                      return (
                        <tr key={row.id || index}>
                          {definition.columns.map((column, columnIndex) => {
                            const value = definition.getValue(row, column.id)
                            const display =
                              value === null || value === undefined || value === ''
                                ? '-'
                                : typeof value === 'number'
                                  ? Number.isInteger(value)
                                    ? String(value)
                                    : value.toFixed(2)
                                  : String(value)
                            const isLink = Boolean(href) && columnIndex === 0
                            return (
                              <td key={column.id}>
                                {isLink && href ? (
                                  <Link
                                    href={href}
                                    target={definition.openInNew ? '_blank' : undefined}
                                    rel={definition.openInNew ? 'noopener noreferrer' : undefined}
                                    className="text-blue-600 hover:text-blue-900"
                                  >
                                    {display}
                                  </Link>
                                ) : (
                                  display
                                )}
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

export default function RelatedListPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-100 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
        </div>
      }
    >
      <RelatedListContent />
    </Suspense>
  )
}
