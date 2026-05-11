import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import { buildEnergyForecast } from '../src/utils/backendForecast.js'
import { buildRealtimeQualityReport, normalizeRealtimeReading } from '../src/utils/realtimeQuality.js'
import { buildIntegrationDiagnostics, defaultDeviceConnectors, ensureDeviceIntegrationState, findConnectorForReading, getConnectorCalibration, updateConnectorStats } from '../src/utils/deviceIntegration.js'

const round = (value, digits = 2) => Number.parseFloat(Number(value || 0).toFixed(digits))
const toNumber = (value) => Number.parseFloat(value)
const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex')
const createToken = () => crypto.randomBytes(32).toString('hex')

const demoEnergyData = [
  {
    id: 1,
    timestamp: new Date().toISOString(),
    area: 'Building A',
    device_name: 'Main Meter 01',
    energy_kwh: 128.4,
    cost: 83.46,
    remark: 'Smart meter baseline',
    site_id: 'north-campus',
    source: 'demo'
  },
  {
    id: 2,
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    area: 'Factory Line 2',
    device_name: 'Compressor',
    energy_kwh: 76.2,
    cost: 49.53,
    remark: 'High-load production equipment',
    site_id: 'industrial-site',
    source: 'demo'
  },
  {
    id: 3,
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    area: 'Office Tower',
    device_name: 'HVAC',
    energy_kwh: 42.8,
    cost: 27.82,
    remark: 'Off-hours HVAC watch',
    site_id: 'office-portfolio',
    source: 'demo'
  }
]

const initialStore = {
  users: [],
  energyData: demoEnergyData,
  devices: [
    { id: 1, site_id: 'north-campus', area: 'Building A', device_name: 'Main Meter 01', type: 'smart_meter', status: 'watch', last_seen: demoEnergyData[0].timestamp },
    { id: 2, site_id: 'industrial-site', area: 'Factory Line 2', device_name: 'Compressor', type: 'equipment', status: 'online', last_seen: demoEnergyData[1].timestamp },
    { id: 3, site_id: 'office-portfolio', area: 'Office Tower', device_name: 'HVAC', type: 'hvac', status: 'online', last_seen: demoEnergyData[2].timestamp }
  ],
  alerts: [
    {
      id: 1,
      record_id: 1,
      area: 'Building A',
      device_name: 'Main Meter 01',
      severity: 'high',
      status: 'open',
      message: 'High usage detected for Main Meter 01 in Building A',
      created_at: new Date().toISOString()
    }
  ],
  sessions: [],
  importBatches: [],
  auditLogs: [],
  apiKeys: [],
  deviceConnectors: defaultDeviceConnectors,
  integrationDiagnostics: null,
  apiSync: {
    status: 'ready',
    source: 'vercel-serverless-demo',
    accepted_records: 0,
    rejected_records: 0,
    last_sync_at: null,
    quality_score: 0,
    last_quality_report: null,
    connected_sources: [],
    notes: ['POST /api/meter-readings accepts smart meter, BMS, IoT gateway, or utility portal readings.']
  },
  settings: {
    highEnergyThreshold: 90,
    highCostThreshold: 60,
    tariffPerKwh: 0.65,
    targetSavingRate: 0.12
  }
}

const store = globalThis.__energyOrbitServerlessStore || structuredClone(initialStore)
globalThis.__energyOrbitServerlessStore = store

