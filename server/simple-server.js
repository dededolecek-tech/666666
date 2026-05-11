import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import nodemailer from 'nodemailer'
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { buildEnergyForecast } from '../src/utils/backendForecast.js'
import { buildRealtimeQualityReport, normalizeRealtimeReading } from '../src/utils/realtimeQuality.js'
import { buildIntegrationDiagnostics, defaultDeviceConnectors, ensureDeviceIntegrationState, findConnectorForReading, getConnectorCalibration, updateConnectorStats } from '../src/utils/deviceIntegration.js'
import { getDatabaseMode } from './db/prisma.js'
import { buildProductionSql, getProductionSchemaSummary, productionSchemaVersion } from './db/production-schema.js'
import { evaluatePermission, getRoleMatrix, resolveRequestActor } from './security/permissions.js'
import { buildQueueSummary, enqueueIngestionJob, ensureQueueState, markJobCompleted, markJobFailed, markJobRunning } from './queue/ingestion-queue.js'

const app = express()
const PORT = process.env.PORT || 3001
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.join(__dirname, 'data')
const DB_FILE = path.join(DATA_DIR, 'energy-backend.json')
const ML_FORECAST_SCRIPT = path.join(__dirname, '..', 'scripts', 'ml_energy_forecast.py')
const OWNER_USERNAME = process.env.OWNER_USERNAME || 'owner'
const OWNER_PASSWORD = process.env.OWNER_PASSWORD || 'EnergyOrbit@2026'
const OWNER_EMAIL = process.env.OWNER_EMAIL || '506080712@qq.com'

app.use(cors())
app.use(express.json({ limit: '2mb' }))

const demoEnergyData = [
  {
    id: 1,
    timestamp: new Date().toISOString(),
    area: 'Building A',
    device_name: 'Main Meter 01',
    energy_kwh: 128.4,
    cost: 83.46,
    remark: 'Smart meter baseline'
  },
  {
    id: 2,
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    area: 'Factory Line 2',
    device_name: 'Compressor',
    energy_kwh: 76.2,
    cost: 49.53,
    remark: 'High-load production equipment'
  },
  {
    id: 3,
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    area: 'Office Tower',
    device_name: 'HVAC',
    energy_kwh: 42.8,
    cost: 27.82,
    remark: 'Off-hours HVAC watch'
  }
]

const initialDb = {
  users: [],
  energyData: demoEnergyData,
  devices: [
    { id: 1, site_id: 'north-campus', area: 'Building A', device_name: 'Main Meter 01', type: 'smart_meter', status: 'online', last_seen: new Date().toISOString() },
    { id: 2, site_id: 'industrial-site', area: 'Factory Line 2', device_name: 'Compressor', type: 'equipment', status: 'watch', last_seen: new Date(Date.now() - 3600000).toISOString() },
    { id: 3, site_id: 'office-portfolio', area: 'Office Tower', device_name: 'HVAC', type: 'hvac', status: 'online', last_seen: new Date(Date.now() - 7200000).toISOString() }
  ],
  alerts: [],
  sessions: [],
  emailVerificationCodes: [],
  importBatches: [],
  auditLogs: [],
  ownerBillingAccounts: [
    { id: 1, name: '东辰制造园区', plan: 'Enterprise Pilot', renewal: '2026-08-15', arr: 128000, risk: '正常', status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { id: 2, name: '海桥商业中心', plan: 'Professional', renewal: '2026-07-01', arr: 96000, risk: '需确认付款主体', status: 'trial', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { id: 3, name: '明湖能源管理中心', plan: 'Starter Plus', renewal: '2026-06-20', arr: 68000, risk: '正常', status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
  ],
  ownerSupportTickets: [
    { id: 1, code: 'SUP-1027', title: 'API 网关推送数据字段需要确认', customer: '东辰制造园区', owner: '运维', priority: '高', status: '处理中', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { id: 2, code: 'SUP-1024', title: '月度报表需要增加峰谷电费拆分', customer: '海桥商业中心', owner: '财务', priority: '中', status: '待发布', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { id: 3, code: 'SUP-1019', title: '现场电表点位命名规范整理', customer: '北岸学校后勤处', owner: '管理员', priority: '中', status: '待处理', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
  ],
  ownerSystemServices: [
    { id: 1, service: 'Frontend Web App', status: 'Online', uptime: '99.98%', latency: '42ms', lastCheck: new Date().toISOString() },
    { id: 2, service: 'Owner API', status: 'Online', uptime: '99.92%', latency: '68ms', lastCheck: new Date().toISOString() },
    { id: 3, service: 'Forecast Model Service', status: 'Online', uptime: '99.71%', latency: '214ms', lastCheck: new Date().toISOString() },
    { id: 4, service: 'Local JSON Database', status: 'Demo Mode', uptime: 'Local', latency: '18ms', lastCheck: new Date().toISOString() },
    { id: 5, service: 'Email Verification', status: 'Configured', uptime: 'Mock/SMTP', latency: '120ms', lastCheck: new Date().toISOString() },
    { id: 6, service: 'Edge Gateway Connector', status: 'Pending Device', uptime: 'Ready', latency: '-', lastCheck: new Date().toISOString() }
  ],
  apiKeys: [],
  ingestionQueue: [],
  syncLogs: [],
  deviceConnectors: defaultDeviceConnectors,
  integrationDiagnostics: null,
  apiSync: {
    status: 'ready',
    source: 'demo-api',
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

const toNumber = (value) => Number.parseFloat(value)
const round = (value, digits = 2) => Number.parseFloat(Number(value || 0).toFixed(digits))
const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex')
const createToken = () => crypto.randomBytes(32).toString('hex')
const normalizeEmail = (email) => String(email || '').trim().toLowerCase()
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const createVerificationCode = () => String(crypto.randomInt(100000, 1000000))

const sanitizeUserForOwner = (user) => ({
  id: user.id,
  username: user.username,
  email: user.email || '',
  role: user.role || 'VIEWER',
  owner: Boolean(user.owner),
  emailVerifiedAt: user.emailVerifiedAt || '',
  createdAt: user.createdAt || '',
  passwordHash: user.password || user.passwordHash || '',
  passwordStatus: 'hashed-only',
  passwordNote: 'Plaintext passwords are never stored. Use reset if a user forgets the password.'
})

const ensureOwnerUser = async (db) => {
  db.users = db.users || []
  let owner = db.users.find((user) => user.username === OWNER_USERNAME || user.owner)
  const passwordHash = await bcrypt.hash(OWNER_PASSWORD, 10)
  if (!owner) {
    owner = {
      id: nextId(db.users),
      username: OWNER_USERNAME,
      email: OWNER_EMAIL,
      role: 'ADMIN',
      owner: true,
      password: passwordHash,
      emailVerifiedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    }
    db.users.unshift(owner)
    return owner
  }
  owner.username = OWNER_USERNAME
  owner.email = owner.email || OWNER_EMAIL
  owner.role = 'ADMIN'
  owner.owner = true
  if (!owner.password) owner.password = passwordHash
  return owner
}

const sendEmailVerificationCode = async (email, code) => {
  const hasSmtp = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  const subject = 'Energy Orbit 登录验证码'
  const text = `您的 Energy Orbit 登录验证码是：${code}。验证码 10 分钟内有效，请勿转发给他人。`

  if (!hasSmtp) {
    return {
      delivery: 'demo',
      message: 'SMTP is not configured. Demo mode returns the code for local testing.',
      demoCode: code
    }
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE !== 'false',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  })
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject,
    text,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6"><h2>Energy Orbit 登录验证码</h2><p>验证码：</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>10 分钟内有效，请勿转发给他人。</p></div>`
  })
  return { delivery: 'smtp', message: 'Verification code sent by email.' }
}

const runMlForecast = (records, settings, options = {}) => new Promise((resolve) => {
  const pythonCommand = process.env.PYTHON_BIN || 'python'
  const child = spawn(pythonCommand, [ML_FORECAST_SCRIPT], {
    cwd: path.join(__dirname, '..'),
    stdio: ['pipe', 'pipe', 'pipe']
  })
  let stdout = ''
  let stderr = ''
  const timeout = setTimeout(() => {
    child.kill()
    resolve({ ok: false, reason: 'ml_timeout', message: 'ML forecast timed out.' })
  }, Number(process.env.ML_FORECAST_TIMEOUT_MS || 45000))

  child.stdout.on('data', (chunk) => { stdout += chunk.toString() })
  child.stderr.on('data', (chunk) => { stderr += chunk.toString() })
  child.on('error', (error) => {
    clearTimeout(timeout)
    resolve({ ok: false, reason: 'ml_process_error', message: error.message })
  })
  child.on('close', (code) => {
    clearTimeout(timeout)
    if (code !== 0) {
      resolve({ ok: false, reason: 'ml_script_failed', message: stderr || `Python exited with ${code}` })
      return
    }
    try {
      resolve(JSON.parse(stdout))
    } catch (error) {
      resolve({ ok: false, reason: 'ml_parse_failed', message: error.message, raw: stdout, stderr })
    }
  })
  child.stdin.write(JSON.stringify({
    records,
    settings,
    horizon: Number(options.horizon) || 14,
    model_mode: options.modelMode || options.model_mode || 'auto',
    model: options.model || options.modelMode || 'auto'
  }))
  child.stdin.end()
})

const readDb = async () => {
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return {
      ...initialDb,
      ...parsed,
      apiSync: {
        ...initialDb.apiSync,
        ...(parsed.apiSync || {})
      },
      settings: {
        ...initialDb.settings,
        ...(parsed.settings || {})
      },
      sessions: parsed.sessions || [],
      emailVerificationCodes: parsed.emailVerificationCodes || [],
      importBatches: parsed.importBatches || [],
      auditLogs: parsed.auditLogs || [],
      ownerBillingAccounts: parsed.ownerBillingAccounts || structuredClone(initialDb.ownerBillingAccounts),
      ownerSupportTickets: parsed.ownerSupportTickets || structuredClone(initialDb.ownerSupportTickets),
      ownerSystemServices: parsed.ownerSystemServices || structuredClone(initialDb.ownerSystemServices),
      apiKeys: parsed.apiKeys || [],
      ingestionQueue: parsed.ingestionQueue || [],
      syncLogs: parsed.syncLogs || [],
      deviceConnectors: parsed.deviceConnectors || structuredClone(defaultDeviceConnectors),
      integrationDiagnostics: parsed.integrationDiagnostics || null
    }
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true })
    await fs.writeFile(DB_FILE, JSON.stringify(initialDb, null, 2))
    return structuredClone(initialDb)
  }
}

const writeDb = async (db) => {
  ensureDeviceIntegrationState(db)
  ensureQueueState(db)
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2))
}

