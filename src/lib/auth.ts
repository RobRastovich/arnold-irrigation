import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production'

export interface JWTPayload {
  userId: string
  email: string
  role: string
  firstName?: string
  lastName?: string
  timezone?: string
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' })
}

export function generateInternalToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '5m' })
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as JWTPayload & { tokenUse?: string }
    if (payload.tokenUse === 'mcp') return null
    return payload
  } catch (error) {
    return null
  }
}

export interface McpAccessTokenPayload extends JWTPayload {
  tokenUse: 'mcp'
  aud: string
  exp: number
}

export function generateMcpAccessToken(payload: JWTPayload, audience: string): string {
  return jwt.sign({ ...payload, tokenUse: 'mcp' }, JWT_SECRET, {
    expiresIn: '1h',
    audience,
  })
}

export function verifyMcpAccessToken(token: string, audience: string): McpAccessTokenPayload | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET, { audience }) as McpAccessTokenPayload
    if (payload.tokenUse !== 'mcp') return null
    if (!payload.userId || !payload.email || !payload.role) return null
    return payload
  } catch (error) {
    return null
  }
}
