'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import AdminSidebar from '@/components/AdminSidebar'
import ListViewModal from '@/components/ListViewModal'
import { sortItems, nextSortConfig, SortConfig } from '@/lib/sort-utils'
import { containsWholeWord, matchesAnyWholeWord } from '@/lib/list-filters'

interface Turnout {
  id: string
  accountNumber: string
  canal: string
  gate: string
  use?: string
  split?: string
  status?: string
  deliveredAcres: number
  acresOwned: number
  taxLotNumber: string
  legalDescription: string
  deliveryAddress?: string
  deliveryName?: string
  deliveryPhone?: string
  weirMemo?: string
  riverLease?: boolean | null
  patron?: {
    id: string
    firstName?: string
    lastName?: string
    legalName?: string
  }
}

export default function TurnoutsPage() {
  const router = useRouter()
  const [turnouts, setTurnouts] = useState<Turnout[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [listViews, setListViews] = useState<any[]>([])
  const [selectedView, setSelectedView] = useState<any>(null)
  const [editingView, setEditingView] = useState<any>(null)
  const [showListViewModal, setShowListViewModal] = useState(false)
  const [sortConfig, setSortConfig] = useState<SortConfig>({ column: null, direction: 'asc' })

  const availableColumns = [
    { id: 'accountNumber', label: 'Account #' },
    { id: 'patronName', label: 'Patron' },
    { id: 'canalGate', label: 'Canal/Gate' },
    { id: 'use', label: 'Use' },
    { id: 'status', label: 'Status' },
    { id: 'split', label: 'Split' },
    { id: 'deliveredAcres', label: 'Delivered Acres' },
    { id: 'acresOwned', label: 'Acres Owned' },
    { id: 'taxLotNumber', label: 'Tax Lot' },
    { id: 'legalDescription', label: 'Legal Description' },
    { id: 'deliveryName', label: 'Delivery Name' },
    { id: 'deliveryAddress', label: 'Delivery Address' },
    { id: 'riverLease', label: 'River Lease' },
  ]

  useEffect(() => {
    fetchTurnouts()
    fetchListViews(true)
  }, [])

  const fetchTurnouts = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/admin/turnouts', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error('Failed to fetch turnouts')
      }

      const data = await response.json()
      setTurnouts(data)
    } catch (err) {
      setError('Error loading turnouts')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchListViews = async (autoSelectDefault = false) => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/admin/list-views?entityType=turnout', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        setListViews(data)
        if (autoSelectDefault) {
          const defaultView = data.find((v: any) => v.isDefault)
          if (defaultView) setSelectedView(defaultView)
        }
      }
    } catch (error) {
      console.error('Error fetching list views:', error)
    }
  }

  const applyFilters = (turnouts: any[], filters: any[]) => {
    return turnouts.filter((turnout) => {
      return filters.every((filter) => {
        if (!filter.field || filter.value === '') return true
        const value = turnout[filter.field] ?? ''
        const filterValue = filter.value

        switch (filter.operator) {
          case 'equals':
            return String(value).toLowerCase() === filterValue.toLowerCase()
          case 'not_equals':
            return String(value).toLowerCase() !== filterValue.toLowerCase()
          case 'contains':
            return containsWholeWord(value, filterValue)
          case 'not_contains':
            return !containsWholeWord(value, filterValue)
          case 'greater_than':
            return Number(value) > Number(filterValue)
          case 'less_than':
            return Number(value) < Number(filterValue)
          case 'greater_equal':
            return Number(value) >= Number(filterValue)
          case 'less_equal':
            return Number(value) <= Number(filterValue)
          default:
            return true
        }
      })
    })
  }

  const sortedAndFilteredTurnouts = (() => {
    let result = turnouts

    // Apply saved view filters
    if (selectedView && selectedView.filters && selectedView.filters.length > 0) {
      result = applyFilters(result, selectedView.filters)
    }

    // Apply search term
    if (searchTerm) {
      result = result.filter((turnout) =>
        matchesAnyWholeWord(
          searchTerm,
          turnout.accountNumber,
          turnout.canal,
          turnout.gate,
          turnout.use,
          turnout.status,
          turnout.taxLotNumber,
          turnout.legalDescription,
          turnout.deliveryName,
          turnout.deliveryAddress,
          turnout.weirMemo,
          turnout.patron?.firstName,
          turnout.patron?.lastName,
          `${turnout.patron?.firstName ?? ''} ${turnout.patron?.lastName ?? ''}`
        )
      )
    }

    // Apply sorting
    result = sortItems(result, sortConfig, (item, column) => {
      if (column === 'patronName') {
        return (item.patron?.firstName || item.patron?.lastName)
          ? `${item.patron?.firstName || ''} ${item.patron?.lastName || ''}`.trim()
          : item.patron?.legalName || item.accountNumber
      }
      if (column === 'canalGate') {
        return `${item.canal} ${item.gate}`
      }
      return (item as any)[column]
    })

    return result
  })()

  const handleSort = (columnId: string) => {
    setSortConfig(nextSortConfig(sortConfig, columnId))
  }

  const handleSaveListView = async (view: { id?: string; name: string; columns: string[]; filters: any[]; isDefault: boolean }) => {
    try {
      const token = localStorage.getItem('token')
      const url = view.id ? `/api/admin/list-views/${view.id}` : '/api/admin/list-views'
      const response = await fetch(url, {
        method: view.id ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: view.name,
          entityType: 'turnout',
          columns: view.columns,
          filters: view.filters,
          isDefault: view.isDefault,
        }),
      })

      if (response.ok) {
        const saved = await response.json()
        await fetchListViews()
        setSelectedView(saved)
      } else {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save list view')
      }
    } catch (error) {
      console.error('Error saving list view:', error)
      throw error
    }
  }

  const handleDeleteView = async (viewId: string) => {
    if (!confirm('Are you sure you want to delete this list view?')) return

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/admin/list-views/${viewId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        if (selectedView?.id === viewId) {
          setSelectedView(null)
        }
        await fetchListViews()
      }
    } catch (error) {
      console.error('Error deleting list view:', error)
    }
  }

  const getVisibleColumns = () => {
    if (selectedView && selectedView.columns) {
      return selectedView.columns
    }
    return availableColumns.map((col) => col.id)
  }

  const renderColumnValue = (turnout: Turnout, columnId: string) => {
    switch (columnId) {
      case 'accountNumber':
        return turnout.accountNumber
      case 'patronName':
        return turnout.patron?.id ? (
          <Link
            href={`/admin/patrons/${turnout.patron.id}`}
            className="text-blue-600 hover:text-blue-900"
          >
            {(turnout.patron.firstName || turnout.patron.lastName)
              ? `${turnout.patron.firstName || ''} ${turnout.patron.lastName || ''}`.trim()
              : turnout.patron.legalName || turnout.accountNumber}
          </Link>
        ) : (
          '-'
        )
      case 'canalGate':
        return (
          <Link
            href={`/admin/turnouts/${turnout.id}`}
            className="text-blue-600 hover:text-blue-900"
          >
            {turnout.canal} - {turnout.gate}
          </Link>
        )
      case 'use':
        return turnout.use || '-'
      case 'status':
        return turnout.status || '-'
      case 'split':
        return turnout.split || '-'
      case 'deliveryName':
        return turnout.deliveryName || '-'
      case 'deliveryAddress':
        return turnout.deliveryAddress || '-'
      case 'riverLease':
        return turnout.riverLease == null ? '-' : turnout.riverLease ? 'Yes' : 'No'
      case 'deliveredAcres':
        return turnout.deliveredAcres.toFixed(2)
      case 'acresOwned':
        return turnout.acresOwned.toFixed(2)
      case 'taxLotNumber':
        return turnout.taxLotNumber || '-'
      case 'legalDescription':
        return turnout.legalDescription || '-'
      default:
        return '-'
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex">
        <AdminSidebar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100 flex">
      <AdminSidebar />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0 z-10">
          <h2 className="text-xl font-semibold text-gray-900">Turnouts</h2>
          <div className="flex gap-2">
            <button
              onClick={() => { setEditingView(null); setShowListViewModal(true) }}
              className="sf-btn sf-btn-secondary"
            >
              New List View
            </button>
            <Link
              href="/admin/turnouts/new"
              className="sf-btn sf-btn-primary"
            >
              + Add Turnout
            </Link>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-6 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            {/* List View Selector & Search */}
            <div className="p-4 border-b border-gray-200 flex gap-4 items-center">
              <div className="flex-1">
                <select
                  value={selectedView?.id || ''}
                  onChange={(e) => {
                    const view = listViews.find((v) => v.id === e.target.value)
                    setSelectedView(view || null)
                  }}
                  className="sf-input w-full"
                >
                  <option value="">All Turnouts (Default View)</option>
                  {listViews.map((view) => (
                    <option key={view.id} value={view.id}>
                      {view.name}{view.isDefault ? ' ★' : ''}
                    </option>
                  ))}
                </select>
              </div>
              {selectedView && (
                <div className="flex gap-2 items-center">
                  <button
                    onClick={() => { setEditingView(selectedView); setShowListViewModal(true) }}
                    className="text-blue-600 hover:text-blue-900 text-sm"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteView(selectedView.id)}
                    className="text-red-600 hover:text-red-900 text-sm"
                  >
                    Delete
                  </button>
                </div>
              )}
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="Search by account, canal, gate, or patron..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="sf-input w-full"
                />
              </div>
            </div>

            {/* Table */}
            {loading ? (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                <p className="mt-2 text-gray-600">Loading turnouts...</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      {getVisibleColumns().map((columnId: string) => {
                        const column = availableColumns.find((c) => c.id === columnId)
                        const isSorted = sortConfig.column === columnId
                        return (
                          <th
                            key={columnId}
                            onClick={() => handleSort(columnId)}
                            className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none hover:bg-gray-100"
                          >
                            <span className="flex items-center gap-1">
                              {column?.label}
                              {isSorted && (
                                <span className="text-gray-400">
                                  {sortConfig.direction === 'asc' ? '▲' : '▼'}
                                </span>
                              )}
                            </span>
                          </th>
                        )
                      })}
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {sortedAndFilteredTurnouts.length === 0 ? (
                      <tr>
                        <td
                          colSpan={getVisibleColumns().length + 1}
                          className="px-6 py-8 text-center text-gray-500"
                        >
                          No turnouts found
                        </td>
                      </tr>
                    ) : (
                      sortedAndFilteredTurnouts.map((turnout) => (
                        <tr key={turnout.id} className="hover:bg-gray-50">
                          {getVisibleColumns().map((columnId: string) => (
                            <td
                              key={columnId}
                              className="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
                            >
                              {renderColumnValue(turnout, columnId)}
                            </td>
                          ))}
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <Link
                              href={`/admin/turnouts/${turnout.id}/edit`}
                              className="text-primary-600 hover:text-primary-900"
                            >
                              Edit
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      <ListViewModal
        isOpen={showListViewModal}
        onClose={() => { setShowListViewModal(false); setEditingView(null) }}
        entityType="turnout"
        availableColumns={availableColumns}
        onSave={handleSaveListView}
        existingView={editingView || undefined}
      />
    </div>
  )
}