const nextId = (items) => items.length > 0 ? Math.max(...items.map((item) => Number(item.id) || 0)) + 1 : 1

const logAudit = (db, action, detail = '', req = null, userId = null) => {
  db.auditLogs = db.auditLogs || []
  db.auditLogs.unshift({
    id: nextId(db.auditLogs),
    userId,
    action,
    detail,
    ip: req?.ip || req?.headers?.['x-forwarded-for'] || '',
    createdAt: new Date().toISOString()
  })
  db.auditLogs = db.auditLogs.slice(0, 500)
}

const validateEnergyRecordDetailed = (record, existingKeys = new Set()) => {
  const error = validateEnergyRecord(record)
  if (error) return [error]
  const key = `${new Date(record.timestamp).toISOString()}|${record.area}|${record.device_name}`
  if (existingKeys.has(key)) return ['Duplicate timestamp + area + device record']
  return []
}

const getAuthorizationToken = (req) => {
  const header = req.headers.authorization || ''
  return header.startsWith('Bearer ') ? header.slice(7).trim() : ''
}

const createSession = (db, user, req) => {
  const token = createToken()
  const session = {
    id: nextId(db.sessions || []),
    userId: user.id || user.username,
    username: user.username,
    tokenHash: sha256(token),
    role: user.role || 'ADMIN',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString()
  }
  db.sessions = [session, ...(db.sessions || [])].slice(0, 100)
  logAudit(db, 'auth.signin', `User ${user.username} signed in`, req, session.userId)
  return { token, session }
}

const createSingleOwnerSession = (db, user, req) => {
  db.sessions = []
  return createSession(db, user, req)
}

const validateSession = (db, req) => {
  const token = getAuthorizationToken(req)
  if (!token) return null
  const tokenHash = sha256(token)
  const session = (db.sessions || []).find((item) => item.tokenHash === tokenHash && new Date(item.expiresAt) > new Date())
  return session || null
}

const resolveOwnerActor = (db, req) => {
  const session = validateSession(db, req)
  const owner = session ? (db.users || []).find((item) => String(item.id) === String(session.userId) || item.username === session.username) : null
  return { session, owner }
}

const requireOwnerActor = (db, req, res) => {
  const { session, owner } = resolveOwnerActor(db, req)
  if (!session || !owner?.owner) {
    res.status(403).json({ message: 'Owner access required' })
    return null
  }
  return owner
}

const authorize = async (req, res, permission) => {
  const db = await readDb()
  const actor = resolveRequestActor(db, req, sha256, { strict: process.env.ENFORCE_RBAC === 'true' })
  const decision = evaluatePermission(actor, permission)
  if (!decision.allowed) {
    logAudit(db, 'security.denied', `Denied ${permission} for ${actor?.username || 'anonymous'}`, req, actor?.id || null)
    await writeDb(db)
    res.status(403).json({
      message: 'Permission denied',
      permission,
      allowedRoles: decision.allowedRoles,
      actor: actor ? { username: actor.username, role: actor.role, source: actor.source } : null
    })
    return null
  }
  return { db, actor, decision }
}

