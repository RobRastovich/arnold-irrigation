import { Client } from 'pg'
import { from as copyFrom, to as copyTo } from 'pg-copy-streams'
import { assertSandboxRefreshAllowed } from './sandbox-db'

const TABLE_NAME = /^[a-zA-Z0-9_]+$/

function quoteIdent(name: string) {
  if (!TABLE_NAME.test(name)) {
    throw new Error(`Refusing to copy unexpected table name: ${name}`)
  }
  return `"${name}"`
}

async function listColumns(client: Client, table: string): Promise<string[]> {
  const result = await client.query<{ attname: string }>(
    `
    SELECT a.attname
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = $1
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attgenerated = ''
    ORDER BY a.attnum
    `,
    [table]
  )
  return result.rows.map((row) => row.attname).filter((name) => TABLE_NAME.test(name))
}

async function listPublicTables(client: Client): Promise<string[]> {
  const result = await client.query<{ relname: string }>(`
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relname NOT LIKE 'pg_%'
    ORDER BY c.relname
  `)
  return result.rows.map((row) => row.relname).filter((name) => TABLE_NAME.test(name))
}

async function resetSequences(client: Client) {
  const result = await client.query<{ seq: string; table: string; col: string }>(`
    SELECT
      pg_get_serial_sequence(format('%I.%I', n.nspname, c.relname), a.attname) AS seq,
      c.relname AS table,
      a.attname AS col
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND pg_get_serial_sequence(format('%I.%I', n.nspname, c.relname), a.attname) IS NOT NULL
  `)

  for (const row of result.rows) {
    if (!TABLE_NAME.test(row.table) || !TABLE_NAME.test(row.col)) continue
    await client.query(
      `SELECT setval($1::regclass, COALESCE((SELECT MAX(${quoteIdent(row.col)}) FROM ${quoteIdent(row.table)}), 1))`,
      [row.seq]
    )
  }
}

export type SandboxRefreshResult = {
  sourceDatabase: string
  targetDatabase: string
  tablesCopied: number
  rowsCopied: number
  tableCounts: Record<string, number>
  elapsedMs: number
}

export async function refreshSandboxFromProduction(): Promise<SandboxRefreshResult> {
  const { targetUrl, sourceUrl, targetDatabase, sourceDatabase } = assertSandboxRefreshAllowed()
  const started = Date.now()

  const ssl = { rejectUnauthorized: false }
  const source = new Client({
    connectionString: sourceUrl,
    connectionTimeoutMillis: 30_000,
    statement_timeout: 120_000,
    ssl,
  })
  const dest = new Client({
    connectionString: targetUrl,
    connectionTimeoutMillis: 30_000,
    statement_timeout: 120_000,
    ssl,
  })

  await source.connect()
  await dest.connect()

  try {
    const sourceTables = await listPublicTables(source)
    const destTables = await listPublicTables(dest)
    const destSet = new Set(destTables)
    const tables = sourceTables.filter((name) => destSet.has(name))
    if (tables.length === 0) {
      throw new Error('No public tables in common between production and sandbox')
    }

    try {
      await dest.query('SET session_replication_role = replica')
    } catch {
      throw new Error(
        'The database user cannot disable foreign-key checks (session_replication_role). Use the RDS master user for the sandbox DATABASE_URL.'
      )
    }
    await dest.query('BEGIN')
    try {
      const truncateList = destTables.length > 0 ? destTables : tables
      await dest.query(`TRUNCATE TABLE ${truncateList.map(quoteIdent).join(', ')} RESTART IDENTITY CASCADE`)

      let rowsCopied = 0
      const tableCounts: Record<string, number> = {}

      for (const table of tables) {
        const ident = quoteIdent(table)
        const sourceCols = await listColumns(source, table)
        const destCols = await listColumns(dest, table)
        const destColSet = new Set(destCols)
        const columns = sourceCols.filter((col) => destColSet.has(col))
        if (columns.length === 0) continue
        const colList = columns.map(quoteIdent).join(', ')
        await new Promise<void>((resolve, reject) => {
          const fromProd = source.query(copyTo(`COPY ${ident} (${colList}) TO STDOUT`) as any) as any
          const toSandbox = dest.query(copyFrom(`COPY ${ident} (${colList}) FROM STDIN`) as any) as any
          fromProd.on('error', reject)
          toSandbox.on('error', reject)
          toSandbox.on('finish', () => resolve())
          fromProd.pipe(toSandbox)
        })
        const count = await dest.query<{ n: string }>(`SELECT COUNT(*)::text AS n FROM ${ident}`)
        const n = parseInt(count.rows[0]?.n || '0', 10)
        tableCounts[table] = n
        rowsCopied += n
      }

      await resetSequences(dest)
      await dest.query('COMMIT')
      await dest.query('SET session_replication_role = DEFAULT')

      return {
        sourceDatabase,
        targetDatabase,
        tablesCopied: tables.length,
        rowsCopied,
        tableCounts,
        elapsedMs: Date.now() - started,
      }
    } catch (error) {
      await dest.query('ROLLBACK').catch(() => {})
      await dest.query('SET session_replication_role = DEFAULT').catch(() => {})
      throw error
    }
  } finally {
    await source.end().catch(() => {})
    await dest.end().catch(() => {})
  }
}
