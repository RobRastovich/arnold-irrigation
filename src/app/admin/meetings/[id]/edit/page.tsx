'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import AdminSidebar from '@/components/AdminSidebar'
import MeetingEditorForm from '@/components/MeetingEditorForm'

export default function EditMeetingPage() {
  const params = useParams()
  const id = params.id as string
  const [meeting, setMeeting] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const token = localStorage.getItem('token')
        const res = await fetch(`/api/admin/meetings/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) throw new Error('Meeting not found')
        setMeeting(await res.json())
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex">
        <AdminSidebar />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
        </div>
      </div>
    )
  }

  if (error || !meeting) {
    return (
      <div className="min-h-screen bg-gray-100 flex">
        <AdminSidebar />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-red-600">{error || 'Meeting not found'}</p>
        </div>
      </div>
    )
  }

  return (
    <MeetingEditorForm
      mode="edit"
      meetingId={id}
      initialData={{
        title: meeting.title,
        startsAt: meeting.startsAt,
        endsAt: meeting.endsAt || '',
        location: meeting.location || '',
        publicNotes: meeting.publicNotes || '',
        status: meeting.status,
        showOnWebsite: meeting.showOnWebsite,
        agenda: meeting.agenda || '',
        agendaStatus: meeting.agendaStatus,
        minutes: meeting.minutes || '',
        minutesStatus: meeting.minutesStatus,
      }}
    />
  )
}
