import Link from 'next/link'
import { prisma } from '@/lib/db'
import { formatMeetingWhen, publicMeetingView } from '@/lib/public-meetings'

export const metadata = {
  title: 'Board Meetings',
  description: 'Scheduled public meetings, agendas, and minutes for Arnold Irrigation District.',
}

export default async function PublicMeetingsPage() {
  const meetings = await prisma.publicMeeting.findMany({
    where: { showOnWebsite: true },
    orderBy: { startsAt: 'desc' },
  })

  const now = Date.now()
  const upcoming = meetings
    .filter((meeting) => meeting.startsAt.getTime() >= now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
  const past = meetings.filter((meeting) => meeting.startsAt.getTime() < now)

  return (
    <div className="py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <header className="mb-8 pb-6 border-b border-gray-200">
          <h1 className="text-4xl font-bold text-primary-900">Board Meetings</h1>
          <p className="text-gray-600 mt-3">
            Public meeting dates, agendas, and minutes for Arnold Irrigation District.
          </p>
        </header>

        <MeetingGroup title="Upcoming meetings" empty="No upcoming meetings are scheduled." meetings={upcoming} />
        <MeetingGroup title="Past meetings" empty="No past meetings have been posted." meetings={past} />
      </div>
    </div>
  )
}

function MeetingGroup({
  title,
  empty,
  meetings,
}: {
  title: string
  empty: string
  meetings: Array<{
    id: string
    title: string
    startsAt: Date
    endsAt: Date | null
    location: string | null
    status: 'SCHEDULED' | 'CANCELLED'
    agenda: string | null
    agendaStatus: 'DRAFT' | 'PUBLISHED'
    minutes: string | null
    minutesStatus: 'DRAFT' | 'PUBLISHED'
  }>
}) {
  return (
    <section className="mb-10">
      <h2 className="text-2xl font-semibold text-primary-900 mb-4">{title}</h2>
      {meetings.length === 0 ? (
        <p className="text-gray-500">{empty}</p>
      ) : (
        <ul className="space-y-4">
          {meetings.map((meeting) => {
            const view = publicMeetingView(meeting)
            return (
              <li key={meeting.id} className="bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link href={`/district/meetings/${meeting.id}`} className="text-xl font-semibold text-primary-800 hover:underline">
                      {meeting.title}
                    </Link>
                    <p className="text-gray-700 mt-1">{formatMeetingWhen(meeting.startsAt, meeting.endsAt)}</p>
                    {meeting.location && <p className="text-sm text-gray-500 mt-1">{meeting.location}</p>}
                  </div>
                  {meeting.status === 'CANCELLED' && (
                    <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">Cancelled</span>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  {view.agenda ? (
                    <Link href={`/district/meetings/${meeting.id}#agenda`} className="text-primary-600 hover:underline">
                      Agenda
                    </Link>
                  ) : (
                    <span className="text-gray-400">Agenda not posted</span>
                  )}
                  {view.minutes ? (
                    <Link href={`/district/meetings/${meeting.id}#minutes`} className="text-primary-600 hover:underline">
                      Minutes
                    </Link>
                  ) : (
                    <span className="text-gray-400">Minutes not posted</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
