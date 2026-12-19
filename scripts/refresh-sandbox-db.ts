/**
 * Copy production into the sandbox database.
 *
 * Requires:
 *   DATABASE_URL              → arnold_irrigation_dev
 *   PRODUCTION_DATABASE_URL   → arnold-irrigation
 *
 * Run: npx tsx scripts/refresh-sandbox-db.ts
 */
import { refreshSandboxFromProduction } from '../src/lib/refresh-sandbox-db'

refreshSandboxFromProduction()
  .then((result) => {
    console.log(
      `Copied ${result.rowsCopied} rows across ${result.tablesCopied} tables from ${result.sourceDatabase} to ${result.targetDatabase} in ${result.elapsedMs}ms`
    )
  })
  .catch((error) => {
    console.error(error.message || error)
    process.exit(1)
  })
