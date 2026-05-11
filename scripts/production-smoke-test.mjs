const API_BASE_URL = process.env.SMOKE_API_URL || 'http://127.0.0.1:3001'
const WEB_BASE_URL = process.env.SMOKE_WEB_URL || 'http://127.0.0.1:5175'

const apiChecks = [
  ['/api/backend-info', (json) => json.version === '3.0'],
  ['/api/system/health', (json) => ['healthy', 'warning', 'needs-attention'].includes(json.status)],
  ['/api/system/operations', (json) => Array.isArray(json.deploymentModes)],
  ['/api/database/readiness', (json) => Boolean(json.schemaVersion)],
  ['/api/database/schema', (json) => Number(json.tableCount) >= 17],
  ['/api/energy-data', (json) => Array.isArray(json)],
  ['/api/analytics/summary', (json) => Boolean(json.totals)],
  ['/api/analytics/forecast', (json) => Boolean(json.method || json.forecast)],
  ['/api/security/roles', (json) => Array.isArray(json.roles)],
  ['/api/ingestion-queue', (json) => Number.isFinite(Number(json.total))]
]

const pageChecks = [
  '/signin',
  '/dashboard',
  '/data-management',
  '/reports',
  '/alerts',
  '/devices',
  '/enterprise-management'
]

const requestJson = async (url) => {
  const response = await fetch(url)
  const text = await response.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error(`${url} did not return JSON`)
  }
  return { response, json }
}

const requestText = async (url) => {
  const response = await fetch(url)
  const text = await response.text()
  return { response, text }
}

const results = []

for (const [path, validate] of apiChecks) {
  const url = `${API_BASE_URL}${path}`
  try {
    const { response, json } = await requestJson(url)
    const valid = response.ok && validate(json)
    results.push({
      type: 'api',
      target: path,
      status: response.status,
      ok: valid,
      detail: valid ? 'ok' : 'response validation failed'
    })
  } catch (error) {
    results.push({ type: 'api', target: path, status: 0, ok: false, detail: error.message })
  }
}

for (const path of pageChecks) {
  const url = `${WEB_BASE_URL}${path}`
  try {
    const { response, text } = await requestText(url)
    const valid = response.ok && text.includes('id="root"')
    results.push({
      type: 'page',
      target: path,
      status: response.status,
      ok: valid,
      detail: valid ? 'ok' : 'page shell validation failed'
    })
  } catch (error) {
    results.push({ type: 'page', target: path, status: 0, ok: false, detail: error.message })
  }
}

const failed = results.filter((item) => !item.ok)
const passed = results.length - failed.length
const report = {
  generatedAt: new Date().toISOString(),
  apiBaseUrl: API_BASE_URL,
  webBaseUrl: WEB_BASE_URL,
  passed,
  failed: failed.length,
  results
}

console.log(JSON.stringify(report, null, 2))

if (failed.length > 0) {
  process.exitCode = 1
}
