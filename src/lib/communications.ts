import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses'
import {
  PinpointSMSVoiceV2Client,
  SendTextMessageCommand,
} from '@aws-sdk/client-pinpoint-sms-voice-v2'

export {
  displayPersonName,
  normalizeEmail,
  normalizeUsPhone,
  resolveRecipient,
  type CommunicationChannel,
  type ContactRecipientSource,
  type PatronRecipientSource,
  type ResolvedRecipient,
} from './communication-recipients'

export interface SendResult {
  messageId: string
}

function awsClientConfig() {
  return {
    region: process.env.APP_AWS_REGION || 'us-west-2',
    credentials: {
      accessKeyId: process.env.APP_AWS_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.APP_AWS_SECRET_ACCESS_KEY || '',
    },
  }
}

function requireAwsCredentials() {
  if (!process.env.APP_AWS_ACCESS_KEY_ID || !process.env.APP_AWS_SECRET_ACCESS_KEY) {
    throw new Error('AWS credentials are not configured.')
  }
}

export async function sendEmailMessage(params: {
  to: string
  subject: string
  body: string
}): Promise<SendResult> {
  requireAwsCredentials()
  const from = (process.env.APP_AWS_SES_FROM_EMAIL || '').trim()
  if (!from) {
    throw new Error('APP_AWS_SES_FROM_EMAIL is not configured.')
  }

  const client = new SESClient(awsClientConfig())
  const response = await client.send(
    new SendEmailCommand({
      Source: from,
      Destination: { ToAddresses: [params.to] },
      Message: {
        Subject: { Data: params.subject, Charset: 'UTF-8' },
        Body: { Text: { Data: params.body, Charset: 'UTF-8' } },
      },
    })
  )

  if (!response.MessageId) {
    throw new Error('SES did not return a message id.')
  }
  return { messageId: response.MessageId }
}

export async function sendSmsMessage(params: {
  to: string
  body: string
}): Promise<SendResult> {
  requireAwsCredentials()
  const originationIdentity = (process.env.APP_AWS_SMS_ORIGINATION_IDENTITY || '').trim()
  if (!originationIdentity) {
    throw new Error('APP_AWS_SMS_ORIGINATION_IDENTITY is not configured.')
  }

  const client = new PinpointSMSVoiceV2Client(awsClientConfig())
  const response = await client.send(
    new SendTextMessageCommand({
      DestinationPhoneNumber: params.to,
      OriginationIdentity: originationIdentity,
      MessageBody: params.body,
      MessageType: 'TRANSACTIONAL',
    })
  )

  if (!response.MessageId) {
    throw new Error('SMS did not return a message id.')
  }
  return { messageId: response.MessageId }
}

export function awsErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return 'Failed to send message.'
}
