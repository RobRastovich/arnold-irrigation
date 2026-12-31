'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import AdminSidebar from '@/components/AdminSidebar'
import { formatMeetingWhen } from '@/lib/public-meetings'

interface MeetingRow {
  id: string
  title: string
  startsAt: string
  endsAt: string | null
  location: string | null
  status: 'SCHEDULED' | 'CANCELLED'
  showOnWebsite: boolean
  agendaStatus: 'DRAFT' | 'PUBLISHED'
  minutesStatus: 'DRAFT' | 'PUBLISHED'
}

export default function MeetingsAdminPage() {
  const [meetings, setMeetings] = useState<MeetingRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const token = localStorage.getItem('token')
        const res = await fetch('/api/admin/meetings', {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) throw new Error('Failed to fetch meetings')
        setMeetings(await res.json())
      } catch (error) {
        console.error('Error fetching meetings:', error)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete meeting "${title}"? This cannot be undone.`)) return
    const token = localStorage.getItem('token')
    const res = await fetch(`/api/admin/meetings/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (res.ok) {
      setMeetings((prev) => prev.filter((meeting) => meeting.id !== id))
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 flex">
      <AdminSidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0 z-10">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Public Meetings</h2>
            <p className="text-sm text-gray-500">Schedule meetings and publish agendas and minutes.</p>
          </div>
          <Link href="/admin/meetings/new" className="sf-btn sf-btn-primary">
            + New Meeting
          </Link>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            {loading ? (
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto" />
                <p className="mt-2 text-gray-600">Loading meetings...</p>
              </div>
            ) : meetings.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <p className="text-lg font-medium mb-2">No meetings yet</p>
                <p className="mb-4">Add a meeting date so the public can see when the board will meet.</p>
                <Link href="/admin/meetings/new" className="sf-btn sf-btn-primary">
                  + New Meeting
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Meeting</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">When</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Website</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Agenda</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Minutes</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {meetings.map((meeting) => (
                      <tr key={meeting.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm font-medium text-gray-900">
                          {meeting.title}
                          {meeting.status === 'CANCELLED' && (
                            <span className="ml-2 px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
                              Cancelled
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">{formatMeetingWhen(meeting.startsAt, meeting.endsAt)}</td>
                        <td className="px-6 py-4 text-sm text-gray-500">{meeting.showOnWebsite ? 'Visible' : 'Hidden'}</td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {meeting.agendaStatus === 'PUBLISHED' ? 'Published' : 'Draft'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {meeting.minutesStatus === 'PUBLISHED' ? 'Published' : 'Draft'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium flex items-center gap-3">
                          {meeting.showOnWebsite && (
                            <a
                              href={`/district/meetings/${meeting.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-gray-500 hover:text-gray-700"
                            >
                              View ↗
                            </a>
                          )}
                          <Link href={`/admin/meetings/${meeting.id}/edit`} className="text-primary-600 hover:text-primary-900">
                            Edit
                          </Link>
                          <button onClick={() => handleDelete(meeting.id, meeting.title)} className="text-red-600 hover:text-red-900">
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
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
