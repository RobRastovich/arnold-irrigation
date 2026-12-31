export const DISTRICT_TIME_ZONE = 'America/Los_Angeles'

export type MeetingStatus = 'SCHEDULED' | 'CANCELLED'
export type PublishStatus = 'DRAFT' | 'PUBLISHED'

export interface MeetingWriteInput {
  title: string
  startsAt: Date
  endsAt: Date | null
  location: string | null
  publicNotes: string | null
  status: MeetingStatus
  showOnWebsite: boolean
  agenda: string | null
  agendaStatus: PublishStatus
  minutes: string | null
  minutesStatus: PublishStatus
}

export function staffDisplayName(user: { firstName?: string | null; lastName?: string | null; email: string }) {
  return `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
}

export function isBlankHtml(html: string | null | undefined) {
  if (!html) return true
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === ''
}

function parseOptionalDate(value: unknown) {
  if (value === undefined || value === null || value === '') return null
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) {
    throw new Error('Enter a valid date and time')
  }
  return date
}

function parsePublishStatus(value: unknown, fallback: PublishStatus): PublishStatus {
  if (value === undefined || value === null || value === '') return fallback
  if (value === 'DRAFT' || value === 'PUBLISHED') return value
  throw new Error('Status must be Draft or Published')
}

export function parseMeetingPayload(body: Record<string, unknown>, existing?: Partial<MeetingWriteInput>): MeetingWriteInput {
  const title = String(body.title ?? existing?.title ?? '').trim()
  if (!title) throw new Error('Meeting title is required')

  const startsAt = body.startsAt !== undefined ? parseOptionalDate(body.startsAt) : existing?.startsAt ?? null
  if (!startsAt) throw new Error('Meeting date and time are required')

  const endsAt = body.endsAt !== undefined ? parseOptionalDate(body.endsAt) : existing?.endsAt ?? null
  if (endsAt && endsAt.getTime() < startsAt.getTime()) {
    throw new Error('End time must be after the start time')
  }

  const statusValue = body.status ?? existing?.status ?? 'SCHEDULED'
  if (statusValue !== 'SCHEDULED' && statusValue !== 'CANCELLED') {
    throw new Error('Meeting status must be Scheduled or Cancelled')
  }

  return {
    title,
    startsAt,
    endsAt,
    location: body.location !== undefined ? String(body.location || '').trim() || null : existing?.location ?? null,
    publicNotes: body.publicNotes !== undefined ? String(body.publicNotes || '').trim() || null : existing?.publicNotes ?? null,
    status: statusValue,
    showOnWebsite: body.showOnWebsite !== undefined ? Boolean(body.showOnWebsite) : existing?.showOnWebsite ?? true,
    agenda: body.agenda !== undefined ? String(body.agenda || '') : existing?.agenda ?? '',
    agendaStatus: parsePublishStatus(body.agendaStatus, existing?.agendaStatus ?? 'DRAFT'),
    minutes: body.minutes !== undefined ? String(body.minutes || '') : existing?.minutes ?? '',
    minutesStatus: parsePublishStatus(body.minutesStatus, existing?.minutesStatus ?? 'DRAFT'),
  }
}

export function formatMeetingDate(value: Date | string) {
  return new Date(value).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: DISTRICT_TIME_ZONE,
  })
}

export function formatMeetingTime(value: Date | string) {
  return new Date(value).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: DISTRICT_TIME_ZONE,
  })
}

export function formatMeetingWhen(startsAt: Date | string, endsAt?: Date | string | null) {
  const date = formatMeetingDate(startsAt)
  const start = formatMeetingTime(startsAt)
  if (!endsAt) return `${date} at ${start}`
  return `${date} from ${start} to ${formatMeetingTime(endsAt)}`
}

export function toDateTimeLocalValue(value: Date | string) {
  const date = new Date(value)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DISTRICT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)

  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${lookup.year}-${lookup.month}-${lookup.day}T${lookup.hour}:${lookup.minute}`
}

export function districtLocalToIso(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/)
  if (!match) throw new Error('Enter a valid date and time')

  const [, year, month, day, hour, minute] = match
  const utcGuess = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute))
  const zoned = new Date(new Date(utcGuess).toLocaleString('en-US', { timeZone: DISTRICT_TIME_ZONE }))
  const utc = new Date(new Date(utcGuess).toLocaleString('en-US', { timeZone: 'UTC' }))
  return new Date(utcGuess + (utc.getTime() - zoned.getTime())).toISOString()
}

export function publicMeetingView<T extends {
  agenda: string | null
  agendaStatus: PublishStatus
  minutes: string | null
  minutesStatus: PublishStatus
}>(meeting: T) {
  return {
    ...meeting,
    agenda: meeting.agendaStatus === 'PUBLISHED' && !isBlankHtml(meeting.agenda) ? meeting.agenda : null,
    minutes: meeting.minutesStatus === 'PUBLISHED' && !isBlankHtml(meeting.minutes) ? meeting.minutes : null,
  }
}