const validateApiKey = (db, req) => {
  const provided = req.headers['x-api-key'] || req.headers.authorization?.replace(/^Bearer\s+/i, '')
  const activeKeys = (db.apiKeys || []).filter((item) => item.status === 'active')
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
  quality_flags: Array.isArray(record.quality_flags) ? record.quality_flags : [],
  country: record.country || record.country_code || '',
  region: record.region || '',
  latitude: record.latitude ?? null,
  longitude: record.longitude ?? null,
  avg_irradiance_wm2: record.avg_irradiance_wm2 ?? null,
  avg_module_temp_c: record.avg_module_temp_c ?? null,
  peak_power_w: record.peak_power_w ?? null,
  samples: record.samples ?? null,
  weather_source: record.weather_source || ''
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

const isAnomaly = (record, settings) => record.energy_kwh > settings.highEnergyThreshold || record.cost > settings.highCostThreshold

const upsertDevice = (db, record) => {
  const existing = db.devices.find((device) => device.area === record.area && device.device_name === record.device_name)
  if (existing) {
    existing.site_id = record.site_id || existing.site_id
    existing.last_seen = record.timestamp
    existing.status = isAnomaly(record, db.settings) ? 'watch' : 'online'
    return existing
  }
  const device = {
    id: nextId(db.devices),
    site_id: record.site_id || record.area.toLowerCase().replace(/\s+/g, '-'),
    area: record.area,
    device_name: record.device_name,
    type: record.source === 'smart_meter' ? 'smart_meter' : 'equipment',
    status: isAnomaly(record, db.settings) ? 'watch' : 'online',
    last_seen: record.timestamp
  }
  db.devices.push(device)
  return device
}

const createAlertIfNeeded = (db, record) => {
  if (!isAnomaly(record, db.settings)) return null
  const alert = {
    id: nextId(db.alerts),
    record_id: record.id,
    area: record.area,
    device_name: record.device_name,
    severity: record.energy_kwh > db.settings.highEnergyThreshold * 1.4 || record.cost > db.settings.highCostThreshold * 1.4 ? 'high' : 'medium',
    status: 'open',
    message: `High usage detected for ${record.device_name} in ${record.area}`,
    created_at: new Date().toISOString()
  }
  db.alerts.push(alert)
  return alert
}

const addRecord = async (record) => {
  const db = await readDb()
  const validationError = validateEnergyRecord(record)
  if (validationError) return { error: validationError, status: 400 }
  const newRecord = normalizeEnergyRecord(record, nextId(db.energyData))
  db.energyData.push(newRecord)
  upsertDevice(db, newRecord)
  const alert = createAlertIfNeeded(db, newRecord)
  await writeDb(db)
  return { record: newRecord, alert }
}

const addRecordToDb = (db, record) => {
  const validationError = validateEnergyRecord(record)
  if (validationError) return { error: validationError }
  const newRecord = normalizeEnergyRecord(record, nextId(db.energyData))
  db.energyData.push(newRecord)
  upsertDevice(db, newRecord)
  const alert = createAlertIfNeeded(db, newRecord)
  return { record: newRecord, alert }
}

const summarize = (records, db) => {
  const totalEnergy = records.reduce((sum, item) => sum + item.energy_kwh, 0)
  const totalCost = records.reduce((sum, item) => sum + item.cost, 0)
  const anomalyRecords = records.filter((item) => isAnomaly(item, db.settings))
  const byArea = Object.values(records.reduce((map, item) => {
    map[item.area] = map[item.area] || { area: item.area, energy_kwh: 0, cost: 0, records: 0, alerts: 0 }
    map[item.area].energy_kwh += item.energy_kwh
    map[item.area].cost += item.cost
    map[item.area].records += 1
    if (isAnomaly(item, db.settings)) map[item.area].alerts += 1
    return map
  }, {})).map((item) => ({ ...item, energy_kwh: round(item.energy_kwh), cost: round(item.cost) }))
  const byDevice = Object.values(records.reduce((map, item) => {
    map[item.device_name] = map[item.device_name] || { device_name: item.device_name, energy_kwh: 0, cost: 0, records: 0, alerts: 0 }
    map[item.device_name].energy_kwh += item.energy_kwh
    map[item.device_name].cost += item.cost
    map[item.device_name].records += 1
    if (isAnomaly(item, db.settings)) map[item.device_name].alerts += 1
    return map
  }, {})).map((item) => ({ ...item, energy_kwh: round(item.energy_kwh), cost: round(item.cost) }))

  return {
    totals: {
      records: records.length,
      energy_kwh: round(totalEnergy),
      cost: round(totalCost),
      devices: new Set(records.map((item) => item.device_name)).size,
      areas: new Set(records.map((item) => item.area)).size,
      open_alerts: db.alerts.filter((alert) => alert.status === 'open').length,
      anomaly_records: anomalyRecords.length
    },
    byArea: byArea.sort((a, b) => b.energy_kwh - a.energy_kwh),
    byDevice: byDevice.sort((a, b) => b.energy_kwh - a.energy_kwh)
  }
}

const getDataFileStatus = async () => {
  try {
    const stat = await fs.stat(DB_FILE)
    return {
      exists: true,
      path: DB_FILE,
      sizeBytes: stat.size,
      updatedAt: stat.mtime.toISOString()
    }
  } catch {
    return {
      exists: false,
      path: DB_FILE,
      sizeBytes: 0,
      updatedAt: null
    }
  }
}

const buildOperationalChecklist = (db) => {
  const hasData = (db.energyData || []).length > 0
  const hasConnectors = (db.deviceConnectors || []).length > 0
  const hasAuditTrail = (db.auditLogs || []).length > 0
  const hasQueue = Array.isArray(db.ingestionQueue)
  const hasProductionSchema = Boolean(getProductionSchemaSummary().tableCount)
  return [
    {
      id: 'database',
      title: 'Production database schema',
      status: hasProductionSchema ? 'ready' : 'missing',
      detail: `${getProductionSchemaSummary().tableCount} tables prepared for PostgreSQL / Prisma.`
    },
    {
      id: 'data',
      title: 'Energy data availability',
      status: hasData ? 'ready' : 'needs-data',
      detail: `${(db.energyData || []).length} readings currently available.`
    },
    {
      id: 'connectors',
      title: 'Device connector registry',
      status: hasConnectors ? 'ready' : 'needs-setup',
      detail: `${(db.deviceConnectors || []).length} connector profiles configured.`
    },
    {
      id: 'queue',
      title: 'Ingestion queue and sync logs',
      status: hasQueue ? 'ready' : 'missing',
      detail: `${(db.ingestionQueue || []).length} jobs and ${(db.syncLogs || []).length} sync logs stored.`
    },
    {
      id: 'audit',
      title: 'Audit trail',
      status: hasAuditTrail ? 'ready' : 'warming-up',
      detail: `${(db.auditLogs || []).length} operation logs captured.`
    }
  ]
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

app.post('/api/signup', async (req, res) => {
  const db = await readDb()
  const { username, password, email, role } = req.body
  if (!username || !password) return res.status(400).json({ message: 'Username and password are required' })
  if (db.users.some((user) => user.username === username)) return res.status(400).json({ message: 'Username already exists' })
  const user = {
    id: nextId(db.users),
    username,
    email: email || '',
    role: role || 'ADMIN',
    password: await bcrypt.hash(password, 10),
    createdAt: new Date().toISOString()
  }
  db.users.push(user)
  logAudit(db, 'auth.signup', `User ${username} created`, req, user.id)
  await writeDb(db)
  res.status(201).json({ message: 'Registration successful' })
})

app.post('/api/signin', async (req, res) => {
  const db = await readDb()
  const { username, password } = req.body
  const user = db.users.find((existingUser) => existingUser.username === username)
  if (!user || !(await bcrypt.compare(password, user.password))) return res.status(400).json({ message: 'Invalid username or password' })
  const { token, session } = createSession(db, user, req)
  await writeDb(db)
  res.status(200).json({ message: 'Login successful', token, user: { username: user.username, email: user.email || '', role: user.role || 'ADMIN' }, expiresAt: session.expiresAt })
})

app.post('/api/owner/signin', async (req, res) => {
  const db = await readDb()
  const username = String(req.body.username || '').trim()
  const password = String(req.body.password || '')
  const owner = await ensureOwnerUser(db)
  const ownerPasswordMatches = username === OWNER_USERNAME && password === OWNER_PASSWORD
  const storedPasswordMatches = username === owner.username && await bcrypt.compare(password, owner.password)
  if (!ownerPasswordMatches && !storedPasswordMatches) {
    logAudit(db, 'owner.signin.failed', `Owner login failed for ${username || 'empty'}`, req)
    await writeDb(db)
    return res.status(401).json({ message: 'Invalid owner username or password' })
  }
  if (ownerPasswordMatches) owner.password = await bcrypt.hash(OWNER_PASSWORD, 10)
  const { token, session } = createSingleOwnerSession(db, owner, req)
  logAudit(db, 'owner.signin', 'Owner signed in and all other sessions were cleared', req, owner.id)
  await writeDb(db)
  res.status(200).json({
    message: 'Owner login successful',
    token,
    user: { username: owner.username, email: owner.email || OWNER_EMAIL, role: 'ADMIN', owner: true },
    expiresAt: session.expiresAt
  })
})

app.get('/api/owner/overview', async (req, res) => {
  const db = await readDb()
  const session = validateSession(db, req)
  const user = session ? (db.users || []).find((item) => String(item.id) === String(session.userId) || item.username === session.username) : null
  if (!session || !user?.owner) return res.status(403).json({ message: 'Owner access required' })
  const records = [...(db.energyData || [])].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  const totalEnergy = records.reduce((sum, item) => sum + Number(item.energy_kwh || 0), 0)
  const totalCost = records.reduce((sum, item) => sum + Number(item.cost || 0), 0)
  const areas = [...new Set(records.map((item) => item.area).filter(Boolean))]
  res.status(200).json({
    owner: { username: user.username, email: user.email || '', role: user.role || 'ADMIN' },
    database: {
      mode: 'json-fallback',
      file: DB_FILE,
      note: 'Local demo database. Use PostgreSQL through DATABASE_URL for production.'
    },
    stats: {
      users: (db.users || []).length,
      sessions: (db.sessions || []).length,
      energyRecords: records.length,
      devices: (db.devices || []).length,
      alerts: (db.alerts || []).length,
      importBatches: (db.importBatches || []).length,
      auditLogs: (db.auditLogs || []).length,
      totalEnergy: round(totalEnergy, 2),
      totalCost: round(totalCost, 2),
      areas
    },
    users: (db.users || []).map(sanitizeUserForOwner),
    sessions: (db.sessions || []).map((item) => ({
      id: item.id,
      userId: item.userId,
      username: item.username,
      role: item.role,
      createdAt: item.createdAt,
      expiresAt: item.expiresAt
    })),
    energyData: records.slice(0, 1000),
    importBatches: db.importBatches || [],
    ownerBillingAccounts: db.ownerBillingAccounts || [],
    ownerSupportTickets: db.ownerSupportTickets || [],
    ownerSystemServices: db.ownerSystemServices || [],
    auditLogs: (db.auditLogs || []).slice(0, 300),
    latestForecast: db.latestForecast || null
  })
})

app.post('/api/owner/billing', async (req, res) => {
  const db = await readDb()
  const owner = requireOwnerActor(db, req, res)
  if (!owner) return
  const now = new Date().toISOString()
  const item = {
    id: nextId(db.ownerBillingAccounts || []),
    name: String(req.body.name || '').trim() || 'New customer',
    plan: String(req.body.plan || '').trim() || 'Starter',
    renewal: String(req.body.renewal || '').trim() || now.slice(0, 10),
    arr: round(Number(req.body.arr || 0), 2),
    risk: String(req.body.risk || '').trim() || '正常',
    status: String(req.body.status || '').trim() || 'trial',
    createdAt: now,
    updatedAt: now
  }
  db.ownerBillingAccounts = [item, ...(db.ownerBillingAccounts || [])].slice(0, 300)
  logAudit(db, 'owner.billing.create', `Owner created billing account ${item.name}`, req, owner.id)
  await writeDb(db)
  res.status(201).json({ success: true, item })
})

app.patch('/api/owner/billing/:id', async (req, res) => {
  const db = await readDb()
  const owner = requireOwnerActor(db, req, res)
  if (!owner) return
  const item = (db.ownerBillingAccounts || []).find((entry) => String(entry.id) === String(req.params.id))
  if (!item) return res.status(404).json({ message: 'Billing account not found' })
  for (const key of ['name', 'plan', 'renewal', 'risk', 'status']) {
    if (req.body[key] !== undefined) item[key] = String(req.body[key]).trim()
  }
  if (req.body.arr !== undefined) item.arr = round(Number(req.body.arr || 0), 2)
  item.updatedAt = new Date().toISOString()
  logAudit(db, 'owner.billing.update', `Owner updated billing account ${item.name}`, req, owner.id)
  await writeDb(db)
  res.status(200).json({ success: true, item })
})

app.post('/api/owner/support', async (req, res) => {
  const db = await readDb()
  const owner = requireOwnerActor(db, req, res)
  if (!owner) return
  const now = new Date().toISOString()
  const id = nextId(db.ownerSupportTickets || [])
  const item = {
    id,
    code: `SUP-${String(1100 + id).padStart(4, '0')}`,
    title: String(req.body.title || '').trim() || 'New support task',
    customer: String(req.body.customer || '').trim() || '未指定客户',
    owner: String(req.body.owner || '').trim() || '运维',
    priority: String(req.body.priority || '').trim() || '中',
    status: String(req.body.status || '').trim() || '待处理',
    createdAt: now,
    updatedAt: now
  }
  db.ownerSupportTickets = [item, ...(db.ownerSupportTickets || [])].slice(0, 500)
  logAudit(db, 'owner.support.create', `Owner created support ticket ${item.code}`, req, owner.id)
  await writeDb(db)
  res.status(201).json({ success: true, item })
})

app.patch('/api/owner/support/:id', async (req, res) => {
  const db = await readDb()
  const owner = requireOwnerActor(db, req, res)
  if (!owner) return
  const item = (db.ownerSupportTickets || []).find((entry) => String(entry.id) === String(req.params.id))
  if (!item) return res.status(404).json({ message: 'Support ticket not found' })
  for (const key of ['title', 'customer', 'owner', 'priority', 'status']) {
    if (req.body[key] !== undefined) item[key] = String(req.body[key]).trim()
  }
  item.updatedAt = new Date().toISOString()
  logAudit(db, 'owner.support.update', `Owner updated support ticket ${item.code}`, req, owner.id)
  await writeDb(db)
  res.status(200).json({ success: true, item })
})

app.patch('/api/owner/status/:id', async (req, res) => {
  const db = await readDb()
  const owner = requireOwnerActor(db, req, res)
  if (!owner) return
  const item = (db.ownerSystemServices || []).find((entry) => String(entry.id) === String(req.params.id))
  if (!item) return res.status(404).json({ message: 'System service not found' })
  for (const key of ['service', 'status', 'uptime', 'latency']) {
    if (req.body[key] !== undefined) item[key] = String(req.body[key]).trim()
  }
  item.lastCheck = new Date().toISOString()
  logAudit(db, 'owner.status.update', `Owner updated service status ${item.service}`, req, owner.id)
  await writeDb(db)
  res.status(200).json({ success: true, item })
})

app.post('/api/owner/users/:id/reset-password', async (req, res) => {
  const db = await readDb()
  const session = validateSession(db, req)
  const owner = session ? (db.users || []).find((item) => String(item.id) === String(session.userId) || item.username === session.username) : null
  if (!session || !owner?.owner) return res.status(403).json({ message: 'Owner access required' })
  const target = (db.users || []).find((item) => String(item.id) === String(req.params.id))
  if (!target) return res.status(404).json({ message: 'User not found' })
  const newPassword = String(req.body.password || '')
  if (newPassword.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' })
  target.password = await bcrypt.hash(newPassword, 10)
  logAudit(db, 'owner.user.reset_password', `Owner reset password for ${target.username}`, req, owner.id)
  await writeDb(db)
  res.status(200).json({ success: true, user: sanitizeUserForOwner(target) })
})

app.post('/api/auth/email-code/request', async (req, res) => {
  const db = await readDb()
  const email = normalizeEmail(req.body.email)
  if (!isValidEmail(email)) return res.status(400).json({ message: 'Valid email is required' })

  const recentRequests = (db.emailVerificationCodes || []).filter((item) => item.email === email && new Date(item.createdAt) > new Date(Date.now() - 60 * 1000))
  if (recentRequests.length >= 2) return res.status(429).json({ message: 'Please wait before requesting another code' })

  const code = createVerificationCode()
  const record = {
    id: nextId(db.emailVerificationCodes || []),
    email,
    codeHash: sha256(`${email}:${code}`),
    purpose: 'signin',
    attempts: 0,
    usedAt: null,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
  }
  db.emailVerificationCodes = [
    record,
    ...(db.emailVerificationCodes || []).filter((item) => new Date(item.expiresAt) > new Date() && !item.usedAt)
  ].slice(0, 200)
  const delivery = await sendEmailVerificationCode(email, code)
  logAudit(db, 'auth.email_code.request', `Email verification requested for ${email} by ${delivery.delivery}`, req)
  await writeDb(db)
  res.status(200).json({
    message: delivery.delivery === 'smtp' ? 'Verification code sent' : 'Demo verification code generated',
    email,
    delivery: delivery.delivery,
    demoCode: delivery.demoCode,
    expiresAt: record.expiresAt
  })
})

app.post('/api/auth/email-code/verify', async (req, res) => {
  const db = await readDb()
  const email = normalizeEmail(req.body.email)
  const code = String(req.body.code || '').trim()
  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) return res.status(400).json({ message: 'Valid email and 6-digit code are required' })

  const record = (db.emailVerificationCodes || [])
    .filter((item) => item.email === email && item.purpose === 'signin' && !item.usedAt)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]
  if (!record || new Date(record.expiresAt) <= new Date()) return res.status(400).json({ message: 'Verification code expired or not found' })
  if (record.attempts >= 5) return res.status(429).json({ message: 'Too many verification attempts' })

  record.attempts += 1
  if (record.codeHash !== sha256(`${email}:${code}`)) {
    logAudit(db, 'auth.email_code.failed', `Invalid email verification code for ${email}`, req)
    await writeDb(db)
    return res.status(400).json({ message: 'Invalid verification code' })
  }

  record.usedAt = new Date().toISOString()
  let user = db.users.find((existingUser) => normalizeEmail(existingUser.email) === email)
  if (!user) {
    const baseUsername = email.split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24) || 'email_user'
    let username = baseUsername
    let suffix = 1
    while (db.users.some((existingUser) => existingUser.username === username)) {
      suffix += 1
      username = `${baseUsername}_${suffix}`
    }
    user = {
      id: nextId(db.users),
      username,
      email,
      role: 'ADMIN',
      password: await bcrypt.hash(createToken(), 10),
      emailVerifiedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    }
    db.users.push(user)
    logAudit(db, 'auth.email_user.created', `Created verified email user ${email}`, req, user.id)
  } else {
    user.emailVerifiedAt = user.emailVerifiedAt || new Date().toISOString()
  }

  const { token, session } = createSession(db, user, req)
  logAudit(db, 'auth.email_code.verified', `Email verification login completed for ${email}`, req, user.id)
  await writeDb(db)
  res.status(200).json({
    message: 'Email verification successful',
    token,
    user: { username: user.username, email: user.email || email, role: user.role || 'ADMIN' },
    expiresAt: session.expiresAt
  })
})

