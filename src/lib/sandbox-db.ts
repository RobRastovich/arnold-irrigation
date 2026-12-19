import fs from 'fs'
import path from 'path'

/** Only these database names may be overwritten by a production refresh. */
export const SANDBOX_DATABASE_NAMES = ['arnold_irrigation_dev'] as const

/** Only these database names may be used as the copy source. */
export const PRODUCTION_DATABASE_NAMES = ['arnold-irrigation'] as const

export type ParsedDatabaseUrl = {
  database: string
  host: string
}

export function loadServerEnv(name: string): string | undefined {
  const fromProcess = process.env[name]
  if (fromProcess) return fromProcess

  for (const file of ['.env.production', '.env']) {
    const full = path.join(process.cwd(), file)
    if (!fs.existsSync(full)) continue
    const line = fs
      .readFileSync(full, 'utf8')
      .split(/\r?\n/)
      .find((row) => row.startsWith(`${name}=`) && !row.startsWith('#'))
    if (line) return line.slice(name.length + 1).trim()
  }

  return undefined
}

export function parseDatabaseUrl(url: string): ParsedDatabaseUrl {
  let parsed: URL
  try {
    parsed = new URL(url.replace(/^postgresql:/i, 'http:').replace(/^postgres:/i, 'http:'))
  } catch {
    throw new Error('Invalid database URL')
  }
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, '').split('/')[0] || '')
  if (!database) throw new Error('Database URL is missing a database name')
  return { database, host: parsed.hostname }
}

export function sandboxRefreshStatus() {
  const targetUrl = loadServerEnv('DATABASE_URL')
  const sourceUrl = loadServerEnv('PRODUCTION_DATABASE_URL')

  if (!targetUrl) {
    return { enabled: false, reason: 'DATABASE_URL is not set', targetDatabase: null, sourceDatabase: null }
  }

  let target: ParsedDatabaseUrl
  try {
    target = parseDatabaseUrl(targetUrl)
  } catch (error: any) {
    return { enabled: false, reason: error.message, targetDatabase: null, sourceDatabase: null }
  }

  const targetIsSandbox = (SANDBOX_DATABASE_NAMES as readonly string[]).includes(target.database)
  if (!targetIsSandbox) {
    return {
      enabled: false,
      reason: `This environment uses database "${target.database}", which is not the sandbox.`,
      targetDatabase: target.database,
      sourceDatabase: null,
    }
  }

  if (!sourceUrl) {
    return {
      enabled: false,
      reason: 'PRODUCTION_DATABASE_URL is not set on this environment.',
      targetDatabase: target.database,
      sourceDatabase: null,
    }
  }

  let source: ParsedDatabaseUrl
  try {
    source = parseDatabaseUrl(sourceUrl)
  } catch (error: any) {
    return { enabled: false, reason: error.message, targetDatabase: target.database, sourceDatabase: null }
  }

  if (!(PRODUCTION_DATABASE_NAMES as readonly string[]).includes(source.database)) {
    return {
      enabled: false,
      reason: `PRODUCTION_DATABASE_URL points at "${source.database}", which is not production.`,
      targetDatabase: target.database,
      sourceDatabase: source.database,
    }
  }

  if (source.database === target.database && source.host === target.host) {
    return {
      enabled: false,
      reason: 'Source and target resolve to the same database.',
      targetDatabase: target.database,
      sourceDatabase: source.database,
    }
  }

  return {
    enabled: true,
    reason: null,
    targetDatabase: target.database,
    sourceDatabase: source.database,
  }
}

export type AppEnvironment = 'development' | 'production'

export function currentEnvironment(): AppEnvironment {
  const url = loadServerEnv('DATABASE_URL')
  if (!url) return 'production'
  try {
    const { database } = parseDatabaseUrl(url)
    if ((SANDBOX_DATABASE_NAMES as readonly string[]).includes(database)) return 'development'
  } catch {
    // If the URL cannot be parsed, label as production so we never imply sandbox.
  }
  return 'production'
}

export function assertSandboxRefreshAllowed() {
  const status = sandboxRefreshStatus()
  if (!status.enabled) {
    throw new Error(status.reason || 'Sandbox refresh is not available in this environment')
  }
  const targetUrl = loadServerEnv('DATABASE_URL')
  const sourceUrl = loadServerEnv('PRODUCTION_DATABASE_URL')
  if (!targetUrl || !sourceUrl) {
    throw new Error('Database URLs are not configured')
  }
  return { targetUrl, sourceUrl, targetDatabase: status.targetDatabase!, sourceDatabase: status.sourceDatabase! }
}
