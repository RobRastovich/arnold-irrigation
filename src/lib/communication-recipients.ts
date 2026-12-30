export type CommunicationChannel = 'EMAIL' | 'SMS'

export interface PatronRecipientSource {
  firstName?: string | null
  lastName?: string | null
  legalName?: string | null
  primaryEmail?: string | null
  primaryPhone?: string | null
}

export interface ContactRecipientSource {
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  mobilePhone?: string | null
}

export interface ResolvedRecipient {
  recipientName: string
  recipientAddress: string
}

const EMAIL_MATCH = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i

export function displayPersonName(
  person?: {
    firstName?: string | null
    lastName?: string | null
    legalName?: string | null
  } | null,
  fallback = 'Patron'
) {
  if (!person) return fallback
  const name = `${person.firstName || ''} ${person.lastName || ''}`.trim()
  return name || person.legalName || fallback
}

export function normalizeEmail(raw?: string | null): string | null {
  const text = (raw || '').trim()
  if (!text) return null
  const match = text.match(EMAIL_MATCH)
  return match ? match[0] : null
}

function phoneFromDigits(digits: string): string | null {
  if (digits.length === 10) return `+1${digits}`
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`
  return null
}

export function normalizeUsPhone(raw?: string | null): string | null {
  const text = (raw || '').trim()
  if (!text) return null

  const parts = text.split(/[;/,]/)
  for (const part of parts) {
    const normalized = phoneFromDigits(part.replace(/\D/g, ''))
    if (normalized) return normalized
  }

  return parts.length === 1 ? phoneFromDigits(text.replace(/\D/g, '')) : null
}

export function resolveRecipient(
  channel: CommunicationChannel,
  patron: PatronRecipientSource,
  contact?: ContactRecipientSource | null
): ResolvedRecipient | { error: string } {
  if (contact) {
    const recipientName = displayPersonName(contact, 'Contact')
    if (channel === 'EMAIL') {
      const recipientAddress = normalizeEmail(contact.email)
      if (!recipientAddress) {
        return { error: 'This contact does not have a valid email address.' }
      }
      return { recipientName, recipientAddress }
    }

    const recipientAddress = normalizeUsPhone(contact.mobilePhone)
    if (!recipientAddress) {
      return { error: 'This contact does not have a valid mobile phone number.' }
    }
    return { recipientName, recipientAddress }
  }

  const recipientName = displayPersonName(patron)
  if (channel === 'EMAIL') {
    const recipientAddress = normalizeEmail(patron.primaryEmail)
    if (!recipientAddress) {
      return { error: 'This patron does not have a valid primary email address.' }
    }
    return { recipientName, recipientAddress }
  }

  const recipientAddress = normalizeUsPhone(patron.primaryPhone)
  if (!recipientAddress) {
    return { error: 'This patron does not have a valid primary phone number.' }
  }
  return { recipientName, recipientAddress }
}