app.get('/api/auth/session', async (req, res) => {
  const db = await readDb()
  const session = validateSession(db, req)
  if (!session) return res.status(401).json({ authenticated: false })
  res.status(200).json({ authenticated: true, user: { username: session.username, role: session.role }, expiresAt: session.expiresAt })
})

app.get('/api/security/roles', async (req, res) => {
  res.status(200).json({
    mode: process.env.ENFORCE_RBAC === 'true' ? 'strict' : 'demo-compatible',
    roles: getRoleMatrix(),
    note: 'Demo-compatible mode keeps local presentation pages working without a token. Set ENFORCE_RBAC=true to enforce sessions.'
  })
})

app.get('/api/security/effective-permissions', async (req, res) => {
  const db = await readDb()
  const actor = resolveRequestActor(db, req, sha256, { strict: process.env.ENFORCE_RBAC === 'true' })
  if (!actor) return res.status(401).json({ authenticated: false, permissions: [] })
  const matrix = getRoleMatrix().find((item) => item.role === actor.role)
  res.status(200).json({
    authenticated: actor.source === 'session',
    actor,
    permissions: matrix?.permissions || []
  })
})

app.get('/api/energy-data', async (req, res) => {
  const db = await readDb()
  res.status(200).json(filterRecords(db.energyData, req.query))
})