const send = (res, status, body) => {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

const readBody = async (req) => {
  if (req.body) return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

const nextId = (items) => items.length > 0 ? Math.max(...items.map((item) => Number(item.id) || 0)) + 1 : 1

const logAudit = (action, detail = '', req = null, userId = null) => {
  store.auditLogs = store.auditLogs || []
  store.auditLogs.unshift({
    id: nextId(store.auditLogs),
    userId,
    action,
    detail,
    ip: req?.headers?.['x-forwarded-for'] || '',
    createdAt: new Date().toISOString()
  })
  store.auditLogs = store.auditLogs.slice(0, 500)
}

const getAuthorizationToken = (req) => {
  const header = req.headers.authorization || ''
  return header.startsWith('Bearer ') ? header.slice(7).trim() : ''
}

const createSession = (user, req) => {
  const token = createToken()
  const session = {
    id: nextId(store.sessions || []),
    userId: user.id || user.username,
    username: user.username,
    tokenHash: sha256(token),
    role: user.role || 'ADMIN',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString()
  }
  store.sessions = [session, ...(store.sessions || [])].slice(0, 100)
  logAudit('auth.signin', `User ${user.username} signed in`, req, session.userId)
  return { token, session }
}

const validateSession = (req) => {
  const token = getAuthorizationToken(req)
  if (!token) return null
  const tokenHash = sha256(token)
  return (store.sessions || []).find((item) => item.tokenHash === tokenHash && new Date(item.expiresAt) > new Date()) || null
}

const validateApiKey = (req) => {
  const provided = req.headers['x-api-key'] || req.headers.authorization?.replace(/^Bearer\s+/i, '')
  const activeKeys = (store.apiKeys || []).filter((item) => item.status === 'active')
  if (!provided) return { valid: process.env.ENFORCE_API_KEY !== 'true', key: null, reason: 'missing api key' }
  const match = activeKeys.find((item) => {
    if (item.keyHash === sha256(provided)) return true
    if (!String(item.keyHash || '').startsWith('$2')) return false
    return bcrypt.compareSync(provided, item.keyHash)
  })
  if (match) {
    match.lastUsedAt = new Date().toISOString()
    return { valid: true, key: match }
  }
  return { valid: false, key: null, reason: 'invalid api key' }
}

const validateEnergyRecordDetailed = (record, existingKeys = new Set()) => {
  const error = validateEnergyRecord(record)
  if (error) return [error]
  const key = `${new Date(record.timestamp).toISOString()}|${record.area}|${record.device_name}`
  if (existingKeys.has(key)) return ['Duplicate timestamp + area + device record']
  return []
}

const normalizeEnergyRecord = (record, id) => ({
  id,
  timestamp: record.timestamp,
  area: record.area,
  device_name: record.device_name,
  energy_kwh: round(record.energy_kwh),
  cost: round(record.cost),
  remark: record.remark || '',
  site_id: record.site_id || '',
  source: record.source || 'manual',
  ingestion_key: record.ingestion_key || '',
  received_at: record.received_at || '',
  connector_id: record.connector_id || '',
  raw_energy_kwh: record.raw_energy_kwh ?? null,
  quality_score: record.quality_score ?? null,
  quality_flags: Array.isArray(record.quality_flags) ? record.quality_flags : []
})

const validateEnergyRecord = (record) => {
  if (!record || typeof record !== 'object') return 'Invalid data format'
  const requiredFields = ['timestamp', 'area', 'device_name', 'energy_kwh', 'cost']
  const missingFields = requiredFields.filter((field) => record[field] === undefined || record[field] === '')
  if (missingFields.length > 0) return `Missing required fields: ${missingFields.join(', ')}`
  if (Number.isNaN(new Date(record.timestamp).getTime())) return 'Invalid timestamp'
  if (Number.isNaN(toNumber(record.energy_kwh)) || Number.isNaN(toNumber(record.cost))) return 'Energy and cost must be valid numbers'
  if (toNumber(record.energy_kwh) < 0 || toNumber(record.cost) < 0) return 'Energy and cost cannot be negative'
  if (toNumber(record.energy_kwh) > 100000) return 'Energy is outside the supported range'
  return null
}

const isAnomaly = (record) => record.energy_kwh > store.settings.highEnergyThreshold || record.cost > store.settings.highCostThreshold

const upsertDevice = (record) => {
  const existing = store.devices.find((device) => device.area === record.area && device.device_name === record.device_name)
  if (existing) {
    existing.site_id = record.site_id || existing.site_id
    existing.last_seen = record.timestamp
    existing.status = isAnomaly(record) ? 'watch' : 'online'
    return existing
  }
  const device = {
    id: nextId(store.devices),
    site_id: record.site_id || record.area.toLowerCase().replace(/\s+/g, '-'),
    area: record.area,
    device_name: record.device_name,
    type: record.source === 'smart_meter' ? 'smart_meter' : 'equipment',
    status: isAnomaly(record) ? 'watch' : 'online',
    last_seen: record.timestamp
  }
  store.devices.push(device)
  return device
}

const createAlertIfNeeded = (record) => {
  if (!isAnomaly(record)) return null
  const alert = {
    id: nextId(store.alerts),
    record_id: record.id,
    area: record.area,
    device_name: record.device_name,
    severity: record.energy_kwh > store.settings.highEnergyThreshold * 1.4 || record.cost > store.settings.highCostThreshold * 1.4 ? 'high' : 'medium',
    status: 'open',
    message: `High usage detected for ${record.device_name} in ${record.area}`,
    created_at: new Date().toISOString()
  }
  store.alerts.push(alert)
  return alert
}

const addRecord = (record) => {
  const validationError = validateEnergyRecord(record)
  if (validationError) return { error: validationError }
  const newRecord = normalizeEnergyRecord(record, nextId(store.energyData))
  store.energyData.push(newRecord)
  upsertDevice(newRecord)
  const alert = createAlertIfNeeded(newRecord)
  return { record: newRecord, alert }
}

const filterRecords = (records, query) => records.filter((item) => {
  if (query.area && item.area !== query.area) return false
  if (query.device_name && item.device_name !== query.device_name) return false
  const date = new Date(item.timestamp)
  if (query.startDate && date < new Date(query.startDate)) return false
  if (query.endDate) {
    const end = new Date(query.endDate)
    end.setHours(23, 59, 59, 999)
    if (date > end) return false
  }
  return true
})

const summarize = (records) => {
  const totalEnergy = records.reduce((sum, item) => sum + item.energy_kwh, 0)
  const totalCost = records.reduce((sum, item) => sum + item.cost, 0)
  const anomalyRecords = records.filter(isAnomaly)
  const byArea = Object.values(records.reduce((map, item) => {
    map[item.area] = map[item.area] || { area: item.area, energy_kwh: 0, cost: 0, records: 0, alerts: 0 }
    map[item.area].energy_kwh += item.energy_kwh
    map[item.area].cost += item.cost
    map[item.area].records += 1
    if (isAnomaly(item)) map[item.area].alerts += 1
    return map
  }, {})).map((item) => ({ ...item, energy_kwh: round(item.energy_kwh), cost: round(item.cost) }))
  const byDevice = Object.values(records.reduce((map, item) => {
    map[item.device_name] = map[item.device_name] || { device_name: item.device_name, energy_kwh: 0, cost: 0, records: 0, alerts: 0 }
    map[item.device_name].energy_kwh += item.energy_kwh
    map[item.device_name].cost += item.cost
    map[item.device_name].records += 1
    if (isAnomaly(item)) map[item.device_name].alerts += 1
    return map
  }, {})).map((item) => ({ ...item, energy_kwh: round(item.energy_kwh), cost: round(item.cost) }))

  return {
    totals: {
      records: records.length,
      energy_kwh: round(totalEnergy),
      cost: round(totalCost),
      devices: new Set(records.map((item) => item.device_name)).size,
      areas: new Set(records.map((item) => item.area)).size,
      open_alerts: store.alerts.filter((alert) => alert.status === 'open').length,
      anomaly_records: anomalyRecords.length
    },
    byArea: byArea.sort((a, b) => b.energy_kwh - a.energy_kwh),
    byDevice: byDevice.sort((a, b) => b.energy_kwh - a.energy_kwh)
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,PATCH,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key')

  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname.replace(/^\/api/, '') || '/'
  const query = Object.fromEntries(url.searchParams.entries())

  try {
    if (path === '/backend-info' && req.method === 'GET') {
      ensureDeviceIntegrationState(store)
      return send(res, 200, {
        name: 'Energy Orbit Backend',
        runtime: 'Vercel serverless export',
        version: '3.0',
        database_mode: 'serverless-memory-demo',
        production_schema: 'prisma/schema.prisma',
        capabilities: ['energy records', 'smart meter readings', 'device connector registry', 'device heartbeat', 'connector calibration', 'integration diagnostics', 'realtime quality control', 'duplicate protection', 'unit normalization', 'devices', 'alerts', 'sync status', 'summary analytics', 'savings model', 'ensemble forecast', 'forecast backtesting', 'session tokens', 'api keys', 'audit logs', 'import batches'],
        counts: {
          users: store.users.length,
          sessions: (store.sessions || []).length,
          apiKeys: (store.apiKeys || []).length,
          deviceConnectors: (store.deviceConnectors || []).length,
          importBatches: (store.importBatches || []).length,
          auditLogs: (store.auditLogs || []).length
        }
      })
    }

    if (path === '/signup' && req.method === 'POST') {
      const { username, password, email, role } = await readBody(req)
      if (!username || !password) return send(res, 400, { message: 'Username and password are required' })
      if (store.users.some((user) => user.username === username)) return send(res, 400, { message: 'Username already exists' })
      const user = { id: nextId(store.users), username, email: email || '', role: role || 'ADMIN', password: await bcrypt.hash(password, 10), createdAt: new Date().toISOString() }
      store.users.push(user)
      logAudit('auth.signup', `User ${username} created`, req, user.id)
      return send(res, 201, { message: 'Registration successful' })
    }

    if (path === '/signin' && req.method === 'POST') {
      const { username, password } = await readBody(req)
      const user = store.users.find((existingUser) => existingUser.username === username)
      if (!user || !(await bcrypt.compare(password, user.password))) return send(res, 400, { message: 'Invalid username or password' })
      const { token, session } = createSession(user, req)
      return send(res, 200, { message: 'Login successful', token, user: { username: user.username, role: user.role || 'ADMIN' }, expiresAt: session.expiresAt })
    }

    if (path === '/auth/session' && req.method === 'GET') {
      const session = validateSession(req)
      if (!session) return send(res, 401, { authenticated: false })
      return send(res, 200, { authenticated: true, user: { username: session.username, role: session.role }, expiresAt: session.expiresAt })
    }

    if (path === '/energy-data' && req.method === 'GET') return send(res, 200, filterRecords(store.energyData, query))

    if (path === '/energy-data' && req.method === 'POST') {
      const result = addRecord({ ...(await readBody(req)), source: 'manual' })
      if (result.error) return send(res, 400, { message: result.error })
      return send(res, 201, result.record)
    }

    if (path === '/energy-data' && req.method === 'DELETE') {
      const deletedRecords = store.energyData.length
      store.energyData = []
      store.alerts = []
      store.devices = []
      store.apiSync.accepted_records = 0
      store.apiSync.rejected_records = 0
      store.apiSync.last_sync_at = null
      return send(res, 200, { success: true, message: 'All energy data cleared', deletedRecords })
    }

    if (path === '/energy-data/import' && req.method === 'POST') {
      const body = await readBody(req)
      const records = Array.isArray(body.data) ? body.data : []
      const mode = body.mode === 'replace' ? 'replace' : 'append'
      const existingKeys = new Set(store.energyData.map((item) => `${new Date(item.timestamp).toISOString()}|${item.area}|${item.device_name}`))
      const accepted = []
      const errors = []
      records.forEach((record, index) => {
        const candidate = { ...record, source: record.source || 'csv' }
        const reasons = validateEnergyRecordDetailed(candidate, existingKeys)
        if (reasons.length > 0) {
          errors.push({ line: index + 1, reasons, record })
          return
        }
        existingKeys.add(`${new Date(candidate.timestamp).toISOString()}|${candidate.area}|${candidate.device_name}`)
        accepted.push(candidate)
      })
      if (mode === 'replace' && accepted.length > 0) {
        store.energyData = []
        store.alerts = []
        store.devices = []
      }
      let imported = 0
      accepted.forEach((record) => {
        const result = addRecord(record)
        if (result.record) imported += 1
        else errors.push({ line: null, reasons: [result.error], record })
      })
      const batch = { id: nextId(store.importBatches || []), source: body.source || 'csv-import', mode, importedRows: imported, rejectedRows: errors.length, errors: errors.slice(0, 50), createdAt: new Date().toISOString() }
      store.importBatches = [batch, ...(store.importBatches || [])].slice(0, 100)
      logAudit('energy.import', `Imported ${batch.importedRows} rows, rejected ${batch.rejectedRows}`, req)
      return send(res, errors.length > 0 ? 207 : 200, { success: imported > 0, message: 'Data import completed', count: imported, successCount: imported, errorCount: errors.length, skipped: errors.length, batch, errors })
    }

    const deleteMatch = path.match(/^\/energy-data\/(\d+)$/)
    if (deleteMatch && req.method === 'DELETE') {
      const id = Number.parseInt(deleteMatch[1], 10)
      const initialLength = store.energyData.length
      store.energyData = store.energyData.filter((item) => item.id !== id)
      store.alerts = store.alerts.filter((alert) => alert.record_id !== id)
      if (store.energyData.length === initialLength) return send(res, 404, { message: 'Data not found' })
      return send(res, 200, { message: 'Data deleted successfully' })
    }

    if (path === '/meter-readings' && req.method === 'POST') {
      ensureDeviceIntegrationState(store)
      const apiAuth = validateApiKey(req)
      if (!apiAuth.valid) {
        logAudit('api.rejected', apiAuth.reason, req)
        return send(res, 401, { message: 'Invalid or missing API key', reason: apiAuth.reason })
      }
      const body = await readBody(req)
      const readings = Array.isArray(body.readings) ? body.readings : [body]
      const accepted = []
      const rejected = []
      const connectorStats = new Map()
      readings.forEach((reading, index) => {
        const connector = findConnectorForReading(store.deviceConnectors, reading)
        const quality = normalizeRealtimeReading(reading, {
          settings: store.settings,
          existingRecords: store.energyData,
          source: body.source || reading.source || connector?.protocol || 'api',
          connector,
          calibration: getConnectorCalibration(connector)
        })
        const connectorKey = connector?.id || 'unmatched'
        connectorStats.set(connectorKey, connectorStats.get(connectorKey) || { connector, accepted: 0, rejected: 0, quality: [] })
        if (!quality.ok) {
          rejected.push({ index, reading, reason: quality.errors.join('; '), quality_flags: quality.qualityFlags })
          connectorStats.get(connectorKey).rejected += 1
          return
        }
        const result = addRecord(quality.normalized)
        if (result.record) {
          accepted.push({ record: result.record, quality_flags: quality.qualityFlags, quality_score: quality.qualityScore })
          connectorStats.get(connectorKey).accepted += 1
          connectorStats.get(connectorKey).quality.push(quality.qualityScore)
        } else {
          rejected.push({ index, reading, reason: result.error })
          connectorStats.get(connectorKey).rejected += 1
        }
      })
      const qualityReport = buildRealtimeQualityReport(accepted, rejected)
      for (const stats of connectorStats.values()) {
        const averageScore = stats.quality.length > 0
          ? stats.quality.reduce((sum, value) => sum + value, 0) / stats.quality.length
          : 0
        updateConnectorStats(stats.connector, stats.accepted, stats.rejected, averageScore)
      }
      store.apiSync.status = rejected.length > 0 ? 'partial' : 'healthy'
      store.apiSync.accepted_records += accepted.length
      store.apiSync.rejected_records += rejected.length
      store.apiSync.last_sync_at = new Date().toISOString()
      store.apiSync.quality_score = qualityReport.average_quality_score
      store.apiSync.last_quality_report = qualityReport
      store.apiSync.connected_sources = Array.from(new Set([
        ...(store.apiSync.connected_sources || []),
        ...accepted.map((item) => item.record.source).filter(Boolean)
      ])).slice(0, 20)
      store.integrationDiagnostics = buildIntegrationDiagnostics(store)
      logAudit('api.meter_readings.v3', `Accepted ${accepted.length}, rejected ${rejected.length}, quality ${qualityReport.average_quality_score}`, req)
      return send(res, rejected.length > 0 ? 207 : 201, {
        accepted: accepted.map((item) => item.record),
        rejected,
        quality: qualityReport,
        sync: store.apiSync
      })
    }

    if (path === '/realtime/quality' && req.method === 'GET') {
      ensureDeviceIntegrationState(store)
      const realtimeRecords = store.energyData.filter((record) => ['api', 'smart_meter', 'usb_serial', 'usb_serial_simulator', 'realtime_api'].includes(record.source))
      const averageQuality = realtimeRecords.length > 0
        ? round(realtimeRecords.reduce((sum, item) => sum + Number(item.quality_score || 100), 0) / realtimeRecords.length, 1)
        : 0
      const bySource = Object.values(realtimeRecords.reduce((map, record) => {
        const source = record.source || 'unknown'
        map[source] = map[source] || { source, records: 0, average_quality_score: 0, flags: {} }
        map[source].records += 1
        map[source].average_quality_score += Number(record.quality_score || 100)
        for (const flag of record.quality_flags || []) map[source].flags[flag] = (map[source].flags[flag] || 0) + 1
        return map
      }, {})).map((item) => ({
        ...item,
        average_quality_score: item.records > 0 ? round(item.average_quality_score / item.records, 1) : 0
      }))
      return send(res, 200, {
        version: '3.0',
        realtime_records: realtimeRecords.length,
        average_quality_score: averageQuality,
        last_sync_at: store.apiSync.last_sync_at,
        last_quality_report: store.apiSync.last_quality_report,
        bySource
      })
    }

    if (path === '/device-connectors' && req.method === 'GET') {
      ensureDeviceIntegrationState(store)
      return send(res, 200, store.deviceConnectors)
    }

    if (path === '/device-connectors/register' && req.method === 'POST') {
      ensureDeviceIntegrationState(store)
      const body = await readBody(req)
      const connector = {
        id: nextId(store.deviceConnectors),
        name: body.name || `Device Connector ${store.deviceConnectors.length + 1}`,
        protocol: body.protocol || 'HTTP API',
        site_id: body.site_id || '',
        area: body.area || body.site_id || 'New Site',
        device_name: body.device_name || body.meter_id || 'New Meter',
        device_id: body.device_id || body.meter_id || `device-${Date.now()}`,
        status: 'ready',
        calibration_multiplier: Number(body.calibration_multiplier) > 0 ? Number(body.calibration_multiplier) : 1,
        calibration_offset_kwh: Number.isFinite(Number(body.calibration_offset_kwh)) ? Number(body.calibration_offset_kwh) : 0,
        expected_interval_minutes: Number(body.expected_interval_minutes) > 0 ? Number(body.expected_interval_minutes) : 15,
        last_seen_at: null,
        total_accepted: 0,
        total_rejected: 0,
        average_quality_score: 0,
        notes: body.notes || 'Registered from serverless device connector API.'
      }
      store.deviceConnectors.push(connector)
      store.integrationDiagnostics = buildIntegrationDiagnostics(store)
      logAudit('device_connector.register', `Registered connector ${connector.name}`, req)
      return send(res, 201, connector)
    }

    const connectorHeartbeatMatch = path.match(/^\/device-connectors\/(\d+)\/heartbeat$/)
    if (connectorHeartbeatMatch && req.method === 'POST') {
      ensureDeviceIntegrationState(store)
      const body = await readBody(req)
      const connector = store.deviceConnectors.find((item) => item.id === Number.parseInt(connectorHeartbeatMatch[1], 10))
      if (!connector) return send(res, 404, { message: 'Device connector not found' })
      connector.status = body.status || 'online'
      connector.last_seen_at = new Date().toISOString()
      connector.firmware = body.firmware || connector.firmware || ''
      connector.ip = req.headers?.['x-forwarded-for'] || connector.ip || ''
      store.integrationDiagnostics = buildIntegrationDiagnostics(store)
      logAudit('device_connector.heartbeat', `${connector.name} heartbeat ${connector.status}`, req)
      return send(res, 200, { success: true, connector })
    }

    const connectorCalibrationMatch = path.match(/^\/device-connectors\/(\d+)\/calibration$/)
    if (connectorCalibrationMatch && req.method === 'PATCH') {
      ensureDeviceIntegrationState(store)
      const body = await readBody(req)
      const connector = store.deviceConnectors.find((item) => item.id === Number.parseInt(connectorCalibrationMatch[1], 10))
      if (!connector) return send(res, 404, { message: 'Device connector not found' })
      if (Number(body.calibration_multiplier) > 0) connector.calibration_multiplier = Number(body.calibration_multiplier)
      if (Number.isFinite(Number(body.calibration_offset_kwh))) connector.calibration_offset_kwh = Number(body.calibration_offset_kwh)
      if (Number(body.expected_interval_minutes) > 0) connector.expected_interval_minutes = Number(body.expected_interval_minutes)
      connector.calibrated_at = new Date().toISOString()
      store.integrationDiagnostics = buildIntegrationDiagnostics(store)
      logAudit('device_connector.calibration', `${connector.name} calibration updated`, req)
      return send(res, 200, connector)
    }

    if (path === '/integration/diagnostics' && req.method === 'GET') {
      ensureDeviceIntegrationState(store)
      const forecast = buildEnergyForecast(store.energyData, store.settings, { horizon: 14 })
      store.latestForecast = {
        generated_at: forecast.generated_at,
        accuracy_score: forecast.accuracy_score,
        confidence: forecast.confidence,
        method: forecast.method
      }
      store.integrationDiagnostics = buildIntegrationDiagnostics(store)
      return send(res, 200, {
        ...store.integrationDiagnostics,
        forecast: store.latestForecast,
        connector_sample_payload: {
          connector_id: 1,
          timestamp: new Date().toISOString(),
          area: 'North Campus',
          device_name: 'Main Meter 01',
          energy_kwh: 12.4,
          cost: 8.06,
          external_id: 'gateway-unique-sequence-001'
        }
      })
    }

    if (path === '/import-batches' && req.method === 'GET') return send(res, 200, store.importBatches || [])

    if (path === '/audit-logs' && req.method === 'GET') return send(res, 200, (store.auditLogs || []).slice(0, 100))

    if (path === '/api-keys' && req.method === 'GET') {
      return send(res, 200, (store.apiKeys || []).map((item) => ({ id: item.id, name: item.name, prefix: item.prefix, status: item.status, lastUsedAt: item.lastUsedAt, createdAt: item.createdAt })))
    }

    if (path === '/api-keys' && req.method === 'POST') {
      const body = await readBody(req)
      const rawKey = `eo_live_${crypto.randomBytes(24).toString('hex')}`
      const apiKey = { id: nextId(store.apiKeys || []), name: body.name || `API Key ${(store.apiKeys || []).length + 1}`, keyHash: sha256(rawKey), prefix: `${rawKey.slice(0, 14)}...`, status: 'active', lastUsedAt: null, createdAt: new Date().toISOString() }
      store.apiKeys = [apiKey, ...(store.apiKeys || [])].slice(0, 50)
      logAudit('api_key.create', `Created API key ${apiKey.name}`, req)
      return send(res, 201, { id: apiKey.id, name: apiKey.name, key: rawKey, prefix: apiKey.prefix, status: apiKey.status, createdAt: apiKey.createdAt, warning: 'Store this key now. The raw value is only returned once.' })
    }

    const apiKeyMatch = path.match(/^\/api-keys\/(\d+)$/)
    if (apiKeyMatch && req.method === 'PATCH') {
      const body = await readBody(req)
      const key = (store.apiKeys || []).find((item) => item.id === Number.parseInt(apiKeyMatch[1], 10))
      if (!key) return send(res, 404, { message: 'API key not found' })
      key.status = body.status || key.status
      logAudit('api_key.update', `Updated API key ${key.name} to ${key.status}`, req)
      return send(res, 200, { id: key.id, name: key.name, prefix: key.prefix, status: key.status, lastUsedAt: key.lastUsedAt, createdAt: key.createdAt })
    }

    if (path === '/sync-status' && req.method === 'GET') {
      return send(res, 200, { ...store.apiSync, devices: store.devices.length, open_alerts: store.alerts.filter((alert) => alert.status === 'open').length })
    }

    if (path === '/devices' && req.method === 'GET') return send(res, 200, store.devices)

    if (path === '/alerts' && req.method === 'GET') {
      return send(res, 200, [...store.alerts].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)))
    }

    const alertMatch = path.match(/^\/alerts\/(\d+)$/)
    if (alertMatch && req.method === 'PATCH') {
      const alert = store.alerts.find((item) => item.id === Number.parseInt(alertMatch[1], 10))
      if (!alert) return send(res, 404, { message: 'Alert not found' })
      const body = await readBody(req)
      alert.status = body.status || alert.status
      alert.assignee = body.assignee || alert.assignee
      alert.updated_at = new Date().toISOString()
      logAudit('alert.update', `Alert ${alert.id} updated to ${alert.status}`, req)
      return send(res, 200, alert)
    }

    if (path === '/analytics/summary' && req.method === 'GET') return send(res, 200, summarize(filterRecords(store.energyData, query)))

    if (path === '/analytics/savings' && req.method === 'GET') {
      const summary = summarize(filterRecords(store.energyData, query))
      const estimatedSaving = summary.totals.cost * store.settings.targetSavingRate
      return send(res, 200, {
        baseline_cost: summary.totals.cost,
        target_saving_rate: store.settings.targetSavingRate,
        estimated_saving: round(estimatedSaving),
        payback_days_sample: estimatedSaving > 0 ? Math.max(1, Math.round((1200 / estimatedSaving) * 30)) : null,
        recommended_actions: ['Review high-load devices during off-hours.', 'Close recurring alerts before changing thresholds.', 'Connect smart meters or BMS through /api/meter-readings for automated sync.']
      })
    }

    if (path === '/analytics/forecast' && req.method === 'GET') {
      const records = filterRecords(store.energyData, query)
      return send(res, 200, buildEnergyForecast(records, store.settings, { horizon: query.horizon }))
    }

    if (path === '/market-indices' && req.method === 'GET') {
      return send(res, 200, {
        indices: [
          { symbol: 'ENERGY', label: 'Energy Cost Index', value: 128.6, change: 1.4, changePercent: 1.1, source: 'Demo' },
          { symbol: 'CARBON', label: 'Carbon Price Index', value: 84.2, change: -0.8, changePercent: -0.94, source: 'Demo' }
        ],
        refreshedAt: new Date().toISOString(),
        note: 'Demo market data for product presentation.'
      })
    }

    return send(res, 404, { message: 'Not found' })
  } catch (error) {
    console.error('API error:', error)
    return send(res, 500, { message: 'Server error' })
  }
}
