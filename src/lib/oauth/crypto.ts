import { createHash, randomBytes, timingSafeEqual } from 'crypto'

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url')
}

export function sha256Hex(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

export function sha256Base64Url(value: string) {
  return createHash('sha256').update(value).digest('base64url')
}

export function verifyPkceS256(verifier: string, challenge: string) {
  if (!verifier || !challenge) return false
  const computed = sha256Base64Url(verifier)
  const left = Buffer.from(computed)
  const right = Buffer.from(challenge)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export function safeEqual(left: string, right: string) {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