app.post('/api/energy-data', async (req, res) => {
  const auth = await authorize(req, res, 'energy:write')
  if (!auth) return
  const result = await addRecord({ ...req.body, source: req.body.source || 'manual' })
  if (result.error) return res.status(result.status).json({ message: result.error })
  res.status(201).json(result.record)
})

app.delete('/api/energy-data', async (req, res) => {
  const auth = await authorize(req, res, 'energy:delete')
  if (!auth) return
  const { db } = auth
  const deletedRecords = db.energyData.length
  db.energyData = []
  db.alerts = []
  db.devices = []
  db.apiSync = {
    ...db.apiSync,
    accepted_records: 0,
    rejected_records: 0,
    last_sync_at: null,
    quality_score: 0,
    last_quality_report: null,
    connected_sources: []
  }
  logAudit(db, 'energy.clear', `Deleted ${deletedRecords} energy records`, req)
  await writeDb(db)
  res.status(200).json({ success: true, message: 'All energy data cleared', deletedRecords })
})

app.delete('/api/energy-data/:id', async (req, res) => {
  const auth = await authorize(req, res, 'energy:delete')
  if (!auth) return
  const { db } = auth
  const id = Number.parseInt(req.params.id, 10)
  const initialLength = db.energyData.length
  db.energyData = db.energyData.filter((item) => item.id !== id)
  db.alerts = db.alerts.filter((alert) => alert.record_id !== id)
  if (db.energyData.length === initialLength) return res.status(404).json({ message: 'Data not found' })
  logAudit(db, 'energy.delete', `Deleted energy record ${id}`, req)
  await writeDb(db)
  res.status(200).json({ message: 'Data deleted successfully' })
})

app.post('/api/energy-data/import', async (req, res) => {
  const auth = await authorize(req, res, 'energy:write')
  if (!auth) return
  const { db } = auth
  const records = Array.isArray(req.body.data) ? req.body.data : []
  const mode = req.body.mode === 'replace' ? 'replace' : 'append'
  const queueJob = enqueueIngestionJob(db, {
    type: 'file-import',
    source: req.body.source || 'csv-import',
    recordCount: records.length,
    payloadPreview: records.slice(0, 3),
    message: `Queued ${records.length} imported rows for validation.`
  })
  markJobRunning(queueJob)
  const existingKeys = new Set(db.energyData.map((item) => `${new Date(item.timestamp).toISOString()}|${item.area}|${item.device_name}`))
  const errors = []
  const accepted = []

  records.forEach((record, index) => {
    const candidate = { ...record, source: record.source || 'csv' }
    const reasons = validateEnergyRecordDetailed(candidate, existingKeys)
    if (reasons.length > 0) {
      errors.push({ line: index + 1, reasons, record })
      return
    }
    const key = `${new Date(candidate.timestamp).toISOString()}|${candidate.area}|${candidate.device_name}`
    existingKeys.add(key)
    accepted.push(candidate)
  })

  if (mode === 'replace' && accepted.length > 0) {
    db.energyData = []
    db.alerts = []
    db.devices = []
  }

  const importedRecords = []
  accepted.forEach((record) => {
    const result = addRecordToDb(db, record)
    if (result.record) importedRecords.push(result.record)
    else errors.push({ line: null, reasons: [result.error], record })
  })

  const batch = {
    id: nextId(db.importBatches || []),
    source: req.body.source || 'csv-import',
    mode,
    importedRows: importedRecords.length,
    rejectedRows: errors.length,
    errors: errors.slice(0, 50),
    createdAt: new Date().toISOString()
  }
  db.importBatches = [batch, ...(db.importBatches || [])].slice(0, 100)
  markJobCompleted(db, queueJob, {
    acceptedCount: importedRecords.length,
    rejectedCount: errors.length,
    qualityScore: errors.length > 0 ? round((importedRecords.length / Math.max(1, records.length)) * 100, 1) : 100,
    message: `File import processed: ${importedRecords.length} accepted, ${errors.length} rejected.`
  })
  logAudit(db, 'energy.import', `Imported ${batch.importedRows} rows, rejected ${batch.rejectedRows}`, req)
  await writeDb(db)
  res.status(errors.length > 0 ? 207 : 200).json({
    success: importedRecords.length > 0,
    message: 'Data import completed',
    count: importedRecords.length,
    successCount: importedRecords.length,
    errorCount: errors.length,
    skipped: errors.length,
    batch,
    queueJob,
    errors
  })
})

