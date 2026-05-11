import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildProductionSql, getProductionSchemaSummary } from '../server/db/production-schema.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const dataDir = path.join(rootDir, 'server', 'data')
const jsonDbPath = path.join(dataDir, 'energy-backend.json')
const schemaSqlPath = path.join(dataDir, 'production-schema.sql')
const seedSqlPath = path.join(dataDir, 'production-seed.sql')
const snapshotPath = path.join(dataDir, 'production-snapshot.json')

const readJsonDb = async () => {
  const raw = await fs.readFile(jsonDbPath, 'utf8')
  return JSON.parse(raw)
}

const sqlString = (value) => {
  if (value === null || value === undefined) return 'null'
  return `'${String(value).replace(/'/g, "''")}'`
}

const sqlNumber = (value) => Number.isFinite(Number(value)) ? String(Number(value)) : '0'

const toIso = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString()
}

const stableUuid = (name) => `uuid_generate_v5(uuid_ns_url(), ${sqlString(`energy-orbit:${name}`)})`

const uniqueBy = (items, keyFn) => {
  const map = new Map()
  for (const item of items) {
    const key = keyFn(item)
    if (!map.has(key)) map.set(key, item)
  }
  return [...map.values()]
}

const buildSeedSql = (db) => {
  const organizationId = stableUuid('organization:demo')
  const projectId = stableUuid('project:default')
  const sites = uniqueBy(db.energyData || [], (item) => item.area || 'Default Site')
  const devices = uniqueBy(db.energyData || [], (item) => `${item.area || 'Default Site'}|${item.device_name || 'Unknown Device'}`)
  const lines = [
    '-- Energy Orbit seed data generated from current JSON fallback database',
    '-- Review before running in production.',
    'begin;',
    `insert into organizations (id, name, plan) values (${organizationId}, 'Energy Orbit Demo Organization', 'mvp') on conflict (id) do nothing;`,
    `insert into projects (id, organization_id, name, type) values (${projectId}, ${organizationId}, 'Default Energy Portfolio', 'demo') on conflict (id) do nothing;`
  ]

  for (const site of sites) {
    const siteName = site.area || 'Default Site'
    lines.push(`insert into sites (id, project_id, name, location) values (${stableUuid(`site:${siteName}`)}, ${projectId}, ${sqlString(siteName)}, ${sqlString(site.site_id || '')}) on conflict (id) do nothing;`)
  }

  for (const device of devices) {
    const siteName = device.area || 'Default Site'
    const deviceName = device.device_name || 'Unknown Device'
    const status = (db.alerts || []).some((alert) => alert.device_name === deviceName && alert.area === siteName) ? 'watch' : 'online'
    lines.push(`insert into devices (id, site_id, external_id, name, type, status, last_seen_at) values (${stableUuid(`device:${siteName}:${deviceName}`)}, ${stableUuid(`site:${siteName}`)}, ${sqlString(device.connector_id || device.ingestion_key || '')}, ${sqlString(deviceName)}, ${sqlString(device.source || 'meter')}, ${sqlString(status)}, ${sqlString(toIso(device.timestamp))}) on conflict (id) do update set last_seen_at = excluded.last_seen_at, status = excluded.status;`)
  }

  for (const record of db.energyData || []) {
    const siteName = record.area || 'Default Site'
    const deviceName = record.device_name || 'Unknown Device'
    const readingKey = `reading:${siteName}:${deviceName}:${toIso(record.timestamp)}:${record.source || 'manual'}`
    const flags = JSON.stringify(record.quality_flags || [])
    const rawPayload = JSON.stringify({
      legacy_id: record.id,
      site_id: record.site_id || '',
      connector_id: record.connector_id || '',
      raw_energy_kwh: record.raw_energy_kwh ?? null
    })
    lines.push(`insert into energy_readings (id, device_id, timestamp, energy_kwh, cost, source, ingestion_key, quality_score, quality_flags, raw_payload, remark) values (${stableUuid(readingKey)}, ${stableUuid(`device:${siteName}:${deviceName}`)}, ${sqlString(toIso(record.timestamp))}, ${sqlNumber(record.energy_kwh)}, ${sqlNumber(record.cost)}, ${sqlString(record.source || 'manual')}, ${sqlString(record.ingestion_key || '')}, ${record.quality_score === null || record.quality_score === undefined ? 'null' : sqlNumber(record.quality_score)}, ${sqlString(flags)}::jsonb, ${sqlString(rawPayload)}::jsonb, ${sqlString(record.remark || '')}) on conflict (device_id, timestamp, source) do update set energy_kwh = excluded.energy_kwh, cost = excluded.cost, quality_score = excluded.quality_score, quality_flags = excluded.quality_flags;`)
  }

  for (const batch of db.importBatches || []) {
    lines.push(`insert into import_batches (id, source, mode, imported_rows, rejected_rows, error_snapshot, created_at) values (${stableUuid(`batch:${batch.id}`)}, ${sqlString(batch.source || 'import')}, ${sqlString(batch.mode || 'append')}, ${sqlNumber(batch.importedRows)}, ${sqlNumber(batch.rejectedRows)}, ${sqlString(JSON.stringify(batch.errors || []))}::jsonb, ${sqlString(toIso(batch.createdAt))}) on conflict (id) do nothing;`)
  }

  for (const log of db.auditLogs || []) {
    lines.push(`insert into audit_logs (id, action, detail, ip, created_at) values (${stableUuid(`audit:${log.id}:${log.createdAt}`)}, ${sqlString(log.action || 'unknown')}, ${sqlString(log.detail || '')}, ${sqlString(log.ip || '')}, ${sqlString(toIso(log.createdAt))}) on conflict (id) do nothing;`)
  }

  for (const job of db.ingestionQueue || []) {
    lines.push(`insert into ingestion_jobs (id, type, source, status, priority, record_count, accepted_count, rejected_count, quality_score, message, payload_preview, created_at, started_at, completed_at) values (${stableUuid(`ingestion-job:${job.id}:${job.createdAt}`)}, ${sqlString(job.type || 'unknown')}, ${sqlString(job.source || 'unknown')}, ${sqlString(job.status || 'queued')}, ${sqlString(job.priority || 'normal')}, ${sqlNumber(job.recordCount)}, ${sqlNumber(job.acceptedCount)}, ${sqlNumber(job.rejectedCount)}, ${job.qualityScore === null || job.qualityScore === undefined ? 'null' : sqlNumber(job.qualityScore)}, ${sqlString(job.message || '')}, ${sqlString(JSON.stringify(job.payloadPreview || null))}::jsonb, ${sqlString(toIso(job.createdAt))}, ${job.startedAt ? sqlString(toIso(job.startedAt)) : 'null'}, ${job.completedAt ? sqlString(toIso(job.completedAt)) : 'null'}) on conflict (id) do nothing;`)
  }

  for (const log of db.syncLogs || []) {
    lines.push(`insert into sync_logs (id, source, status, message, payload, created_at) values (${stableUuid(`sync-log:${log.id}:${log.createdAt}`)}, ${sqlString(log.source || 'unknown')}, ${sqlString(log.status || 'unknown')}, ${sqlString(log.message || '')}, ${sqlString(JSON.stringify(log))}::jsonb, ${sqlString(toIso(log.createdAt))}) on conflict (id) do nothing;`)
  }

  lines.push('commit;')
  return lines.join('\n')
}

