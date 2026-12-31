export type McpFeature =
  | 'patrons'
  | 'turnouts'
  | 'rates'
  | 'invoices'
  | 'weir-books'
  | 'storage-reports'
  | 'snowpack'
  | 'pages'
  | 'meetings'
  | 'navigation'
  | 'tickets'
  | 'schedulers'
  | 'audit-logs'
  | 'users'
  | 'features'
  | 'sandbox'
  | null

export function canUseTool(
  actor: { role: string },
  featureKeys: string[],
  requirement: { feature?: McpFeature; adminOnly?: boolean; staffOnly?: boolean }
) {
  if (requirement.adminOnly && actor.role !== 'ADMIN') return false
  if (requirement.staffOnly && actor.role !== 'ADMIN' && actor.role !== 'STAFF') return false
  if (!requirement.feature) return actor.role === 'ADMIN' || actor.role === 'STAFF'
  if (requirement.feature === 'features' || requirement.feature === 'sandbox' || requirement.feature === 'users') {
    return actor.role === 'ADMIN'
  }
  return featureKeys.includes(requirement.feature)
}
