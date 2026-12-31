'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import AdminSidebar from '@/components/AdminSidebar'
import RichTextEditor from '@/components/RichTextEditor'
import { districtLocalToIso, toDateTimeLocalValue } from '@/lib/public-meetings'

type PublishStatus = 'DRAFT' | 'PUBLISHED'
type MeetingStatus = 'SCHEDULED' | 'CANCELLED'

export interface MeetingFormData {
  title: string
  startsAt: string
  endsAt: string
  location: string
  publicNotes: string
  status: MeetingStatus
  showOnWebsite: boolean
  agenda: string
  agendaStatus: PublishStatus
  minutes: string
  minutesStatus: PublishStatus
}

interface MeetingEditorFormProps {
  mode: 'new' | 'edit'
  meetingId?: string
  initialData?: Partial<MeetingFormData>
}

const emptyForm: MeetingFormData = {
  title: 'Board of Directors Meeting',
  startsAt: '',
  endsAt: '',
  location: '',
  publicNotes: '',
  status: 'SCHEDULED',
  showOnWebsite: true,
  agenda: '',
  agendaStatus: 'DRAFT',
  minutes: '',
  minutesStatus: 'DRAFT',
}

export default function MeetingEditorForm({ mode, meetingId, initialData }: MeetingEditorFormProps) {
  const router = useRouter()
  const [form, setForm] = useState<MeetingFormData>({
    ...emptyForm,
    ...initialData,
    startsAt: initialData?.startsAt ? toDateTimeLocalValue(initialData.startsAt) : '',
    endsAt: initialData?.endsAt ? toDateTimeLocalValue(initialData.endsAt) : '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    setSaving(true)
    setError(null)

    try {
      if (!form.startsAt) throw new Error('Meeting date and time are required')

      const token = localStorage.getItem('token')
      const url = mode === 'edit' ? `/api/admin/meetings/${meetingId}` : '/api/admin/meetings'
      const method = mode === 'edit' ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...form,
          startsAt: districtLocalToIso(form.startsAt),
          endsAt: form.endsAt ? districtLocalToIso(form.endsAt) : null,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to save meeting')
      }

      router.push('/admin/meetings')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 flex">
      <AdminSidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0 z-10">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              {mode === 'new' ? 'New Public Meeting' : `Edit: ${form.title || 'Meeting'}`}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Schedule the meeting, then add an agenda and minutes with the same editor used for web pages.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => router.push('/admin/meetings')}
              className="sf-btn sf-btn-secondary"
              disabled={saving}
            >
              Cancel
            </button>
            <button type="button" onClick={handleSave} className="sf-btn sf-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Meeting'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="meeting-title">
                    Meeting Title *
                  </label>
                  <input
                    id="meeting-title"
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    className="sf-input w-full text-lg"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="meeting-starts">
                      Start *
                    </label>
                    <input
                      id="meeting-starts"
                      type="datetime-local"
                      value={form.startsAt}
                      onChange={(e) => setForm((prev) => ({ ...prev, startsAt: e.target.value }))}
                      className="sf-input w-full"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="meeting-ends">
                      End
                    </label>
                    <input
                      id="meeting-ends"
                      type="datetime-local"
                      value={form.endsAt}
                      onChange={(e) => setForm((prev) => ({ ...prev, endsAt: e.target.value }))}
                      className="sf-input w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="meeting-location">
                    Location
                  </label>
                  <input
                    id="meeting-location"
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                    className="sf-input w-full"
                    placeholder="District office, address, or video link"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="meeting-notes">
                    Public notes
                  </label>
                  <textarea
                    id="meeting-notes"
                    value={form.publicNotes}
                    onChange={(e) => setForm((prev) => ({ ...prev, publicNotes: e.target.value }))}
                    className="sf-input w-full"
                    rows={3}
                    placeholder="Optional details for the public, such as a call-in number"
                  />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <label className="block text-sm font-medium text-gray-700">Agenda</label>
                  <select
                    aria-label="Agenda status"
                    value={form.agendaStatus}
                    onChange={(e) => setForm((prev) => ({ ...prev, agendaStatus: e.target.value as PublishStatus }))}
                    className="sf-input text-sm"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                  </select>
                </div>
                <RichTextEditor
                  content={form.agenda}
                  onChange={(agenda) => setForm((prev) => ({ ...prev, agenda }))}
                  placeholder="Write the meeting agenda..."
                  uploadEndpoint="/api/admin/meetings/upload"
                />
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <label className="block text-sm font-medium text-gray-700">Minutes</label>
                  <select
                    aria-label="Minutes status"
                    value={form.minutesStatus}
                    onChange={(e) => setForm((prev) => ({ ...prev, minutesStatus: e.target.value as PublishStatus }))}
                    className="sf-input text-sm"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                  </select>
                </div>
                <RichTextEditor
                  content={form.minutes}
                  onChange={(minutes) => setForm((prev) => ({ ...prev, minutes }))}
                  placeholder="Write the meeting minutes..."
                  uploadEndpoint="/api/admin/meetings/upload"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Public website</h3>
                <label className="flex items-start gap-3 cursor-pointer" htmlFor="show-on-website">
                  <input
                    id="show-on-website"
                    type="checkbox"
                    checked={form.showOnWebsite}
                    onChange={(e) => setForm((prev) => ({ ...prev, showOnWebsite: e.target.checked }))}
                    className="mt-1 text-primary-600"
                  />
                  <span className="text-sm">
                    <span className="font-medium">Show this meeting on the public website</span>
                    <span className="block text-xs text-gray-500">
                      The public Board Meetings page lists the date, agenda, and minutes after they are published.
                    </span>
                  </span>
                </label>
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Status</h3>
                <div className="space-y-2">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="meeting-status"
                      checked={form.status === 'SCHEDULED'}
                      onChange={() => setForm((prev) => ({ ...prev, status: 'SCHEDULED' }))}
                    />
                    <span className="text-sm font-medium">Scheduled</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="meeting-status"
                      checked={form.status === 'CANCELLED'}
                      onChange={() => setForm((prev) => ({ ...prev, status: 'CANCELLED' }))}
                    />
                    <span className="text-sm font-medium">Cancelled</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