app.post('/api/meter-readings', async (req, res) => {
  const db = await readDb()
  ensureDeviceIntegrationState(db)
  ensureQueueState(db)
  const apiAuth = validateApiKey(db, req)
  if (!apiAuth.valid) {
    logAudit(db, 'api.rejected', apiAuth.reason, req)
    await writeDb(db)
    return res.status(401).json({ message: 'Invalid or missing API key', reason: apiAuth.reason })
  }
  const readings = Array.isArray(req.body.readings) ? req.body.readings : [req.body]
  const queueJob = enqueueIngestionJob(db, {
    type: 'realtime-meter-readings',
    source: req.body.source || 'api',
    recordCount: readings.length,
    payloadPreview: readings.slice(0, 3),
    message: `Queued ${readings.length} realtime readings from ${req.body.source || 'api'}.`
  })
  markJobRunning(queueJob)
  const accepted = []
  const rejected = []
  const connectorStats = new Map()
  for (const [index, reading] of readings.entries()) {
    const connector = findConnectorForReading(db.deviceConnectors, reading)
    const quality = normalizeRealtimeReading(reading, {
      settings: db.settings,
      existingRecords: db.energyData,
      source: req.body.source || reading.source || connector?.protocol || 'api',
      connector,
      calibration: getConnectorCalibration(connector)
    })
    const connectorKey = connector?.id || 'unmatched'
    connectorStats.set(connectorKey, connectorStats.get(connectorKey) || { connector, accepted: 0, rejected: 0, quality: [] })
    if (!quality.ok) {
      rejected.push({ index, reading, reason: quality.errors.join('; '), quality_flags: quality.qualityFlags })
      connectorStats.get(connectorKey).rejected += 1
      continue
    }
    const result = addRecordToDb(db, quality.normalized)
    if (result.record) {
      accepted.push({ record: result.record, quality_flags: quality.qualityFlags, quality_score: quality.qualityScore })
      connectorStats.get(connectorKey).accepted += 1
      connectorStats.get(connectorKey).quality.push(quality.qualityScore)
    } else {
      rejected.push({ index, reading, reason: result.error })
      connectorStats.get(connectorKey).rejected += 1
    }
  }
  const qualityReport = buildRealtimeQualityReport(accepted, rejected)
  for (const stats of connectorStats.values()) {
    const averageScore = stats.quality.length > 0
      ? stats.quality.reduce((sum, value) => sum + value, 0) / stats.quality.length
      : 0
    updateConnectorStats(stats.connector, stats.accepted, stats.rejected, averageScore)
  }
  db.apiSync.status = rejected.length > 0 ? 'partial' : 'healthy'
  db.apiSync.accepted_records += accepted.length
  db.apiSync.rejected_records += rejected.length
  db.apiSync.last_sync_at = new Date().toISOString()
  db.apiSync.quality_score = qualityReport.average_quality_score
  db.apiSync.last_quality_report = qualityReport
  db.apiSync.connected_sources = Array.from(new Set([
    ...(db.apiSync.connected_sources || []),
    ...accepted.map((item) => item.record.source).filter(Boolean)
  ])).slice(0, 20)
  db.integrationDiagnostics = buildIntegrationDiagnostics(db)
  markJobCompleted(db, queueJob, {
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    qualityScore: qualityReport.average_quality_score,
    message: `Realtime ingestion processed: ${accepted.length} accepted, ${rejected.length} rejected.`
  })
  logAudit(db, 'api.meter_readings.v3', `Accepted ${accepted.length}, rejected ${rejected.length}, quality ${qualityReport.average_quality_score}`, req)
  await writeDb(db)
  res.status(rejected.length > 0 ? 207 : 201).json({
    accepted: accepted.map((item) => item.record),
    rejected,
    quality: qualityReport,
    queueJob,
    sync: db.apiSync
  })
})

app.get('/api/sync-status', async (req, res) => {
  const db = await readDb()
  ensureQueueState(db)
  res.status(200).json({
    ...db.apiSync,
    devices: db.devices.length,
    open_alerts: db.alerts.filter((alert) => alert.status === 'open').length,
    queue: buildQueueSummary(db)
  })
})

app.get('/api/ingestion-queue', async (req, res) => {
  const auth = await authorize(req, res, 'queue:read')
  if (!auth) return
  const { db } = auth
  ensureQueueState(db)
  res.status(200).json(buildQueueSummary(db))
})

app.post('/api/ingestion-queue/process', async (req, res) => {
  const auth = await authorize(req, res, 'queue:write')
  if (!auth) return
  const { db } = auth
  ensureQueueState(db)
  const pendingJobs = db.ingestionQueue.filter((job) => job.status === 'queued')
  if (pendingJobs.length === 0) {
    const emptyJob = enqueueIngestionJob(db, {
      type: 'queue-health-check',
      source: 'system',
      recordCount: 0,
      message: 'Queue processor checked: no pending ingestion jobs.'
    })
    markJobFailed(db, emptyJob, 'No pending jobs were waiting for processing.')
    await writeDb(db)
    return res.status(200).json({ processed: 0, queue: buildQueueSummary(db) })
  }
  for (const job of pendingJobs.slice(0, 10)) {
    markJobRunning(job)
    markJobCompleted(db, job, {
      acceptedCount: 0,
      rejectedCount: 0,
      qualityScore: 100,
      message: 'Queued job acknowledged. Data was already processed synchronously by the current demo runtime.'
    })
  }
  logAudit(db, 'queue.process', `Processed ${Math.min(pendingJobs.length, 10)} queued jobs`, req, auth.actor.id)
  await writeDb(db)
  res.status(200).json({ processed: Math.min(pendingJobs.length, 10), queue: buildQueueSummary(db) })
})

app.get('/api/sync-logs', async (req, res) => {
  const auth = await authorize(req, res, 'queue:read')
  if (!auth) return
  const { db } = auth
  ensureQueueState(db)
  res.status(200).json((db.syncLogs || []).slice(0, 100))
})

app.get('/api/realtime/quality', async (req, res) => {
  const db = await readDb()
  ensureDeviceIntegrationState(db)
  const realtimeRecords = db.energyData.filter((record) => ['api', 'smart_meter', 'usb_serial', 'usb_serial_simulator', 'realtime_api'].includes(record.source))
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
  res.status(200).json({
    version: '3.0',
    realtime_records: realtimeRecords.length,
    average_quality_score: averageQuality,
    last_sync_at: db.apiSync.last_sync_at,
    last_quality_report: db.apiSync.last_quality_report,
    bySource
  })
})

app.get('/api/device-connectors', async (req, res) => {
  const db = await readDb()
  ensureDeviceIntegrationState(db)
  res.status(200).json(db.deviceConnectors)
})

app.post('/api/device-connectors/register', async (req, res) => {
  const auth = await authorize(req, res, 'devices:write')
  if (!auth) return
  const { db } = auth
  ensureDeviceIntegrationState(db)
  const connector = {
    id: nextId(db.deviceConnectors),
    name: req.body.name || `Device Connector ${db.deviceConnectors.length + 1}`,
    protocol: req.body.protocol || 'HTTP API',
    site_id: req.body.site_id || '',
    area: req.body.area || req.body.site_id || 'New Site',
    device_name: req.body.device_name || req.body.meter_id || 'New Meter',
    device_id: req.body.device_id || req.body.meter_id || `device-${Date.now()}`,
    status: 'ready',
    calibration_multiplier: Number(req.body.calibration_multiplier) > 0 ? Number(req.body.calibration_multiplier) : 1,
    calibration_offset_kwh: Number.isFinite(Number(req.body.calibration_offset_kwh)) ? Number(req.body.calibration_offset_kwh) : 0,
    expected_interval_minutes: Number(req.body.expected_interval_minutes) > 0 ? Number(req.body.expected_interval_minutes) : 15,
    last_seen_at: null,
    total_accepted: 0,
    total_rejected: 0,
    average_quality_score: 0,
    notes: req.body.notes || 'Registered from backend device connector API.'
  }
  db.deviceConnectors.push(connector)
  db.integrationDiagnostics = buildIntegrationDiagnostics(db)
  logAudit(db, 'device_connector.register', `Registered connector ${connector.name}`, req)
  await writeDb(db)
  res.status(201).json(connector)
})

app.post('/api/device-connectors/:id/heartbeat', async (req, res) => {
  const db = await readDb()
  ensureDeviceIntegrationState(db)
  const connector = db.deviceConnectors.find((item) => item.id === Number.parseInt(req.params.id, 10))
  if (!connector) return res.status(404).json({ message: 'Device connector not found' })
  connector.status = req.body.status || 'online'
  connector.last_seen_at = new Date().toISOString()
  connector.firmware = req.body.firmware || connector.firmware || ''
  connector.ip = req.body.ip || req.ip || connector.ip || ''
  db.integrationDiagnostics = buildIntegrationDiagnostics(db)
  logAudit(db, 'device_connector.heartbeat', `${connector.name} heartbeat ${connector.status}`, req)
  await writeDb(db)
  res.status(200).json({ success: true, connector })
})

