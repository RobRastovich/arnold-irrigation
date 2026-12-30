'use client'

import { useEffect, useMemo, useState } from 'react'
import { normalizeEmail, normalizeUsPhone } from '@/lib/communication-recipients'

interface AdditionalContact {
  id: string
  firstName: string
  lastName: string
  email?: string | null
  mobilePhone?: string | null
}

interface SendPatronMessageModalProps {
  isOpen: boolean
  onClose: () => void
  patronId: string
  patron: {
    firstName?: string | null
    lastName?: string | null
    legalName?: string | null
    primaryEmail?: string | null
    primaryPhone?: string | null
    additionalContacts?: AdditionalContact[]
  }
  onMessageSent: () => void
}

function patronName(patron: SendPatronMessageModalProps['patron']) {
  const name = `${patron.firstName || ''} ${patron.lastName || ''}`.trim()
  return name || patron.legalName || 'Patron'
}

export default function SendPatronMessageModal({
  isOpen,
  onClose,
  patronId,
  patron,
  onMessageSent,
}: SendPatronMessageModalProps) {
  const [channel, setChannel] = useState<'EMAIL' | 'SMS'>('EMAIL')
  const [recipientKey, setRecipientKey] = useState('patron')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const recipients = useMemo(() => {
    const options: { key: string; label: string }[] = []
    const patronEmail = normalizeEmail(patron.primaryEmail)
    const patronPhone = normalizeUsPhone(patron.primaryPhone)
    if (channel === 'EMAIL' && patronEmail) {
      options.push({
        key: 'patron',
        label: `${patronName(patron)} (${patronEmail})`,
      })
    }
    if (channel === 'SMS' && patronPhone) {
      options.push({
        key: 'patron',
        label: `${patronName(patron)} (${patronPhone})`,
      })
    }

    for (const contact of patron.additionalContacts || []) {
      const name = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Contact'
      const contactEmail = normalizeEmail(contact.email)
      const contactPhone = normalizeUsPhone(contact.mobilePhone)
      if (channel === 'EMAIL' && contactEmail) {
        options.push({ key: contact.id, label: `${name} (${contactEmail})` })
      }
      if (channel === 'SMS' && contactPhone) {
        options.push({ key: contact.id, label: `${name} (${contactPhone})` })
      }
    }
    return options
  }, [channel, patron])

  useEffect(() => {
    if (!isOpen) return
    setError('')
    setRecipientKey(recipients[0]?.key || '')
  }, [isOpen, channel, recipients])

  const resetForm = () => {
    setChannel('EMAIL')
    setRecipientKey('patron')
    setSubject('')
    setBody('')
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/admin/patrons/${patronId}/communications`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          channel,
          additionalContactId: recipientKey === 'patron' ? null : recipientKey,
          subject: channel === 'EMAIL' ? subject : undefined,
          body,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        onMessageSent()
        throw new Error(data.error || 'Failed to send message')
      }

      onMessageSent()
      onClose()
      resetForm()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4">
        <div className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Send Message</h3>

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor="communication-channel" className="block text-sm font-medium text-gray-700 mb-1">Channel *</label>
              <select
                id="communication-channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'EMAIL' | 'SMS')}
                className="sf-input w-full"
              >
                <option value="EMAIL">Email</option>
                <option value="SMS">SMS</option>
              </select>
            </div>

            <div className="mb-4">
              <label htmlFor="communication-recipient" className="block text-sm font-medium text-gray-700 mb-1">Recipient *</label>
              <select
                id="communication-recipient"
                value={recipientKey}
                onChange={(e) => setRecipientKey(e.target.value)}
                className="sf-input w-full"
                required
                disabled={recipients.length === 0}
              >
                {recipients.length === 0 ? (
                  <option value="">
                    No {channel === 'EMAIL' ? 'email addresses' : 'phone numbers'} on file
                  </option>
                ) : (
                  recipients.map((recipient) => (
                    <option key={recipient.key} value={recipient.key}>
                      {recipient.label}
                    </option>
                  ))
                )}
              </select>
            </div>

            {channel === 'EMAIL' && (
              <div className="mb-4">
                <label htmlFor="communication-subject" className="block text-sm font-medium text-gray-700 mb-1">Subject *</label>
                <input
                  id="communication-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="sf-input w-full"
                  required
                />
              </div>
            )}

            <div className="mb-4">
              <label htmlFor="communication-body" className="block text-sm font-medium text-gray-700 mb-1">Message *</label>
              <textarea
                id="communication-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={5}
                required
                className="sf-input w-full"
              />
              {channel === 'SMS' && (
                <p className="text-xs text-gray-500 mt-1">{body.length} characters. Messages over 160 characters may be sent as multiple SMS parts.</p>
              )}
            </div>

            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => {
                  onClose()
                  resetForm()
                }}
                disabled={submitting}
                className="flex-1 sf-btn sf-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  submitting ||
                  recipients.length === 0 ||
                  !body.trim() ||
                  (channel === 'EMAIL' && !subject.trim())
                }
                className="flex-1 sf-btn sf-btn-primary"
              >
                {submitting ? 'Sending...' : 'Send'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
