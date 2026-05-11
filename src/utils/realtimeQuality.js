const round = (value, digits = 2) => Number.parseFloat(Number(value || 0).toFixed(digits))

const toNumber = (value) => {
  const parsed = Number.parseFloat(String(value ?? '').replace(/,/g, '').replace(/[^\d.-]/g, ''))
  return Number.isFinite(parsed) ? parsed : null
}

const compact = (value, fallback = '') => String(value ?? fallback).trim()

const median = (values) => {
  const clean = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b)
  if (clean.length === 0) return 0
  const middle = Math.floor(clean.length / 2)
  return clean.length % 2 === 0 ? (clean[middle - 1] + clean[middle]) / 2 : clean[middle]
}

const getRecentDeviceValues = (records, area, deviceName) => records
  .filter((record) => record.area === area && record.device_name === deviceName)
  .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  .slice(0, 50)
  .map((record) => Number(record.energy_kwh))
  .filter((value) => Number.isFinite(value))

const getTimestamp = (reading) => (
  reading.timestamp ||
  reading.time ||
  reading.datetime ||
  reading.measured_at ||
  reading.measuredOn ||
  reading.measured_on ||
  new Date().toISOString()
)

const getEnergyKwh = (reading) => {
  const direct = toNumber(reading.energy_kwh ?? reading.kwh ?? reading.energy ?? reading.consumption_kwh)
  if (direct !== null) return direct
  const wh = toNumber(reading.energy_wh ?? reading.wh)
  if (wh !== null) return wh / 1000
  const powerW = toNumber(reading.power_w ?? reading.ac_power ?? reading.output_w)
  const intervalMinutes = toNumber(reading.interval_minutes ?? reading.interval_min ?? reading.sample_minutes)
  if (powerW !== null && intervalMinutes !== null) return powerW * intervalMinutes / 60 / 1000
  return null
}