app.patch('/api/device-connectors/:id/calibration', async (req, res) => {
  const auth = await authorize(req, res, 'devices:write')
  if (!auth) return
  const { db } = auth
  ensureDeviceIntegrationState(db)
  const connector = db.deviceConnectors.find((item) => item.id === Number.parseInt(req.params.id, 10))
  if (!connector) return res.status(404).json({ message: 'Device connector not found' })
  if (Number(req.body.calibration_multiplier) > 0) connector.calibration_multiplier = Number(req.body.calibration_multiplier)
  if (Number.isFinite(Number(req.body.calibration_offset_kwh))) connector.calibration_offset_kwh = Number(req.body.calibration_offset_kwh)
  if (Number(req.body.expected_interval_minutes) > 0) connector.expected_interval_minutes = Number(req.body.expected_interval_minutes)
  connector.calibrated_at = new Date().toISOString()
  db.integrationDiagnostics = buildIntegrationDiagnostics(db)
  logAudit(db, 'device_connector.calibration', `${connector.name} calibration updated`, req)
  await writeDb(db)
  res.status(200).json(connector)
})

app.get('/api/integration/diagnostics', async (req, res) => {
  const db = await readDb()
  ensureDeviceIntegrationState(db)
  const forecast = buildEnergyForecast(db.energyData, db.settings, { horizon: 14 })
  db.latestForecast = {
    generated_at: forecast.generated_at,
    accuracy_score: forecast.accuracy_score,
    confidence: forecast.confidence,
    method: forecast.method
  }
  db.integrationDiagnostics = buildIntegrationDiagnostics(db)
  await writeDb(db)
  res.status(200).json({
    ...db.integrationDiagnostics,
    forecast: db.latestForecast,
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
})

app.get('/api/import-batches', async (req, res) => {
  const db = await readDb()
  res.status(200).json(db.importBatches || [])
})

app.get('/api/audit-logs', async (req, res) => {
  const db = await readDb()
  res.status(200).json((db.auditLogs || []).slice(0, 100))
})

app.get('/api/api-keys', async (req, res) => {
  const auth = await authorize(req, res, 'apiKeys:read')
  if (!auth) return
  const { db } = auth
  res.status(200).json((db.apiKeys || []).map((item) => ({
    id: item.id,
    name: item.name,
    prefix: item.prefix,
    status: item.status,
    lastUsedAt: item.lastUsedAt,
    createdAt: item.createdAt
  })))
})

app.post('/api/api-keys', async (req, res) => {
  const auth = await authorize(req, res, 'apiKeys:write')
  if (!auth) return
  const { db } = auth
  const rawKey = `eo_live_${crypto.randomBytes(24).toString('hex')}`
  const apiKey = {
    id: nextId(db.apiKeys || []),
    name: req.body.name || `API Key ${(db.apiKeys || []).length + 1}`,
    keyHash: sha256(rawKey),
    prefix: `${rawKey.slice(0, 14)}...`,
    status: 'active',
    lastUsedAt: null,
    createdAt: new Date().toISOString()
  }
  db.apiKeys = [apiKey, ...(db.apiKeys || [])].slice(0, 50)
  logAudit(db, 'api_key.create', `Created API key ${apiKey.name}`, req)
  await writeDb(db)
  res.status(201).json({
    id: apiKey.id,
    name: apiKey.name,
    key: rawKey,
    prefix: apiKey.prefix,
    status: apiKey.status,
    createdAt: apiKey.createdAt,
    warning: 'Store this key now. The raw value is only returned once.'
  })
})

app.patch('/api/api-keys/:id', async (req, res) => {
  const auth = await authorize(req, res, 'apiKeys:write')
  if (!auth) return
  const { db } = auth
  const key = (db.apiKeys || []).find((item) => item.id === Number.parseInt(req.params.id, 10))
  if (!key) return res.status(404).json({ message: 'API key not found' })
  key.status = req.body.status || key.status
  logAudit(db, 'api_key.update', `Updated API key ${key.name} to ${key.status}`, req)
  await writeDb(db)
  res.status(200).json({ id: key.id, name: key.name, prefix: key.prefix, status: key.status, lastUsedAt: key.lastUsedAt, createdAt: key.createdAt })
})

app.get('/api/devices', async (req, res) => {
  const db = await readDb()
  res.status(200).json(db.devices)
})

app.get('/api/alerts', async (req, res) => {
  const db = await readDb()
  res.status(200).json(db.alerts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)))
})

app.patch('/api/alerts/:id', async (req, res) => {
  const auth = await authorize(req, res, 'alerts:write')
  if (!auth) return
  const { db } = auth
  const alert = db.alerts.find((item) => item.id === Number.parseInt(req.params.id, 10))
  if (!alert) return res.status(404).json({ message: 'Alert not found' })
  alert.status = req.body.status || alert.status
  alert.assignee = req.body.assignee || alert.assignee
  alert.updated_at = new Date().toISOString()
  logAudit(db, 'alert.update', `Alert ${alert.id} updated to ${alert.status}`, req)
  await writeDb(db)
  res.status(200).json(alert)
})

app.get('/api/analytics/summary', async (req, res) => {
  const db = await readDb()
  res.status(200).json(summarize(filterRecords(db.energyData, req.query), db))
})

app.get('/api/analytics/savings', async (req, res) => {
  const db = await readDb()
  const records = filterRecords(db.energyData, req.query)
  const summary = summarize(records, db)
  const estimatedSaving = summary.totals.cost * db.settings.targetSavingRate
  res.status(200).json({
    baseline_cost: summary.totals.cost,
    target_saving_rate: db.settings.targetSavingRate,
    estimated_saving: round(estimatedSaving),
    payback_days_sample: estimatedSaving > 0 ? Math.max(1, Math.round(1200 / estimatedSaving * 30)) : null,
    recommended_actions: [
      'Review high-load devices during off-hours.',
      'Close recurring alerts before changing thresholds.',
      'Connect smart meters or BMS through /api/meter-readings for automated sync.'
    ]
  })
})

app.get('/api/analytics/forecast', async (req, res) => {
  const db = await readDb()
  const records = filterRecords(db.energyData, req.query)
  const horizon = req.query.horizon
  const model = req.query.model || req.query.model_mode || 'auto'
  const modelMode = req.query.model_mode || model
  if (modelMode !== 'statistical' && model !== 'statistical') {
    const mlForecast = await runMlForecast(records, db.settings, { horizon, modelMode, model })
    if (mlForecast.ok) {
      db.latestForecast = {
        generated_at: mlForecast.generated_at,
        accuracy_score: mlForecast.accuracy_score,
        confidence: mlForecast.confidence,
        method: mlForecast.method,
        model: mlForecast.model || 'ensemble_v2',
        bestModel: mlForecast.bestModel || mlForecast.best_model
      }
      await writeDb(db)
      return res.status(200).json({
        ...mlForecast,
        model: mlForecast.model || 'ensemble_v2',
        fallback_used: false
      })
    }
    if (model === 'ml' || modelMode === 'advanced' || modelMode === 'basic') {
      return res.status(422).json({
        ...mlForecast,
        model: 'ml',
        fallback_used: false
      })
    }
    const statistical = buildEnergyForecast(records, db.settings, { horizon })
    return res.status(200).json({
      ...statistical,
      model: 'statistical',
      fallback_used: true,
      ml_error: mlForecast
    })
  }
  const forecast = buildEnergyForecast(records, db.settings, { horizon })
  res.status(200).json({ ...forecast, model: forecast.model || 'statistical_fallback_v3', fallback_used: false })
})

app.post('/api/analytics/ml-train', async (req, res) => {
  const auth = await authorize(req, res, 'reports:read')
  if (!auth) return
  const { db } = auth
  const records = Array.isArray(req.body.records) && req.body.records.length > 0
    ? req.body.records
    : filterRecords(db.energyData, req.query)
  const horizon = req.body.horizon || req.query.horizon || 14
  const mlForecast = await runMlForecast(records, db.settings, { horizon, modelMode: req.body.model_mode || req.query.model_mode || 'auto' })
  if (!mlForecast.ok) return res.status(422).json(mlForecast)
  db.latestForecast = {
    generated_at: mlForecast.generated_at,
    accuracy_score: mlForecast.accuracy_score,
    confidence: mlForecast.confidence,
    method: mlForecast.method,
    model: mlForecast.model || 'ensemble_v2',
    bestModel: mlForecast.bestModel || mlForecast.best_model
  }
  logAudit(db, 'ml.train', `ML forecast trained with ${records.length} records`, req, auth.actor?.id)
  await writeDb(db)
  res.status(200).json({ ...mlForecast, model: mlForecast.model || 'ensemble_v2' })
})

