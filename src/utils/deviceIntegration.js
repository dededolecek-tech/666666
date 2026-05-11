export const defaultDeviceConnectors = [
  {
    id: 1,
    name: 'Smart Meter Gateway',
    protocol: 'HTTP API',
    site_id: 'north-campus',
    area: 'North Campus',
    device_name: 'Main Meter 01',
    device_id: 'meter-main-01',
    status: 'ready',
    calibration_multiplier: 1,
    calibration_offset_kwh: 0,
    expected_interval_minutes: 15,
    last_seen_at: null,
    total_accepted: 0,
    total_rejected: 0,
    average_quality_score: 0,
    notes: 'Accepts JSON readings from smart meter gateways, BMS, PLC, or local collector boxes.'
  },
  {
    id: 2,
    name: 'BMS HVAC Connector',
    protocol: 'BMS / Modbus gateway',
    site_id: 'office-portfolio',
    area: 'Office Tower',
    device_name: 'HVAC System',
    device_id: 'bms-hvac-01',
    status: 'ready',
    calibration_multiplier: 1,
    calibration_offset_kwh: 0,
    expected_interval_minutes: 30,
    last_seen_at: null,
    total_accepted: 0,
    total_rejected: 0,
    average_quality_score: 0,
    notes: 'Designed for gateway software that converts Modbus/BACnet/BMS points into meter readings.'
  }
]

export const ensureDeviceIntegrationState = (db) => {
  db.deviceConnectors = Array.isArray(db.deviceConnectors) && db.deviceConnectors.length > 0
    ? db.deviceConnectors
    : structuredClone(defaultDeviceConnectors)
  db.integrationDiagnostics = db.integrationDiagnostics || {
    last_checked_at: null,
    readiness_score: 0,
    recommendations: []
  }
  return db
}

const compact = (value) => String(value ?? '').trim().toLowerCase()

export const findConnectorForReading = (connectors = [], reading = {}) => {
  const connectorId = reading.connector_id ?? reading.connectorId
  if (connectorId !== undefined && connectorId !== '') {
    const byId = connectors.find((connector) => String(connector.id) === String(connectorId))
    if (byId) return byId
  }

  const deviceId = compact(reading.device_id || reading.deviceId || reading.meter_id || reading.meter)
  if (deviceId) {
    const byDeviceId = connectors.find((connector) => compact(connector.device_id) === deviceId)
    if (byDeviceId) return byDeviceId
  }

  const area = compact(reading.area || reading.site || reading.site_id || reading.location)
  const deviceName = compact(reading.device_name || reading.device || reading.name)
  return connectors.find((connector) => (
    compact(connector.area || connector.site_id) === area &&
    compact(connector.device_name) === deviceName
  )) || null
}

export const getConnectorCalibration = (connector) => ({
  multiplier: Number(connector?.calibration_multiplier) > 0 ? Number(connector.calibration_multiplier) : 1,
  offsetKwh: Number.isFinite(Number(connector?.calibration_offset_kwh)) ? Number(connector.calibration_offset_kwh) : 0
})

export const updateConnectorStats = (connector, acceptedCount, rejectedCount, averageQualityScore) => {
  if (!connector) return
  connector.last_seen_at = new Date().toISOString()
  connector.status = rejectedCount > 0 && acceptedCount === 0 ? 'attention' : 'online'
  connector.total_accepted = Number(connector.total_accepted || 0) + acceptedCount
  connector.total_rejected = Number(connector.total_rejected || 0) + rejectedCount
  if (acceptedCount > 0 && Number.isFinite(Number(averageQualityScore))) {
    const previousScore = Number(connector.average_quality_score || 0)
    connector.average_quality_score = previousScore > 0
      ? Number(((previousScore * 0.7) + Number(averageQualityScore) * 0.3).toFixed(1))
      : Number(Number(averageQualityScore).toFixed(1))
  }
}

export const buildIntegrationDiagnostics = (db) => {
  const connectors = db.deviceConnectors || []
  const records = db.energyData || []
  const realtimeRecords = records.filter((record) => ['api', 'smart_meter', 'usb_serial', 'usb_serial_simulator', 'realtime_api'].includes(record.source))
  const onlineConnectors = connectors.filter((connector) => connector.status === 'online').length
  const connectorCoverage = connectors.length > 0 ? onlineConnectors / connectors.length : 0
  const qualityScore = realtimeRecords.length > 0
    ? realtimeRecords.reduce((sum, record) => sum + Number(record.quality_score || 100), 0) / realtimeRecords.length
    : 0
  const forecast = db.latestForecast || null
  const forecastAccuracy = Number(forecast?.accuracy_score || 0)
  const readinessScore = Math.round(Math.min(98, (
    connectorCoverage * 28 +
    Math.min(qualityScore, 100) * 0.34 +
    Math.min(forecastAccuracy, 100) * 0.26 +
    (realtimeRecords.length >= 50 ? 12 : realtimeRecords.length >= 10 ? 7 : 3)
  )))
  const recommendations = []
  if (connectors.length < 2) recommendations.push('Register at least two production connectors for redundancy and customer confidence.')
  if (onlineConnectors < connectors.length) recommendations.push('Run heartbeat checks for every connector before customer demonstrations.')
  if (qualityScore < 90) recommendations.push('Review rejected rows, timestamp drift, and calibration factors to improve realtime data quality.')
  if (forecastAccuracy < 85) recommendations.push('Import at least 30 days of continuous data to improve forecast backtesting accuracy.')
  if (recommendations.length === 0) recommendations.push('Integration layer is ready for pilot deployment with real devices.')

  return {
    version: '3.0',
    last_checked_at: new Date().toISOString(),
    readiness_score: readinessScore,
    connector_count: connectors.length,
    online_connectors: onlineConnectors,
    realtime_records: realtimeRecords.length,
    average_quality_score: Number(qualityScore.toFixed(1)),
    forecast_accuracy_score: forecastAccuracy,
    supported_protocols: ['HTTP JSON API', 'CSV over serial gateway', 'BMS/PLC gateway', 'Modbus/BACnet gateway adapter', 'utility portal scheduled import'],
    recommendations
  }
}