await fs.mkdir(dataDir, { recursive: true })
const db = await readJsonDb()
const schemaSql = buildProductionSql()
const seedSql = buildSeedSql(db)
const snapshot = {
  generatedAt: new Date().toISOString(),
  schema: getProductionSchemaSummary(),
  counts: {
    users: (db.users || []).length,
    energyData: (db.energyData || []).length,
    devices: (db.devices || []).length,
    alerts: (db.alerts || []).length,
    importBatches: (db.importBatches || []).length,
    auditLogs: (db.auditLogs || []).length,
    apiKeys: (db.apiKeys || []).length,
    deviceConnectors: (db.deviceConnectors || []).length,
    ingestionQueue: (db.ingestionQueue || []).length,
    syncLogs: (db.syncLogs || []).length
  },
  source: 'server/data/energy-backend.json',
  outputs: {
    schemaSql: path.relative(rootDir, schemaSqlPath),
    seedSql: path.relative(rootDir, seedSqlPath)
  }
}

await fs.writeFile(schemaSqlPath, `${schemaSql}\n`, 'utf8')
await fs.writeFile(seedSqlPath, `${schemaSql}\n\n${seedSql}\n`, 'utf8')
await fs.writeFile(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8')

console.log(JSON.stringify(snapshot, null, 2))
