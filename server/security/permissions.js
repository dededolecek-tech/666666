export const roles = ['ADMIN', 'OPERATOR', 'FINANCE', 'VIEWER']

export const permissionCatalog = {
  'energy:read': ['ADMIN', 'OPERATOR', 'FINANCE', 'VIEWER'],
  'energy:write': ['ADMIN', 'OPERATOR'],
  'energy:delete': ['ADMIN'],
  'alerts:read': ['ADMIN', 'OPERATOR', 'FINANCE', 'VIEWER'],
  'alerts:write': ['ADMIN', 'OPERATOR'],
  'devices:read': ['ADMIN', 'OPERATOR', 'FINANCE', 'VIEWER'],
  'devices:write': ['ADMIN', 'OPERATOR'],
  'apiKeys:read': ['ADMIN', 'OPERATOR'],
  'apiKeys:write': ['ADMIN'],
  'reports:read': ['ADMIN', 'OPERATOR', 'FINANCE', 'VIEWER'],
  'finance:read': ['ADMIN', 'FINANCE'],
  'admin:read': ['ADMIN'],
  'admin:write': ['ADMIN'],
  'queue:read': ['ADMIN', 'OPERATOR'],
  'queue:write': ['ADMIN', 'OPERATOR']
}

export const roleDescriptions = {
  ADMIN: 'Full platform administration, data write access, API key management, and system settings.',
  OPERATOR: 'Operations user for data import, alert handling, connector management, and queue processing.',
  FINANCE: 'Finance user for reports, savings, cost, and ROI review without operational writes.',
  VIEWER: 'Read-only stakeholder access for dashboards and reports.'
}

export const hasPermission = (role = 'VIEWER', permission) => {
  const allowedRoles = permissionCatalog[permission] || []
  return allowedRoles.includes(role)
}

export const getRoleMatrix = () => roles.map((role) => ({
  role,
  description: roleDescriptions[role],
  permissions: Object.entries(permissionCatalog)
    .filter(([, allowedRoles]) => allowedRoles.includes(role))
    .map(([permission]) => permission)
}))

export const getSessionActor = (db, req, tokenHashFactory) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) return null
  const tokenHash = tokenHashFactory(token)
  const session = (db.sessions || []).find((item) => item.tokenHash === tokenHash && new Date(item.expiresAt) > new Date())
  if (!session) return null
  return {
    id: session.userId,
    username: session.username,
    role: session.role || 'VIEWER',
    source: 'session'
  }
}

export const resolveRequestActor = (db, req, tokenHashFactory, options = {}) => {
  const sessionActor = getSessionActor(db, req, tokenHashFactory)
  if (sessionActor) return sessionActor
  if (options.strict) return null
  return {
    id: 'demo-system',
    username: 'demo',
    role: 'ADMIN',
    source: 'demo-fallback'
  }
}

export const evaluatePermission = (actor, permission) => ({
  allowed: Boolean(actor && hasPermission(actor.role, permission)),
  actor,
  permission,
  allowedRoles: permissionCatalog[permission] || []
})
