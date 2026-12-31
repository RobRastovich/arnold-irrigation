import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/db'
import { formatMeetingWhen, publicMeetingView } from '@/lib/public-meetings'

interface Props {
  params: { id: string }
}

export async function generateMetadata({ params }: Props) {
  const meeting = await prisma.publicMeeting.findFirst({
    where: { id: params.id, showOnWebsite: true },
    select: { title: true, startsAt: true },
  })

  if (!meeting) return {}

  return {
    title: meeting.title,
    description: formatMeetingWhen(meeting.startsAt),
  }
}

export default async function PublicMeetingDetailPage({ params }: Props) {
  const meeting = await prisma.publicMeeting.findFirst({
    where: { id: params.id, showOnWebsite: true },
  })

  if (!meeting) notFound()

  const view = publicMeetingView(meeting)

  return (
    <div className="py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <p className="mb-4">
          <Link href="/district/meetings" className="text-primary-600 hover:underline">
            ← All board meetings
          </Link>
        </p>

        <article>
          <header className="mb-8 pb-6 border-b border-gray-200">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-4xl font-bold text-primary-900">{meeting.title}</h1>
              {meeting.status === 'CANCELLED' && (
                <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">Cancelled</span>
              )}
            </div>
            <p className="text-lg text-gray-700 mt-3">{formatMeetingWhen(meeting.startsAt, meeting.endsAt)}</p>
            {meeting.location && <p className="text-gray-600 mt-1">{meeting.location}</p>}
            {meeting.publicNotes && <p className="text-gray-600 mt-3 whitespace-pre-wrap">{meeting.publicNotes}</p>}
          </header>

          <section id="agenda" className="mb-10">
            <h2 className="text-2xl font-semibold text-primary-900 mb-4">Agenda</h2>
            {view.agenda ? (
              <div
                className="prose prose-lg max-w-none overflow-x-auto prose-headings:text-primary-900 prose-a:text-primary-600 prose-img:rounded-lg prose-img:shadow-md"
                dangerouslySetInnerHTML={{ __html: view.agenda }}
              />
            ) : (
              <p className="text-gray-500">The agenda for this meeting has not been posted yet.</p>
            )}
          </section>

          <section id="minutes">
            <h2 className="text-2xl font-semibold text-primary-900 mb-4">Minutes</h2>
            {view.minutes ? (
              <div
                className="prose prose-lg max-w-none overflow-x-auto prose-headings:text-primary-900 prose-a:text-primary-600 prose-img:rounded-lg prose-img:shadow-md"
                dangerouslySetInnerHTML={{ __html: view.minutes }}
              />
            ) : (
              <p className="text-gray-500">The minutes for this meeting have not been posted yet.</p>
            )}
          </section>
        </article>
      </div>
    </div>
  )
}