export const normalizeRealtimeReading = (reading = {}, context = {}) => {
  const settings = context.settings || {}
  const existingRecords = Array.isArray(context.existingRecords) ? context.existingRecords : []
  const calibration = context.calibration || {}
  const calibrationMultiplier = Number(calibration.multiplier) > 0 ? Number(calibration.multiplier) : 1
  const calibrationOffset = Number.isFinite(Number(calibration.offsetKwh)) ? Number(calibration.offsetKwh) : 0
  const tariffPerKwh = Number(settings.tariffPerKwh) || 0.65
  const qualityFlags = []
  const errors = []
  const timestampRaw = getTimestamp(reading)
  const timestampDate = new Date(timestampRaw)
  const now = new Date()
  const maxFutureMs = Number(context.maxFutureMs) || 10 * 60 * 1000
  const maxPastMs = Number(context.maxPastMs) || 366 * 24 * 60 * 60 * 1000

  if (Number.isNaN(timestampDate.getTime())) errors.push('Invalid timestamp')
  if (!Number.isNaN(timestampDate.getTime()) && timestampDate.getTime() - now.getTime() > maxFutureMs) errors.push('Timestamp is too far in the future')
  if (!Number.isNaN(timestampDate.getTime()) && now.getTime() - timestampDate.getTime() > maxPastMs) qualityFlags.push('stale_timestamp')

  const area = compact(reading.area || reading.site || reading.site_name || reading.site_id || reading.location, 'Unknown Site')
  const deviceName = compact(reading.device_name || reading.device || reading.meter_id || reading.meter || reading.gateway_id || reading.name, 'Unknown Meter')
  if (!area) errors.push('Missing area')
  if (!deviceName) errors.push('Missing device_name')

  const rawEnergyKwh = getEnergyKwh(reading)
  const energyKwh = rawEnergyKwh === null ? null : rawEnergyKwh * calibrationMultiplier + calibrationOffset
  if (rawEnergyKwh === null || !Number.isFinite(rawEnergyKwh)) errors.push('Missing or invalid energy_kwh')
  if (energyKwh !== null && energyKwh < 0) errors.push('energy_kwh cannot be negative')
  if (energyKwh !== null && energyKwh > 100000) errors.push('energy_kwh is outside the supported realtime range')

  const costInput = toNumber(reading.cost ?? reading.fee ?? reading.amount)
  const cost = costInput !== null ? costInput : (energyKwh || 0) * tariffPerKwh
  if (!Number.isFinite(cost) || cost < 0) errors.push('Invalid cost')

  const source = compact(reading.source || reading.protocol || context.source, 'realtime_api')
  const timestampIso = Number.isNaN(timestampDate.getTime()) ? String(timestampRaw) : timestampDate.toISOString()
  const externalId = compact(reading.external_id || reading.externalId || reading.idempotency_key || reading.sequence_id || reading.seq)
  const ingestionKey = externalId || `${timestampIso}|${area}|${deviceName}|${source}`
  const duplicate = existingRecords.some((record) => (
    record.ingestion_key === ingestionKey ||
    `${new Date(record.timestamp).toISOString()}|${record.area}|${record.device_name}|${record.source || 'realtime_api'}` === ingestionKey
  ))
  if (duplicate) errors.push('Duplicate realtime reading')

  const recentValues = getRecentDeviceValues(existingRecords, area, deviceName)
  const baseline = median(recentValues)
  if (baseline > 0 && energyKwh !== null) {
    if (energyKwh > Math.max(baseline * 4, baseline + 120)) qualityFlags.push('spike_vs_recent_baseline')
    if (energyKwh < Math.max(0.01, baseline * 0.08)) qualityFlags.push('drop_vs_recent_baseline')
  }
  if (energyKwh !== null && costInput === null) qualityFlags.push('cost_estimated_from_tariff')
  if (calibrationMultiplier !== 1 || calibrationOffset !== 0) qualityFlags.push('connector_calibration_applied')
  if (reading.energy_wh !== undefined || reading.wh !== undefined) qualityFlags.push('unit_converted_wh_to_kwh')
  if ((reading.power_w !== undefined || reading.ac_power !== undefined) && (reading.interval_minutes !== undefined || reading.interval_min !== undefined)) {
    qualityFlags.push('power_interval_converted_to_kwh')
  }

  const qualityScore = Math.max(35, 100 - errors.length * 35 - qualityFlags.length * 8)
  const normalized = {
    timestamp: timestampIso,
    site_id: compact(reading.site_id || reading.siteId || ''),
    area,
    device_name: deviceName,
    energy_kwh: round(energyKwh || 0, 4),
    cost: round(cost, 4),
    remark: compact(reading.remark || reading.note || `Realtime reading from ${source}`),
    source,
    ingestion_key: ingestionKey,
    received_at: now.toISOString(),
    quality_score: qualityScore,
    quality_flags: qualityFlags,
    raw_energy_kwh: rawEnergyKwh === null ? null : round(rawEnergyKwh, 4),
    connector_id: reading.connector_id || reading.connectorId || context.connector?.id || '',
    raw_payload: reading
  }

  return {
    ok: errors.length === 0,
    normalized,
    errors,
    qualityFlags,
    qualityScore,
    duplicate
  }
}

export const buildRealtimeQualityReport = (accepted = [], rejected = []) => {
  const allAccepted = accepted.map((item) => item.record || item)
  const averageQuality = allAccepted.length > 0
    ? round(allAccepted.reduce((sum, item) => sum + Number(item.quality_score || 100), 0) / allAccepted.length, 1)
    : 0
  const flags = allAccepted.reduce((map, item) => {
    for (const flag of item.quality_flags || []) map[flag] = (map[flag] || 0) + 1
    return map
  }, {})
  return {
    accepted: allAccepted.length,
    rejected: rejected.length,
    average_quality_score: averageQuality,
    quality_flags: flags,
    rejection_reasons: rejected.slice(0, 20).map((item) => item.reason || item.reasons || 'Rejected')
  }
}
