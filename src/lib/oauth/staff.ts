export function isStaffRole(role: string | undefined | null) {
  return role === 'ADMIN' || role === 'STAFF'
}

export function staffLoginError(user: { role: string; isActive: boolean } | null) {
  if (!user) return 'Invalid credentials'
  if (!user.isActive) return 'Account is deactivated'
  if (!isStaffRole(user.role)) return 'Access denied. Admin and staff only.'
  return null
}