app.get('/api/market-indices', async (req, res) => {
  res.status(200).json({
    indices: [
      { symbol: 'ENERGY', label: 'Energy Cost Index', value: 128.6, change: 1.4, changePercent: 1.1, source: 'Demo' },
      { symbol: 'CARBON', label: 'Carbon Price Index', value: 84.2, change: -0.8, changePercent: -0.94, source: 'Demo' }
    ],
    refreshedAt: new Date().toISOString(),
    note: 'Demo market data for product presentation.'
  })
})

app.get('/api/backend-info', async (req, res) => {
  const db = await readDb()
  const schemaSummary = getProductionSchemaSummary()
  res.status(200).json({
    name: 'Energy Orbit Backend',
    version: '3.0',
    database_mode: await getDatabaseMode(),
    production_schema: 'prisma/schema.prisma',
    production_schema_version: productionSchemaVersion,
    inspired_by: ['OpenEMS architecture', 'HEMS integration patterns', 'OpenDSM savings analytics'],
    capabilities: ['energy records', 'smart meter readings', 'device connector registry', 'device heartbeat', 'connector calibration', 'integration diagnostics', 'realtime quality control', 'duplicate protection', 'unit normalization', 'devices', 'alerts', 'sync status', 'summary analytics', 'savings model', 'ensemble forecast', 'forecast backtesting', 'session tokens', 'role permissions', 'api keys', 'audit logs', 'import batches', 'ingestion queue', 'sync logs'],
    production_database: {
      database: schemaSummary.database,
      tables: schemaSummary.tableCount,
      indexes: schemaSummary.indexCount,
      views: schemaSummary.viewCount,
      rollout: schemaSummary.rollout
    },
    counts: {
      users: db.users.length,
      sessions: (db.sessions || []).length,
      apiKeys: (db.apiKeys || []).length,
      deviceConnectors: (db.deviceConnectors || []).length,
      importBatches: (db.importBatches || []).length,
      auditLogs: (db.auditLogs || []).length,
      ingestionQueue: (db.ingestionQueue || []).length,
      syncLogs: (db.syncLogs || []).length
    }
  })
})

app.get('/api/database/schema', async (req, res) => {
  res.status(200).json(getProductionSchemaSummary())
})

app.get('/api/database/schema.sql', async (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.status(200).send(buildProductionSql())
})

app.get('/api/database/readiness', async (req, res) => {
  const db = await readDb()
  const schemaSummary = getProductionSchemaSummary()
  res.status(200).json({
    status: process.env.DATABASE_URL ? 'database-url-configured' : 'json-fallback-ready',
    currentMode: await getDatabaseMode(),
    schemaVersion: productionSchemaVersion,
    productionReadyItems: [
      'Tenant tables for organizations, users, projects, sites, and devices.',
      'Time-series table for normalized energy readings with unique duplicate protection.',
      'Import batch, audit log, API key, connector, alert, work order, and forecast tables.',
      'Daily energy and device health views prepared for reporting.',
      'SQL export script available through npm run db:snapshot.'
    ],
    currentDataCounts: {
      energyReadings: (db.energyData || []).length,
      devices: (db.devices || []).length,
      alerts: (db.alerts || []).length,
      importBatches: (db.importBatches || []).length,
      auditLogs: (db.auditLogs || []).length
    },
    nextActions: schemaSummary.rollout
  })
})

app.get('/api/system/health', async (req, res) => {
  const db = await readDb()
  ensureQueueState(db)
  const fileStatus = await getDataFileStatus()
  const checklist = buildOperationalChecklist(db)
  const readyCount = checklist.filter((item) => item.status === 'ready').length
  const healthScore = round((readyCount / checklist.length) * 100, 1)
  const queueSummary = buildQueueSummary(db)
  res.status(200).json({
    status: healthScore >= 80 ? 'healthy' : healthScore >= 60 ? 'warning' : 'needs-attention',
    version: '3.0',
    generatedAt: new Date().toISOString(),
    healthScore,
    databaseMode: await getDatabaseMode(),
    dataFile: fileStatus,
    counts: {
      energyReadings: (db.energyData || []).length,
      devices: (db.devices || []).length,
      alerts: (db.alerts || []).length,
      openAlerts: (db.alerts || []).filter((alert) => alert.status === 'open').length,
      apiKeys: (db.apiKeys || []).length,
      importBatches: (db.importBatches || []).length,
      auditLogs: (db.auditLogs || []).length,
      queueJobs: queueSummary.total,
      syncLogs: (db.syncLogs || []).length
    },
    checklist,
    queue: queueSummary
  })
})

app.get('/api/system/operations', async (req, res) => {
  const db = await readDb()
  const schemaSummary = getProductionSchemaSummary()
  res.status(200).json({
    title: 'Energy Orbit operations runbook',
    version: '3.0',
    generatedAt: new Date().toISOString(),
    deploymentModes: [
      'Local demo with JSON fallback',
      'Cloud deployment with PostgreSQL and Prisma',
      'Private enterprise network deployment',
      'Device gateway deployment for offline sites'
    ],
    monitoring: [
      'Check /api/system/health before customer demos or production handoff.',
      'Check /api/ingestion-queue and /api/sync-logs when device uploads look delayed.',
      'Check /api/realtime/quality after connecting meters or BMS gateways.',
      'Check /api/analytics/forecast after importing a new data batch.'
    ],
    backupPolicy: [
      'Run /api/system/backup or npm run db:snapshot before major imports.',
      'Keep production-schema.sql and production-seed.sql with each release package.',
      'For PostgreSQL production, schedule daily database dumps and retain at least 30 days.',
      'For private deployments, store backups outside the application server.'
    ],
    securityPolicy: [
      'Use API keys for device or gateway writes.',
      'Set ENFORCE_RBAC=true when moving from demo mode to a controlled pilot.',
      'Rotate API keys before customer handoff.',
      'Review audit logs for imports, deletes, key creation, and alert handling.'
    ],
    productionSchema: {
      version: schemaSummary.version,
      tables: schemaSummary.tableCount,
      indexes: schemaSummary.indexCount,
      views: schemaSummary.viewCount
    },
    currentCounts: {
      readings: (db.energyData || []).length,
      connectors: (db.deviceConnectors || []).length,
      batches: (db.importBatches || []).length,
      auditLogs: (db.auditLogs || []).length,
      queueJobs: (db.ingestionQueue || []).length
    }
  })
})

app.get('/api/system/backup', async (req, res) => {
  const db = await readDb()
  ensureQueueState(db)
  const backup = {
    name: 'energy-orbit-json-fallback-backup',
    version: '3.0',
    generatedAt: new Date().toISOString(),
    schemaVersion: productionSchemaVersion,
    databaseMode: await getDatabaseMode(),
    counts: {
      energyReadings: (db.energyData || []).length,
      devices: (db.devices || []).length,
      alerts: (db.alerts || []).length,
      importBatches: (db.importBatches || []).length,
      auditLogs: (db.auditLogs || []).length,
      apiKeys: (db.apiKeys || []).length,
      queueJobs: (db.ingestionQueue || []).length,
      syncLogs: (db.syncLogs || []).length
    },
    data: {
      users: db.users || [],
      energyData: db.energyData || [],
      devices: db.devices || [],
      alerts: db.alerts || [],
      importBatches: db.importBatches || [],
      auditLogs: db.auditLogs || [],
      deviceConnectors: db.deviceConnectors || [],
      ingestionQueue: db.ingestionQueue || [],
      syncLogs: db.syncLogs || [],
      apiSync: db.apiSync || {},
      settings: db.settings || {}
    }
  }
  res.setHeader('Content-Disposition', `attachment; filename="energy-orbit-backup-${new Date().toISOString().slice(0, 10)}.json"`)
  res.status(200).json(backup)
})

app.listen(PORT, () => {
  console.log(`Energy Orbit API server running at http://localhost:${PORT}`)
})
