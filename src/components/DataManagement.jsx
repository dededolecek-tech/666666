import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import AppShell from './AppShell.jsx'
import EmptyState from './EmptyState.jsx'
import Loading from './Loading.jsx'
import Notification from './Notification.jsx'
import RecordDetailModal from './RecordDetailModal.jsx'
import { useData } from '../contexts/DataContext.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { badgeStyles, buttonStyles, cardStyle, colors, headingStyles, inputStyle, statCardStyle, tableCellStyle, tableHeaderStyle, tableStyle } from '../styles/GlobalStyles.js'
import { convertBillOcrTextToRecords, recognizeBillImage } from '../utils/billImageParser.js'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

const labelStyle = {
  display: 'grid',
  gap: '6px',
  color: colors.darkMedium,
  fontSize: '13px',
  fontWeight: 800
}

const canonicalHeaders = ['timestamp', 'area', 'device_name', 'energy_kwh', 'cost', 'remark']

const smartImportAliases = {
  timestamp: ['timestamp', 'time', 'datetime', 'date', 'measured_on', 'measuredon', '采集时间', '记录时间', '时间', '日期'],
  area: ['area', 'zone', 'building', 'location', 'site', 'site_id', 'siteid', 'system_id', 'systemid', '区域', '位置', '地点', '站点'],
  device_name: ['device_name', 'devicename', 'device', 'equipment', 'meter', 'meter_id', 'meterid', 'inverter', 'array', 'system_public_name', '设备', '设备名称', '电表', '仪表'],
  energy_kwh: ['energy_kwh', 'energy', 'kwh', 'usage', 'consumption', 'generated_kwh', 'production_kwh', '发电量', '能耗', '电量', '千瓦时'],
  cost: ['cost', 'fee', 'amount', 'price', 'saving', 'value', '费用', '电费', '金额', '成本', '节省金额'],
  remark: ['remark', 'note', 'notes', 'comment', 'description', '备注', '说明']
}

const normalizeImportKey = (value) => String(value || '')
  .trim()
  .toLowerCase()
  .replace(/^\ufeff/, '')
  .replace(/\s+/g, '')
  .replace(/[()（）_\-./]/g, '')

const parseSmartLine = (line, delimiter = ',') => {
  const fields = []
  let value = ''
  let inQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    const nextChar = line[index + 1]
    if (char === '"' && inQuotes && nextChar === '"') {
      value += '"'
      index += 1
    } else if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === delimiter && !inQuotes) {
      fields.push(value.trim())
      value = ''
    } else {
      value += char
    }
  }

  fields.push(value.trim())
  return fields
}

const detectDelimiter = (line) => {
  const candidates = [',', '\t', ';', '|']
  return candidates
    .map((delimiter) => ({ delimiter, count: parseSmartLine(line, delimiter).length }))
    .sort((a, b) => b.count - a.count)[0]?.delimiter || ','
}

const csvEscape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

const recordsToCsv = (records) => [
  canonicalHeaders.join(','),
  ...records.map((record) => canonicalHeaders.map((field) => csvEscape(record[field])).join(','))
].join('\n')

const parseRealtimeDeviceLine = (line) => {
  const text = String(line || '').trim()
  if (!text) return null

  if (text.startsWith('{')) {
    const parsed = JSON.parse(text)
    return {
      timestamp: parsed.timestamp || parsed.time || parsed.datetime || new Date().toISOString(),
      area: parsed.area || parsed.site || parsed.location || 'Realtime Site',
      device_name: parsed.device_name || parsed.device || parsed.meter || parsed.name || 'Realtime Meter',
      energy_kwh: Number.parseFloat(parsed.energy_kwh ?? parsed.energy ?? parsed.kwh ?? parsed.value),
      cost: Number.parseFloat(parsed.cost ?? parsed.fee ?? parsed.amount ?? 0),
      remark: parsed.remark || parsed.note || 'Realtime cable upload',
      source: parsed.source || 'usb_serial'
    }
  }

  const values = parseSmartLine(text, ',')
  if (values.length >= 5) {
    return {
      timestamp: values[0] || new Date().toISOString(),
      area: values[1] || 'Realtime Site',
      device_name: values[2] || 'Realtime Meter',
      energy_kwh: Number.parseFloat(values[3]),
      cost: Number.parseFloat(values[4]),
      remark: values[5] || 'Realtime cable upload',
      source: 'usb_serial'
    }
  }

  if (values.length >= 4) {
    return {
      timestamp: new Date().toISOString(),
      area: values[0] || 'Realtime Site',
      device_name: values[1] || 'Realtime Meter',
      energy_kwh: Number.parseFloat(values[2]),
      cost: Number.parseFloat(values[3]),
      remark: values[4] || 'Realtime cable upload',
      source: 'usb_serial'
    }
  }

  return null
}

const validateRealtimeRecord = (record) => {
  if (!record) return 'Empty realtime line'
  if (Number.isNaN(new Date(record.timestamp).getTime())) return 'Invalid timestamp'
  if (!record.area || !record.device_name) return 'Missing area or device'
  if (!Number.isFinite(record.energy_kwh) || record.energy_kwh < 0) return 'Invalid energy_kwh'
  if (!Number.isFinite(record.cost) || record.cost < 0) return 'Invalid cost'
  return null
}

const getSmartValue = (row, field) => {
  const aliases = smartImportAliases[field].map(normalizeImportKey)
  const key = Object.keys(row).find((candidate) => aliases.includes(normalizeImportKey(candidate)))
  return key ? row[key] : ''
}

const getSmartSourceKey = (row, field) => {
  const aliases = smartImportAliases[field].map(normalizeImportKey)
  return Object.keys(row).find((candidate) => aliases.includes(normalizeImportKey(candidate))) || ''
}

const toSmartNumber = (value) => {
  const cleaned = String(value ?? '').replace(/,/g, '').replace(/[^\d.-]/g, '')
  const parsed = Number.parseFloat(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

const parseJsonRows = (content) => {
  const parsed = JSON.parse(content)
  if (Array.isArray(parsed)) return parsed
  if (Array.isArray(parsed.data)) return parsed.data
  if (Array.isArray(parsed.records)) return parsed.records
  if (Array.isArray(parsed.readings)) return parsed.readings
  return [parsed]
}

const parseDelimitedRows = (content) => {
  const cleanContent = content.replace(/^\ufeff/, '')
  const lines = cleanContent.split(/\r?\n/).filter((line) => line.trim() !== '')
  if (lines.length < 2) return []
  const delimiter = detectDelimiter(lines[0])
  const headers = parseSmartLine(lines[0], delimiter)
  return lines.slice(1).map((line) => {
    const values = parseSmartLine(line, delimiter)
    return headers.reduce((row, header, index) => ({ ...row, [header]: values[index] ?? '' }), {})
  })
}

const aggregatePvdaqRows = (rows, fallbackArea) => {
  const groups = rows.reduce((map, row) => {
    const measuredOn = row.measured_on || row.measuredOn || row.timestamp
    const date = new Date(measuredOn)
    if (Number.isNaN(date.getTime())) return map
    date.setMinutes(0, 0, 0)
    const key = date.toISOString().slice(0, 16)
    map[key] = map[key] || []
    map[key].push(row)
    return map
  }, {})

  return Object.entries(groups).map(([timestamp, group]) => {
    const acPowerValues = group.map((row) => toSmartNumber(row.ac_power__315 ?? row.ac_power ?? row.power_w)).filter((value) => value !== null)
    const energyKwh = Math.max(0, acPowerValues.reduce((sum, value) => sum + value / 60 / 1000, 0))
    const avg = (key) => {
      const values = group.map((row) => toSmartNumber(row[key])).filter((value) => value !== null)
      return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null
    }
    const systemId = group[0]?.system_id || group[0]?.systemId || ''
    const irradiance = avg('poa_irradiance__313')
    const moduleTemp = avg('module_temp_1__321')
    const ambientTemp = avg('ambient_temp__320')
    const avgPower = acPowerValues.length > 0 ? acPowerValues.reduce((sum, value) => sum + value, 0) / acPowerValues.length : 0

    return {
      timestamp,
      area: fallbackArea || `NREL PVDAQ System ${systemId || 'Solar Site'}`,
      device_name: systemId ? `PVDAQ Solar Array ${systemId}` : 'Solar PV Array',
      energy_kwh: energyKwh.toFixed(4),
      cost: (energyKwh * 0.65).toFixed(4),
      remark: `Smart converted PVDAQ solar data; avg AC power ${avgPower.toFixed(1)} W; POA irradiance ${irradiance?.toFixed(1) ?? '-'} W/m2; module temp ${moduleTemp?.toFixed(1) ?? '-'} C; ambient temp ${ambientTemp?.toFixed(1) ?? '-'} C`
    }
  }).filter((record) => Number.parseFloat(record.energy_kwh) > 0)
}

const convertSmartDataToCsv = (content, options = {}) => {
  const trimmed = String(content || '').trim()
  if (!trimmed) throw new Error('No import content')
  const sourceRows = trimmed.startsWith('{') || trimmed.startsWith('[')
    ? parseJsonRows(trimmed)
    : parseDelimitedRows(trimmed)
  if (!Array.isArray(sourceRows) || sourceRows.length === 0) throw new Error('No rows detected')

  const hasPvdaqShape = sourceRows.some((row) => row && (row.measured_on || row.ac_power__315 || row.poa_irradiance__313))
  const sourceHeaders = Object.keys(sourceRows[0] || {})
  const fieldMap = canonicalHeaders.reduce((map, field) => ({
    ...map,
    [field]: getSmartSourceKey(sourceRows[0] || {}, field) || (field === 'remark' ? '' : 'auto / fallback')
  }), {})
  const records = hasPvdaqShape
    ? aggregatePvdaqRows(sourceRows, options.area)
    : sourceRows.map((row, index) => {
        const timestampValue = getSmartValue(row, 'timestamp')
        const parsedDate = timestampValue ? new Date(timestampValue) : new Date(Date.now() + index * 60 * 60 * 1000)
        const energyValue = toSmartNumber(getSmartValue(row, 'energy_kwh'))
        const costValue = toSmartNumber(getSmartValue(row, 'cost'))
        const powerValue = toSmartNumber(row.power_w ?? row.ac_power ?? row.ac_power__315 ?? row.output_w)
        const energy = energyValue ?? (powerValue !== null ? powerValue / 1000 : null)
        if (!energy || Number.isNaN(parsedDate.getTime())) return null
        return {
          timestamp: parsedDate.toISOString().slice(0, 16),
          area: getSmartValue(row, 'area') || options.area || 'Smart Import Site',
          device_name: getSmartValue(row, 'device_name') || options.device || 'Smart Imported Meter',
          energy_kwh: energy.toFixed(4),
          cost: (costValue ?? energy * 0.65).toFixed(4),
          remark: getSmartValue(row, 'remark') || `Smart converted from ${options.fileName || 'pasted data'}`
        }
      }).filter(Boolean)

  if (records.length === 0) throw new Error('No valid energy rows detected')
  return {
    csv: recordsToCsv(records),
    records,
    rows: records.length,
    sourceRows: sourceRows.length,
    sourceHeaders,
    fieldMap,
    errors: sourceRows.length > records.length
      ? [{ line: 'multiple', reasons: [`${sourceRows.length - records.length} rows skipped during conversion`] }]
      : []
  }
}

const moduleCopy = {
  zh: {
    title: '选择你的模块',
    subtitle: '多数团队可以先从 CSV 与手动录入开始，再逐步接入 API、电表、告警和财务节省计算。',
    recommended: '推荐组合',
    included: '包含',
    contact: '配置模块',
    activate: '立即使用',
    comingSoon: '演示模块',
    modules: [
      {
        id: 'monitor',
        icon: 'AL',
        title: 'Energy Orbit 检测',
        description: '集中管理告警中心，通过能耗阈值、关键绩效指标和异常规则自动发现问题。',
        features: ['所有告警集中在一个地方', '基于 KPI 的异常检测', '邮件 / Webhook 通知', '告警降噪与优先级']
      },
      {
        id: 'operate',
        icon: 'OP',
        title: 'Energy Orbit 运营',
        description: '把实时仪表盘、数据导入、手动录入和任务跟踪放在一起，形成日常能源运营工作台。',
        features: ['包含 CSV 上传', '实时仪表盘与关键指标', '手动录入与记录维护', '从异常创建跟进任务'],
        recommended: true,
        action: 'upload'
      },
      {
        id: 'insight',
        icon: 'IN',
        title: 'Energy Orbit 洞察',
        description: '深度分析能耗趋势、设备排行、下周预测和节省机会，生成管理层可读的报告。',
        features: ['损耗瀑布可视化', '设备与区域排行', '下周能耗预测', '可导出的报告引擎'],
        recommended: true,
        action: 'reports'
      },
      {
        id: 'finance',
        icon: '$',
        title: 'Energy Orbit 金融',
        description: '把节能效果转成财务语言，帮助估算节省金额、回本周期和预算影响。',
        features: ['自动节省计算', '费用结构兼容性', '管理层仪表盘', '回本周期模型'],
        action: 'export'
      },
      {
        id: 'api',
        icon: 'API',
        title: '独立 API 接入',
        description: '为未来接入智能电表、BMS、IoT 网关和第三方能源平台预留接口能力。',
        features: ['智能电表接入', 'BMS / IoT 网关', '定时同步任务', '异常数据校验'],
        action: 'api'
      },
      {
        id: 'attachment',
        icon: 'CSV',
        title: '附件与 CSV 数据',
        description: '保留最简单的表格入口，让早期用户不用硬件也能开始体验完整分析流程。',
        features: ['下载导入模板', '上传 CSV 文件', '加载演示数据', '导出清洗后数据'],
        action: 'upload'
      }
    ]
  },
  en: {
    title: 'Choose your module',
    subtitle: 'Most teams start with CSV and manual entry, then add API, meters, alerts, reporting, and savings calculations over time.',
    recommended: 'Recommended bundle',
    included: 'Includes',
    contact: 'Configure module',
    activate: 'Use now',
    comingSoon: 'Demo module',
    modules: [
      {
        id: 'monitor',
        icon: 'AL',
        title: 'Energy Orbit Detect',
        description: 'Centralize alerting with consumption thresholds, KPI rules, and anomaly signals before issues become expensive.',
        features: ['All alerts in one place', 'KPI-based anomaly detection', 'Email / Webhook notifications', 'Alert noise reduction']
      },
      {
        id: 'operate',
        icon: 'OP',
        title: 'Energy Orbit Operate',
        description: 'Combine dashboards, data intake, manual entry, and task follow-up into the daily energy operations desk.',
        features: ['Includes CSV upload', 'Live dashboard and KPIs', 'Manual entry and record upkeep', 'Create follow-up from anomalies'],
        recommended: true,
        action: 'upload'
      },
      {
        id: 'insight',
        icon: 'IN',
        title: 'Energy Orbit Insight',
        description: 'Analyze trends, device rankings, next-week forecasts, and saving opportunities for management-ready reporting.',
        features: ['Loss waterfall visualization', 'Device and area ranking', 'Next-week energy forecast', 'Exportable report engine'],
        recommended: true,
        action: 'reports'
      },
      {
        id: 'finance',
        icon: '$',
        title: 'Energy Orbit Finance',
        description: 'Translate energy improvements into savings, payback period, and budget impact for finance stakeholders.',
        features: ['Automated savings calculation', 'Tariff and cost compatibility', 'Stakeholder dashboards', 'Payback model']
      },
      {
        id: 'api',
        icon: 'API',
        title: 'Standalone API',
        description: 'Prepare integrations for smart meters, BMS, IoT gateways, and third-party energy platforms.',
        features: ['Smart meter connection', 'BMS / IoT gateway feed', 'Scheduled sync jobs', 'Data quality checks'],
        action: 'api'
      },
      {
        id: 'attachment',
        icon: 'CSV',
        title: 'Files and CSV Data',
        description: 'Keep the simplest entry point so early users can experience the full analytics flow without hardware.',
        features: ['Download import template', 'Upload CSV file', 'Load demo data', 'Export cleaned records'],
        action: 'upload'
      }
    ]
  }
}

const moduleCopyClean = {
  zh: {
    title: '选择你的模块',
    subtitle: '从告警检测、运营录入、深度洞察到节省测算，客户可以按阶段启用不同能力，而不是只看到一个 CSV 上传入口。',
    recommended: '推荐组合',
    included: '包含',
    contact: '配置模块',
    activate: '立即使用',
    comingSoon: '演示模块',
    modules: [
      {
        id: 'monitor',
        icon: 'AL',
        title: 'Energy Orbit 检测',
        description: '集中管理告警中心，通过能耗阈值、关键绩效指标和异常规则自动发现问题。',
        features: ['所有告警集中在一个地方', '基于 KPI 的异常检测', '邮件 / Webhook 通知', '告警降噪与优先级'],
        action: 'monitor'
      },
      {
        id: 'operate',
        icon: 'OP',
        title: 'Energy Orbit 运营',
        description: '把实时仪表盘、数据导入、手动录入和任务跟踪放在一起，形成日常能源运营工作台。',
        features: ['包含 CSV 上传', '实时仪表盘与关键指标', '手动录入与记录维护', '从异常创建跟进任务'],
        recommended: true,
        action: 'upload'
      },
      {
        id: 'insight',
        icon: 'IN',
        title: 'Energy Orbit 洞察',
        description: '深度分析能耗趋势、设备排行、下周预测和节省机会，生成管理层可读的报告。',
        features: ['损耗瀑布可视化', '设备与区域排行', '下周能耗预测', '可导出的报告引擎'],
        recommended: true,
        action: 'reports'
      },
      {
        id: 'finance',
        icon: '$',
        title: 'Energy Orbit 金融',
        description: '把节能效果转成财务语言，帮助估算节省金额、回本周期和预算影响。',
        features: ['自动节省计算', '费用结构兼容性', '管理层仪表盘', '回本周期模型'],
        action: 'finance'
      },
      {
        id: 'api',
        icon: 'API',
        title: '独立 API 接入',
        description: '为未来接入智能电表、BMS、IoT 网关和第三方能源平台预留接口能力。',
        features: ['智能电表接入', 'BMS / IoT 网关', '定时同步任务', '异常数据校验'],
        action: 'api'
      },
      {
        id: 'attachment',
        icon: 'CSV',
        title: '附件与 CSV 数据',
        description: '保留最简单的表格入口，让早期用户不用硬件也能开始体验完整分析流程。',
        features: ['下载导入模板', '上传 CSV 文件', '加载演示数据', '导出清洗后数据'],
        action: 'upload'
      }
    ]
  },
  en: {
    title: 'Choose your module',
    subtitle: 'Customers can activate alerting, operations, insight, and finance workflows step by step instead of seeing only a CSV uploader.',
    recommended: 'Recommended bundle',
    included: 'Includes',
    contact: 'Configure module',
    activate: 'Use now',
    comingSoon: 'Demo module',
    modules: [
      {
        id: 'monitor',
        icon: 'AL',
        title: 'Energy Orbit Detect',
        description: 'Centralize alerting with consumption thresholds, KPI rules, and anomaly signals before issues become expensive.',
        features: ['All alerts in one place', 'KPI-based anomaly detection', 'Email / Webhook notifications', 'Alert noise reduction'],
        action: 'monitor'
      },
      {
        id: 'operate',
        icon: 'OP',
        title: 'Energy Orbit Operate',
        description: 'Combine dashboards, data intake, manual entry, and task follow-up into the daily energy operations desk.',
        features: ['Includes CSV upload', 'Live dashboard and KPIs', 'Manual entry and record upkeep', 'Create follow-up from anomalies'],
        recommended: true,
        action: 'upload'
      },
      {
        id: 'insight',
        icon: 'IN',
        title: 'Energy Orbit Insight',
        description: 'Analyze trends, device rankings, next-week forecasts, and saving opportunities for management-ready reporting.',
        features: ['Loss waterfall visualization', 'Device and area ranking', 'Next-week energy forecast', 'Exportable report engine'],
        recommended: true,
        action: 'reports'
      },
      {
        id: 'finance',
        icon: '$',
        title: 'Energy Orbit Finance',
        description: 'Translate energy improvements into savings, payback period, and budget impact for finance stakeholders.',
        features: ['Automated savings calculation', 'Tariff and cost compatibility', 'Stakeholder dashboards', 'Payback model'],
        action: 'finance'
      },
      {
        id: 'api',
        icon: 'API',
        title: 'Standalone API',
        description: 'Prepare integrations for smart meters, BMS, IoT gateways, and third-party energy platforms.',
        features: ['Smart meter connection', 'BMS / IoT gateway feed', 'Scheduled sync jobs', 'Data quality checks'],
        action: 'api'
      },
      {
        id: 'attachment',
        icon: 'CSV',
        title: 'Files and CSV Data',
        description: 'Keep the simplest entry point so early users can experience the full analytics flow without hardware.',
        features: ['Download import template', 'Upload CSV file', 'Load demo data', 'Export cleaned records'],
        action: 'upload'
      }
    ]
  }
}

const DataManagement = () => {
  const {
    energyData,
    isLoading,
    error,
    addEnergyData,
    deleteEnergyData,
    getAreas,
    importCSV,
    exportCSV,
    isAnomaly,
    loadDemoData,
    clearDemoData,
    fetchEnergyData
  } = useData()
  const { language, t } = useLanguage()

  const fileInputRef = useRef(null)
  const billImageInputRef = useRef(null)
  const moduleWorkbenchRef = useRef(null)
  const serialPortRef = useRef(null)
  const serialReaderRef = useRef(null)
  const serialRunningRef = useRef(false)
  const serialBufferRef = useRef('')
  const [notification, setNotification] = useState(null)
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [selectedModule, setSelectedModule] = useState('operate')
  const [rawImportText, setRawImportText] = useState('')
  const [lastConvertedCsv, setLastConvertedCsv] = useState('')
  const [lastConvertedRows, setLastConvertedRows] = useState(0)
  const [pendingImport, setPendingImport] = useState(null)
  const [billOcrState, setBillOcrState] = useState({ loading: false, progress: 0, text: '', error: '' })
  const [billImportResult, setBillImportResult] = useState(null)
  const [importMode, setImportMode] = useState('append')
  const [importBatches, setImportBatches] = useState([])
  const [apiKeys, setApiKeys] = useState([
    { id: 1, name: 'Smart Meter Gateway', key: 'eo_live_7K9M...42XA', status: 'active', lastSync: '2026-04-27 15:20' },
    { id: 2, name: 'BMS Integration', key: 'eo_test_3BD2...91QF', status: 'testing', lastSync: 'Not connected' }
  ])
  const [apiLogs, setApiLogs] = useState([
    { id: 1, time: '2026-04-27 15:20', message: 'Smart Meter Gateway accepted 24 readings' },
    { id: 2, time: '2026-04-27 14:00', message: 'BMS Integration waiting for first sync' }
  ])
  const [dataSources, setDataSources] = useState([
    { id: 1, name: 'CSV / Excel Import', type: 'File', status: 'active', lastSync: 'Manual import', records: 0, owner: 'Operations' },
    { id: 2, name: 'Smart Meter Gateway', type: 'API', status: 'online', lastSync: '2026-04-27 15:20', records: 24, owner: 'Operations' },
    { id: 3, name: 'BMS HVAC Connector', type: 'BMS', status: 'testing', lastSync: 'Not connected', records: 0, owner: 'Facility' },
    { id: 4, name: 'Finance Cost Ledger', type: 'Finance', status: 'planned', lastSync: 'Waiting approval', records: 0, owner: 'Finance' }
  ])
  const [backendPanel, setBackendPanel] = useState({
    loading: true,
    error: '',
    info: null,
    importBatches: [],
    auditLogs: [],
    apiKeys: [],
    deviceConnectors: [],
    diagnostics: null,
    realtimeQuality: null,
    health: null,
    operations: null,
    queue: null,
    generatedKey: ''
  })
  const [realtimeConnector, setRealtimeConnector] = useState({
    status: 'idle',
    supported: typeof navigator !== 'undefined' && 'serial' in navigator,
    connectedAt: '',
    accepted: 0,
    rejected: 0,
    lastLine: '',
    lastError: '',
    logs: []
  })
  const [filters, setFilters] = useState({ area: '', startDate: '', endDate: '', search: '' })
  const [formData, setFormData] = useState({
    timestamp: new Date().toISOString().slice(0, 16),
    area: '',
    device_name: '',
    energy_kwh: '',
    cost: '',
    remark: ''
  })

  const areas = getAreas()
  const notify = (type, message) => setNotification({ type, message })
  const formatEnergy = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('kwhChinese')}` : `${value.toFixed(2)} kWh`
  const formatCost = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('yuan')}` : `$${value.toFixed(2)}`
  const formatDateTime = (value) => new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: language === 'en'
  }).format(new Date(value))
  const formatDate = (value) => new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(value))
  const formatTime = (value) => new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: language === 'en'
  }).format(new Date(value))

  const refreshBackendPanel = async () => {
    setBackendPanel((current) => ({ ...current, loading: true, error: '' }))
    try {
      const [infoResponse, batchResponse, auditResponse, keyResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/backend-info`),
        axios.get(`${API_BASE_URL}/api/import-batches`),
        axios.get(`${API_BASE_URL}/api/audit-logs`),
        axios.get(`${API_BASE_URL}/api/api-keys`)
      ])
      const [connectorResponse, diagnosticsResponse, realtimeQualityResponse, healthResponse, operationsResponse, queueResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/device-connectors`).catch(() => ({ data: [] })),
        axios.get(`${API_BASE_URL}/api/integration/diagnostics`).catch(() => ({ data: null })),
        axios.get(`${API_BASE_URL}/api/realtime/quality`).catch(() => ({ data: null })),
        axios.get(`${API_BASE_URL}/api/system/health`).catch(() => ({ data: null })),
        axios.get(`${API_BASE_URL}/api/system/operations`).catch(() => ({ data: null })),
        axios.get(`${API_BASE_URL}/api/ingestion-queue`).catch(() => ({ data: null }))
      ])
      const serverBatches = Array.isArray(batchResponse.data) ? batchResponse.data : []
      const serverLogs = Array.isArray(auditResponse.data) ? auditResponse.data : []
      const serverKeys = Array.isArray(keyResponse.data) ? keyResponse.data : []
      const serverConnectors = Array.isArray(connectorResponse.data) ? connectorResponse.data : []
      setBackendPanel((current) => ({
        ...current,
        loading: false,
        info: infoResponse.data,
        importBatches: serverBatches,
        auditLogs: serverLogs,
        apiKeys: serverKeys,
        deviceConnectors: serverConnectors,
        diagnostics: diagnosticsResponse.data,
        realtimeQuality: realtimeQualityResponse.data,
        health: healthResponse.data,
        operations: operationsResponse.data,
        queue: queueResponse.data,
        error: ''
      }))
      if (serverBatches.length > 0) {
        setImportBatches(serverBatches.map((batch) => ({
          id: batch.id,
          time: batch.createdAt || batch.time,
          source: batch.sourceName || batch.source || 'Backend import',
          mode: batch.mode || 'append',
          rows: batch.acceptedRows ?? batch.importedRows ?? batch.rows ?? 0,
          errors: batch.rejectedRows ?? batch.errors ?? 0
        })).slice(0, 8))
      }
      if (serverKeys.length > 0) {
        setApiKeys(serverKeys.map((key) => ({
          id: key.id,
          name: key.name,
          key: key.keyPreview || key.prefix || 'Stored securely',
          status: key.status,
          lastSync: key.lastUsedAt || 'Not connected'
        })))
      }
      if (serverLogs.length > 0) {
        setApiLogs(serverLogs.map((log) => ({
          id: log.id,
          time: log.createdAt,
          message: `${log.action}: ${log.detail || 'operation recorded'}`
        })).slice(0, 8))
      }
    } catch (panelError) {
      setBackendPanel((current) => ({
        ...current,
        loading: false,
        error: panelError?.message || 'Backend status unavailable'
      }))
    }
  }

  useEffect(() => {
    refreshBackendPanel()
  }, [])

  useEffect(() => () => {
    serialRunningRef.current = false
    serialReaderRef.current?.cancel?.().catch(() => {})
    serialPortRef.current?.close?.().catch(() => {})
  }, [])

  const appendRealtimeLog = (message, type = 'info') => {
    setRealtimeConnector((current) => ({
      ...current,
      logs: [{ id: Date.now() + Math.random(), time: new Date().toLocaleString(), type, message }, ...current.logs].slice(0, 8)
    }))
  }

  const uploadRealtimeRecord = async (record, rawLine = '') => {
    const validation = validateRealtimeRecord(record)
    if (validation) {
      setRealtimeConnector((current) => ({
        ...current,
        rejected: current.rejected + 1,
        lastLine: rawLine,
        lastError: validation
      }))
      appendRealtimeLog(`${validation}: ${rawLine}`, 'error')
      return false
    }

    try {
      const response = await axios.post(`${API_BASE_URL}/api/meter-readings`, { readings: [record] })
      const acceptedCount = Array.isArray(response.data?.accepted) ? response.data.accepted.length : 0
      const rejectedCount = Array.isArray(response.data?.rejected) ? response.data.rejected.length : 0
      setRealtimeConnector((current) => ({
        ...current,
        accepted: current.accepted + acceptedCount,
        rejected: current.rejected + rejectedCount,
        lastLine: rawLine,
        lastError: rejectedCount > 0 ? 'Backend rejected this reading' : ''
      }))
      if (acceptedCount > 0) {
        appendRealtimeLog(`${record.area} / ${record.device_name} uploaded ${record.energy_kwh} kWh`, 'success')
        await fetchEnergyData()
        await refreshBackendPanel()
        return true
      }
      appendRealtimeLog(`Backend rejected realtime reading: ${rawLine}`, 'error')
      return false
    } catch (uploadError) {
      const message = uploadError?.response?.data?.message || uploadError.message || 'Realtime upload failed'
      setRealtimeConnector((current) => ({
        ...current,
        rejected: current.rejected + 1,
        lastLine: rawLine,
        lastError: message
      }))
      appendRealtimeLog(message, 'error')
      return false
    }
  }

  const processRealtimeLine = async (line) => {
    try {
      const record = parseRealtimeDeviceLine(line)
      await uploadRealtimeRecord(record, line)
    } catch (parseError) {
      const message = parseError?.message || 'Could not parse realtime line'
      setRealtimeConnector((current) => ({
        ...current,
        rejected: current.rejected + 1,
        lastLine: line,
        lastError: message
      }))
      appendRealtimeLog(`${message}: ${line}`, 'error')
    }
  }

  const connectRealtimeCable = async () => {
    if (!('serial' in navigator)) {
      notify('error', language === 'zh' ? '当前浏览器不支持 Web Serial，请使用 Chrome 或 Edge，并通过 USB 转串口网关接入。' : 'This browser does not support Web Serial. Use Chrome or Edge with a USB serial gateway.')
      setRealtimeConnector((current) => ({ ...current, supported: false, lastError: 'Web Serial unsupported' }))
      return
    }

    try {
      const port = await navigator.serial.requestPort()
      await port.open({ baudRate: 9600 })
      serialPortRef.current = port
      serialRunningRef.current = true
      setRealtimeConnector((current) => ({
        ...current,
        status: 'connected',
        supported: true,
        connectedAt: new Date().toLocaleString(),
        lastError: ''
      }))
      appendRealtimeLog(language === 'zh' ? '设备已连接，正在监听实时数据' : 'Device connected. Listening for realtime data.', 'success')

      const reader = port.readable.getReader()
      serialReaderRef.current = reader
      const decoder = new TextDecoder()

      while (serialRunningRef.current) {
        const { value, done } = await reader.read()
        if (done) break
        serialBufferRef.current += decoder.decode(value, { stream: true })
        const lines = serialBufferRef.current.split(/\r?\n/)
        serialBufferRef.current = lines.pop() || ''
        for (const line of lines) {
          if (line.trim()) await processRealtimeLine(line)
        }
      }
    } catch (serialError) {
      const message = serialError?.message || 'Realtime cable connection failed'
      setRealtimeConnector((current) => ({ ...current, status: 'error', lastError: message }))
      appendRealtimeLog(message, 'error')
      if (!/No port selected/i.test(message)) notify('error', message)
    } finally {
      serialReaderRef.current?.releaseLock?.()
      serialReaderRef.current = null
    }
  }

  const disconnectRealtimeCable = async () => {
    serialRunningRef.current = false
    await serialReaderRef.current?.cancel?.().catch(() => {})
    await serialPortRef.current?.close?.().catch(() => {})
    serialReaderRef.current = null
    serialPortRef.current = null
    setRealtimeConnector((current) => ({ ...current, status: 'idle' }))
    appendRealtimeLog(language === 'zh' ? '实时设备已断开' : 'Realtime device disconnected', 'info')
  }

  const simulateRealtimeCableUpload = async () => {
    const record = {
      timestamp: new Date().toISOString(),
      area: language === 'zh' ? '线下实时接入点' : 'Offline Realtime Point',
      device_name: language === 'zh' ? 'USB 网关电表 01' : 'USB Gateway Meter 01',
      energy_kwh: Number((18 + Math.random() * 8).toFixed(2)),
      cost: Number((12 + Math.random() * 6).toFixed(2)),
      remark: 'Simulated realtime cable upload',
      source: 'usb_serial_simulator'
    }
    await uploadRealtimeRecord(record, JSON.stringify(record))
  }

  const filteredData = useMemo(() => {
    const keyword = filters.search.trim().toLowerCase()
    return energyData.filter((item) => {
      if (!item || typeof item !== 'object') return false
      const date = new Date(item.timestamp)
      if (Number.isNaN(date.getTime())) return false
      if (filters.area && item.area !== filters.area) return false
      if (filters.startDate && date < new Date(filters.startDate)) return false
      if (filters.endDate) {
        const end = new Date(filters.endDate)
        end.setHours(23, 59, 59, 999)
        if (date > end) return false
      }
      if (keyword) {
        const haystack = [item.area, item.device_name, item.remark, item.timestamp, String(item.energy_kwh), String(item.cost)].join(' ').toLowerCase()
        if (!haystack.includes(keyword)) return false
      }
      return true
    }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  }, [energyData, filters])

  const anomalyCount = energyData.filter(isAnomaly).length
  const lastUploadTime = energyData.length > 0
    ? formatDateTime(Math.max(...energyData.map((item) => new Date(item.timestamp).getTime())))
    : '-'
  const monitorSummary = useMemo(() => {
    const anomalies = energyData.filter(isAnomaly)
    const totalEnergy = energyData.reduce((sum, item) => sum + Number(item.energy_kwh || 0), 0)
    const anomalyEnergy = anomalies.reduce((sum, item) => sum + Number(item.energy_kwh || 0), 0)
    const healthScore = energyData.length === 0
      ? 100
      : Math.max(45, Math.round(100 - (anomalies.length / energyData.length) * 100))
    const recentAlerts = anomalies
      .slice()
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 4)
      .map((item) => ({
        id: item.id,
        device: item.device_name || '-',
        area: item.area || '-',
        timestamp: item.timestamp,
        energy: Number(item.energy_kwh || 0),
        priority: Number(item.energy_kwh || 0) > 30 ? 'High' : 'Medium'
      }))

    return {
      monitoredPoints: energyData.length,
      openAlerts: anomalies.length,
      healthScore,
      anomalyEnergy,
      totalEnergy,
      recentAlerts
    }
  }, [energyData, isAnomaly])

  const financeSummary = useMemo(() => {
    const anomalies = energyData.filter(isAnomaly)
    const totalCost = energyData.reduce((sum, item) => sum + Number(item.cost || 0), 0)
    const totalEnergy = energyData.reduce((sum, item) => sum + Number(item.energy_kwh || 0), 0)
    const anomalyCost = anomalies.reduce((sum, item) => sum + Number(item.cost || 0), 0)
    const distinctDays = new Set(energyData.map((item) => String(item.timestamp || '').slice(0, 10)).filter(Boolean)).size || 1
    const monthlyProjection = totalCost * (30 / distinctDays)
    const estimatedSaving = Math.max(anomalyCost * 0.42, monthlyProjection * 0.11)
    const investment = 16800
    const paybackDays = estimatedSaving > 0 ? Math.max(18, Math.round((investment / estimatedSaving) * 30)) : 0
    const costPerKwh = totalEnergy > 0 ? totalCost / totalEnergy : 0

    return {
      totalCost,
      monthlyProjection,
      estimatedSaving,
      paybackDays,
      anomalyCost,
      costPerKwh,
      investment
    }
  }, [energyData, isAnomaly])

  const updateFilter = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }))
  const resetFilters = () => setFilters({ area: '', startDate: '', endDate: '', search: '' })
  const handleInputChange = (event) => setFormData((current) => ({ ...current, [event.target.name]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!formData.timestamp || !formData.area || !formData.device_name || !formData.energy_kwh || !formData.cost) {
      notify('error', t('requiredFields'))
      return
    }
    const energy = Number.parseFloat(formData.energy_kwh)
    const cost = Number.parseFloat(formData.cost)
    if (Number.isNaN(energy) || Number.isNaN(cost)) {
      notify('error', t('numberFields'))
      return
    }
    if (energy < 0 || cost < 0) {
      notify('error', t('negativeFields'))
      return
    }
    await addEnergyData({ timestamp: formData.timestamp, area: formData.area, device_name: formData.device_name, energy_kwh: energy, cost, remark: formData.remark })
    notify('success', t('dataSaved'))
    setFormData({ timestamp: new Date().toISOString().slice(0, 16), area: '', device_name: '', energy_kwh: '', cost: '', remark: '' })
  }

  const finishSmartImport = async (content, source = {}) => {
    const converted = convertSmartDataToCsv(content, source)
    setLastConvertedCsv(converted.csv)
    setLastConvertedRows(converted.rows)
    setPendingImport({
      id: Date.now(),
      sourceName: source.fileName || (language === 'zh' ? '粘贴数据' : 'pasted data'),
      createdAt: new Date().toLocaleString(),
      ...converted
    })
    notify('info', language === 'zh' ? `已生成导入预览，请确认字段映射后再导入 ${converted.rows} 条记录` : `Import preview ready. Confirm mapping before importing ${converted.rows} rows.`)
  }

  const confirmPendingImport = async () => {
    if (!pendingImport) return
    if (importMode === 'replace') {
      await clearDemoData()
    }
    const result = await importCSV(pendingImport.csv)
    await fetchEnergyData()
    const batch = {
      id: pendingImport.id,
      time: new Date().toLocaleString(),
      source: pendingImport.sourceName,
      mode: importMode,
      rows: result.successCount,
      errors: result.errorCount + (pendingImport.errors?.length || 0)
    }
    setImportBatches((current) => [batch, ...current].slice(0, 8))
    setApiLogs((current) => [{
      id: Date.now(),
      time: batch.time,
      message: `${pendingImport.sourceName} imported ${result.successCount} records by ${importMode} mode`
    }, ...current].slice(0, 8))
    setPendingImport(null)
    if (result.successCount > 0 && result.errorCount === 0) {
      notify('success', language === 'zh' ? `确认导入完成：${result.successCount} 条记录` : `Import confirmed: ${result.successCount} records`)
    } else if (result.successCount > 0) {
      notify('warning', t('importPartial', { success: result.successCount, error: result.errorCount }))
    } else {
      notify('error', t('importFailed', { message: t('noData') }))
    }
  }

  const cancelPendingImport = () => {
    setPendingImport(null)
    notify('info', language === 'zh' ? '已取消本次导入预览' : 'Import preview cancelled')
  }

  const createApiKey = async () => {
    const key = {
      id: Date.now(),
      name: language === 'zh' ? `新接入密钥 ${apiKeys.length + 1}` : `New API Key ${apiKeys.length + 1}`,
      key: `eo_${Math.random().toString(36).slice(2, 6)}...${Math.random().toString(36).slice(2, 6)}`.toUpperCase(),
      status: 'active',
      lastSync: language === 'zh' ? '尚未同步' : 'Not connected'
    }
    setApiKeys((current) => [key, ...current])
    setApiLogs((current) => [{ id: Date.now(), time: new Date().toLocaleString(), message: `${key.name} created` }, ...current].slice(0, 8))
    notify('success', language === 'zh' ? 'API Key 已创建' : 'API key created')
  }

  const createBackendApiKey = async () => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/api-keys`, {
        name: `Production Gateway ${apiKeys.length + 1}`,
        scopes: ['meter:write', 'sync:read']
      })
      setBackendPanel((current) => ({ ...current, generatedKey: response.data?.rawKey || response.data?.key || '' }))
      notify('success', language === 'zh' ? '后端 API Key 已创建，请复制后保存' : 'Backend API key created. Copy it before leaving this page.')
      await refreshBackendPanel()
    } catch {
      await createApiKey()
    }
  }

  const downloadSystemBackup = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/system/backup`)
      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `energy-orbit-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      notify('success', language === 'zh' ? '系统备份已下载' : 'System backup downloaded')
    } catch (backupError) {
      notify('error', language === 'zh' ? `备份下载失败：${backupError.message}` : `Backup download failed: ${backupError.message}`)
    }
  }

  const testDataSource = (id) => {
    const time = new Date().toLocaleString()
    setDataSources((current) => current.map((source) => source.id === id
      ? { ...source, status: 'online', lastSync: time, records: Math.max(source.records, source.type === 'File' ? energyData.length : source.records + 12) }
      : source))
    const source = dataSources.find((item) => item.id === id)
    setApiLogs((current) => [{
      id: Date.now(),
      time,
      message: `${source?.name || 'Data source'} connection test passed`
    }, ...current].slice(0, 8))
    notify('success', language === 'zh' ? '数据源连接测试通过' : 'Data source connection test passed')
  }

  const handleSmartFileImport = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (loadEvent) => {
      try {
        await finishSmartImport(String(loadEvent.target.result || ''), { fileName: file.name })
      } catch (importError) {
        notify('error', language === 'zh' ? `智能导入失败：${importError.message}` : `Smart import failed: ${importError.message}`)
      } finally {
        event.target.value = ''
      }
    }
    reader.onerror = () => notify('error', t('fileReadError'))
    reader.readAsText(file)
  }

  const handleBillImageImport = async (event) => {
    const files = Array.from(event.target.files || [])
    if (files.length === 0) return

    setBillOcrState({ loading: true, progress: 0, text: '', error: '' })
    setBillImportResult(null)
    try {
      const records = []
      const ocrTexts = []
      const errors = []

      for (const file of files) {
        setBillOcrState((current) => ({
          ...current,
          progress: 0,
          text: `${current.text}${current.text ? '\n\n' : ''}OCR reading ${file.name}...`
        }))
        const text = await recognizeBillImage(file, (progress) => {
          setBillOcrState((current) => ({ ...current, progress }))
        })
        ocrTexts.push(`--- ${file.name} ---\n${text}`)
        try {
          records.push(...convertBillOcrTextToRecords(text, {
            fileName: file.name,
            area: language === 'zh' ? '居民光伏电费账单 OCR' : 'Residential solar electricity bill OCR'
          }))
        } catch (parseError) {
          errors.push({ line: file.name, reasons: [parseError.message] })
        }
      }

      if (records.length === 0) {
        throw new Error(errors[0]?.reasons?.[0] || 'No bill rows detected')
      }

      const csv = recordsToCsv(records)
      setLastConvertedCsv(csv)
      setLastConvertedRows(records.length)

      const sourceName = language === 'zh' ? '批量电费账单图片 OCR' : 'Batch electricity bill image OCR'
      const batchId = Date.now()
      if (importMode === 'replace') {
        await clearDemoData()
      }
      const result = await importCSV(csv)
      await fetchEnergyData()
      const [forecastResponse, alertsResponse, summaryResponse] = await Promise.allSettled([
        axios.get(`${API_BASE_URL}/api/analytics/forecast`, { params: { horizon: 31 } }),
        axios.get(`${API_BASE_URL}/api/alerts`),
        axios.get(`${API_BASE_URL}/api/analytics/summary`)
      ])
      const forecast = forecastResponse.status === 'fulfilled' ? forecastResponse.value.data : null
      const alerts = alertsResponse.status === 'fulfilled' && Array.isArray(alertsResponse.value.data) ? alertsResponse.value.data : []
      const summary = summaryResponse.status === 'fulfilled' ? summaryResponse.value.data : null
      const openAlerts = alerts.filter((alert) => alert.status === 'open')
      const highAlerts = alerts.filter((alert) => alert.severity === 'high')

      setImportBatches((current) => [{
        id: batchId,
        time: new Date().toLocaleString(),
        source: sourceName,
        mode: importMode,
        rows: result.successCount,
        errors: result.errorCount + errors.length
      }, ...current].slice(0, 8))
      setApiLogs((current) => [{
        id: batchId,
        time: new Date().toLocaleString(),
        message: `${sourceName} imported ${result.successCount} rows, forecast generated, alerts checked`
      }, ...current].slice(0, 8))
      setPendingImport(null)
      setBillImportResult({
        id: batchId,
        files: files.length,
        records: records.length,
        imported: result.successCount,
        errors: result.errorCount + errors.length,
        mode: importMode,
        openAlerts: openAlerts.length,
        highAlerts: highAlerts.length,
        forecast,
        alerts: alerts.slice(0, 5),
        summary,
        csv
      })
      setBillOcrState({ loading: false, progress: 100, text: ocrTexts.join('\n\n'), error: '' })
      notify('success', language === 'zh'
        ? `批量图片已自动导入：${result.successCount} 条记录，已完成预测和预警检查`
        : `Batch images imported: ${result.successCount} records. Forecast and alerts checked.`)
    } catch (importError) {
      setBillOcrState((current) => ({ ...current, loading: false, error: importError.message }))
      notify('error', language === 'zh' ? `图片识别失败：${importError.message}` : `Bill image OCR failed: ${importError.message}`)
    } finally {
      event.target.value = ''
    }
  }

  const handleRawSmartImport = async () => {
    try {
      await finishSmartImport(rawImportText, { fileName: language === 'zh' ? '粘贴数据' : 'pasted data' })
      setRawImportText('')
    } catch (importError) {
      notify('error', language === 'zh' ? `智能导入失败：${importError.message}` : `Smart import failed: ${importError.message}`)
    }
  }

  const downloadConvertedCSV = () => {
    if (!lastConvertedCsv) {
      notify('info', language === 'zh' ? '请先完成一次智能导入，再下载转换后的 CSV' : 'Run a smart import first, then download the converted CSV')
      return
    }
    const blob = new Blob([`\ufeff${lastConvertedCsv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'smart-converted-energy-data.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    notify('success', language === 'zh' ? '转换后的 CSV 已下载' : 'Converted CSV downloaded')
  }

  const downloadCSVTemplate = () => {
    const rows = [
      ['时间', '区域', '设备名称', '能耗', '费用', '备注'],
      ['2026-04-21T09:00:00', '一号楼', '空调', '12.5', '8.75', '示例：正常使用'],
      ['2026-04-21T10:00:00', '二号楼', '照明', '5.2', '3.64', '示例：白天照明']
    ]
    const csv = rows
      .map((row) => row.map((field) => `"${String(field).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'energy-import-template.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    notify('success', t('templateDownloaded'))
  }

  const handleDelete = async (id) => {
    const result = await deleteEnergyData(id)
    notify(result.success ? 'success' : 'error', result.success ? t('dataDeleted') : t('importFailed', { message: result.error }))
  }

  const handleLoadDemoData = () => {
    const result = loadDemoData('replace', language)
    notify('success', `${result.count} ${t('records')}`)
  }

  const handleClearAllData = async () => {
    const result = await clearDemoData()
    setLastConvertedCsv('')
    setLastConvertedRows(0)
    setPendingImport(null)
    setRawImportText('')
    await fetchEnergyData()
    notify(
      result.success ? 'success' : 'error',
      result.success
        ? (language === 'zh' ? '已清空当前数据，可以直接导入新数据' : 'Current data cleared. You can import a new dataset now.')
        : t('importFailed', { message: result.error || 'Clear failed' })
    )
  }

  const downloadApiSpec = () => {
    const apiSpec = {
      name: 'Energy Orbit API Demo',
      version: '1.0.0',
      baseUrl: 'https://api.energy-orbit.example/v1',
      authentication: {
        type: 'Bearer token',
        header: 'Authorization: Bearer <YOUR_API_KEY>'
      },
      endpoints: [
        {
          method: 'POST',
          path: '/meter-readings',
          description: 'Push readings from smart meters, BMS, IoT gateways, or third-party platforms.',
          samplePayload: {
            timestamp: '2026-04-23T09:00:00Z',
            site_id: 'north-campus',
            area: 'Building A',
            device_name: 'Main Meter 01',
            energy_kwh: 128.4,
            cost: 83.46,
            source: 'smart_meter'
          }
        },
        {
          method: 'GET',
          path: '/sync-status',
          description: 'Check integration status, last sync time, rejected records, and data quality warnings.'
        }
      ],
      recommendedSync: 'Every 15 minutes for smart meters; hourly for utility portals; daily for finance systems.',
      dataQualityRules: ['timestamp must be valid ISO 8601', 'energy_kwh and cost must be numbers', 'area and device_name are required', 'duplicate timestamp + device records are rejected']
    }
    const blob = new Blob([JSON.stringify(apiSpec, null, 2)], { type: 'application/json;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'energy-orbit-api-demo-spec.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    notify('success', language === 'zh' ? 'API 演示文档已下载' : 'API demo specification downloaded')
  }

  const downloadJson = (filename, payload, successMessage) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    notify('success', successMessage)
  }

  const downloadMonitorReport = () => {
    downloadJson(
      'energy-orbit-detect-report.json',
      {
        module: 'Energy Orbit Detect',
        generated_at: new Date().toISOString(),
        summary: monitorSummary,
        recommended_workflow: [
          'Confirm the top anomaly devices and assign an owner.',
          'Create a follow-up task for repeated after-hours loads.',
          'Review notification thresholds after the next data import.'
        ]
      },
      language === 'zh' ? '检测报告已下载' : 'Detection report downloaded'
    )
  }

  const downloadFinanceModel = () => {
    downloadJson(
      'energy-orbit-finance-model.json',
      {
        module: 'Energy Orbit Finance',
        generated_at: new Date().toISOString(),
        currency: language === 'zh' ? 'CNY demo model' : 'Demo currency model',
        assumptions: {
          recoverable_anomaly_cost_rate: '42%',
          baseline_monthly_saving_rate: '11%',
          sample_implementation_budget: financeSummary.investment
        },
        summary: financeSummary
      },
      language === 'zh' ? '财务测算模型已下载' : 'Finance model downloaded'
    )
  }

  const handleModuleAction = (module) => {
    setSelectedModule(module.id)
    window.setTimeout(() => {
      moduleWorkbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
    if (module.action === 'monitor') {
      notify('info', language === 'zh' ? '已打开检测模块，可查看告警概览并下载检测报告' : 'Detect module opened with alert overview and report export')
      return
    }
    if (module.action === 'finance') {
      notify('info', language === 'zh' ? '已打开金融模块，可查看节省测算并下载财务模型' : 'Finance module opened with savings model and export')
      return
    }
    if (module.action === 'upload') {
      fileInputRef.current?.click()
      return
    }
    if (module.action === 'reports') {
      window.location.assign('/reports')
      return
    }
    if (module.action === 'api') {
      downloadApiSpec()
      return
    }
    notify('info', language === 'zh' ? '该模块已加入产品展示，可在后续版本接入真实接口。' : 'This module is part of the product demo and can be connected to real integrations later.')
  }

  const handleModuleSelect = (moduleId) => {
    setSelectedModule(moduleId)
    if (['monitor', 'api', 'finance'].includes(moduleId)) {
      window.setTimeout(() => {
        moduleWorkbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 80)
    }
  }

  const actions = (
    <>
      <button type="button" style={buttonStyles.outline} onClick={fetchEnergyData} disabled={isLoading}>
        {isLoading ? t('refreshing') : t('refresh')}
      </button>
      <button type="button" style={buttonStyles.secondary} onClick={() => fileInputRef.current?.click()}>
        {t('uploadSpreadsheet')}
      </button>
      <button type="button" style={buttonStyles.outline} onClick={downloadCSVTemplate}>
        {t('downloadTemplate')}
      </button>
      <button type="button" style={buttonStyles.outline} onClick={exportCSV}>
        {t('exportCSV')}
      </button>
    </>
  )

  return (
    <AppShell title={t('dataManagement')} subtitle={t('dataManagementSubtitle')} actions={actions}>
      {notification && <Notification type={notification.type} message={notification.message} onClose={() => setNotification(null)} />}
      <RecordDetailModal record={selectedRecord} isAnomaly={isAnomaly} onClose={() => setSelectedRecord(null)} onDelete={handleDelete} t={t} formatEnergy={formatEnergy} formatCost={formatCost} formatDateTime={formatDateTime} />
      {error && <div style={{ ...cardStyle, marginBottom: '20px', color: colors.error }}>{error}</div>}
      {isLoading && <Loading text={t('loading')} fullScreen={false} />}
      <input ref={fileInputRef} type="file" accept=".csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,application/json,text/plain" onChange={handleSmartFileImport} style={{ display: 'none' }} />
      <input ref={billImageInputRef} type="file" accept="image/*" multiple onChange={handleBillImageImport} style={{ display: 'none' }} />

      <ModuleSelector
        copy={{ ...moduleCopy[language], ...moduleCopyClean[language] }}
        selectedModule={selectedModule}
        onSelect={handleModuleSelect}
        onAction={handleModuleAction}
      />

      <div ref={moduleWorkbenchRef} className="module-workbench-anchor">
        {selectedModule === 'monitor' && (
          <MonitorDemoPanel
            language={language}
            summary={monitorSummary}
            formatDateTime={formatDateTime}
            formatEnergy={formatEnergy}
            onDownload={downloadMonitorReport}
            onOpenAlerts={() => window.location.assign('/alerts')}
          />
        )}

        {selectedModule === 'api' && (
          <ApiDemoPanel language={language} onDownload={downloadApiSpec} />
        )}

        {selectedModule === 'finance' && (
          <FinanceDemoPanel
            language={language}
            summary={financeSummary}
            formatCost={formatCost}
            onDownload={downloadFinanceModel}
            onExport={exportCSV}
            onLoadDemo={handleLoadDemoData}
          />
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(180px, 1fr))', gap: '18px', marginBottom: '22px' }}>
        <StatTile label={t('totalRecords')} value={energyData.length} accent="cyan" />
        <StatTile label={t('anomalyRecords')} value={anomalyCount} danger={anomalyCount > 0} accent="red" />
        <StatTile label={t('latestUpload')} value={lastUploadTime} compact accent="blue" />
        <StatTile label={t('areas')} value={areas.length} accent="green" />
      </div>

      <section style={{ ...cardStyle, marginBottom: '22px', display: 'grid', gridTemplateColumns: 'minmax(280px, 0.9fr) minmax(0, 1.2fr)', gap: '24px', background: 'linear-gradient(135deg, rgba(13,38,51,0.78), rgba(7,21,30,0.62))' }}>
        <div className="tech-data-hero" style={{ padding: '24px', borderRadius: '22px', background: `radial-gradient(circle at 82% 18%, rgba(81,240,207,0.22), transparent 16rem), radial-gradient(circle at 18% 100%, rgba(103,183,255,0.18), transparent 14rem), linear-gradient(135deg, ${colors.primaryDark}, #092534 64%, #051019)`, color: colors.white, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '260px', border: '1px solid rgba(141,232,255,0.18)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 70px rgba(0,0,0,0.28)' }}>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <span style={{ display: 'inline-flex', padding: '5px 10px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,0.12)', fontSize: '12px', fontWeight: 900 }}>
              {t('dataIntake')}
            </span>
            <h2 style={{ fontSize: '30px', margin: '16px 0 10px', letterSpacing: '-0.05em' }}>
              {language === 'zh' ? '智能导入：数据会自动转换成 CSV' : 'Smart import: data is converted to CSV automatically'}
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.72)', lineHeight: 1.6, margin: 0 }}>
              {language === 'zh'
                ? '支持 CSV、TSV、JSON、TXT 和直接粘贴表格文本。系统会自动识别时间、区域、设备、能耗、费用字段，再进入原来的分析、告警、设备和报表流程。'
                : 'Supports CSV, TSV, JSON, TXT, and pasted table text. The system detects timestamp, area, device, energy, and cost fields, then sends them through the existing analytics, alerts, devices, and reports workflow.'}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(90px, 1fr))', gap: '8px', marginTop: '16px' }}>
              {[
                language === 'zh' ? '上传或粘贴' : 'Upload or paste',
                language === 'zh' ? '自动转 CSV' : 'Auto CSV conversion',
                language === 'zh' ? '进入全部分析' : 'Run all analysis'
              ].map((step, index) => (
                <span key={step} style={{ padding: '11px', borderRadius: '14px', backgroundColor: 'rgba(141,232,255,0.1)', border: '1px solid rgba(141,232,255,0.13)', fontSize: '12px', fontWeight: 900 }}>
                  {index + 1}. {step}
                </span>
              ))}
            </div>
            <p style={{ color: 'rgba(255,255,255,0.68)', lineHeight: 1.55, margin: '14px 0 0', fontSize: '12px' }}>
              {language === 'zh'
                ? '可识别字段别名：timestamp/time/measured_on、area/site、device/meter、energy/kWh、cost/fee、remark/note。太阳能 PVDAQ 原始数据会自动按小时聚合。'
                : 'Recognized aliases: timestamp/time/measured_on, area/site, device/meter, energy/kWh, cost/fee, remark/note. Raw solar PVDAQ data is automatically aggregated hourly.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '20px', position: 'relative', zIndex: 1 }}>
            <button type="button" style={{ ...buttonStyles.secondary, backgroundColor: colors.white, color: colors.primary, borderColor: colors.white }} onClick={downloadCSVTemplate}>
              {t('downloadTemplate')}
            </button>
            <button type="button" style={{ ...buttonStyles.secondary, backgroundColor: colors.white, color: colors.primary, borderColor: colors.white }} onClick={() => fileInputRef.current?.click()}>
              {language === 'zh' ? '上传并自动转换' : 'Upload and convert'}
            </button>
            <button type="button" style={{ ...buttonStyles.secondary, backgroundColor: '#8de8ff', color: '#041018', borderColor: '#8de8ff' }} onClick={() => billImageInputRef.current?.click()} disabled={billOcrState.loading}>
              {billOcrState.loading
                ? (language === 'zh' ? `图片识别中 ${billOcrState.progress}%` : `OCR reading ${billOcrState.progress}%`)
                : (language === 'zh' ? '上传账单图片转 CSV' : 'Bill image to CSV')}
            </button>
            <button type="button" style={{ ...buttonStyles.outline, backgroundColor: 'rgba(255,255,255,0.08)', color: colors.white, borderColor: 'rgba(255,255,255,0.22)' }} onClick={downloadConvertedCSV}>
              {language === 'zh' ? `下载转换 CSV${lastConvertedRows ? ` (${lastConvertedRows})` : ''}` : `Download converted CSV${lastConvertedRows ? ` (${lastConvertedRows})` : ''}`}
            </button>
            <button type="button" style={{ ...buttonStyles.outline, backgroundColor: 'rgba(255,255,255,0.08)', color: colors.white, borderColor: 'rgba(255,255,255,0.22)' }} onClick={handleLoadDemoData}>
              {t('loadDemoData')}
            </button>
            <button type="button" style={{ ...buttonStyles.danger, backgroundColor: 'rgba(255,92,92,0.14)', color: colors.white, borderColor: 'rgba(255,160,160,0.34)' }} onClick={handleClearAllData} disabled={energyData.length === 0}>
              {language === 'zh' ? '清空后重新导入' : 'Clear for new import'}
            </button>
          </div>
          {(billOcrState.loading || billOcrState.text || billOcrState.error) && (
            <div style={{ marginTop: '14px', padding: '14px', borderRadius: '16px', background: 'rgba(3,13,20,0.52)', border: '1px solid rgba(141,232,255,0.18)', position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '10px', color: colors.white, fontSize: '13px', fontWeight: 900 }}>
                <span>{language === 'zh' ? '账单图片识别状态' : 'Bill image OCR status'}</span>
                <span>{billOcrState.loading ? `${billOcrState.progress}%` : (billOcrState.error ? 'Error' : 'Ready')}</span>
              </div>
              <div style={{ height: '8px', borderRadius: '999px', overflow: 'hidden', background: 'rgba(255,255,255,0.08)', marginBottom: '10px' }}>
                <div style={{ width: `${billOcrState.progress || (billOcrState.text ? 100 : 0)}%`, height: '100%', background: 'linear-gradient(90deg, #51f0cf, #8de8ff)', transition: 'width 0.2s ease' }} />
              </div>
              {billOcrState.error && <p style={{ color: colors.error, margin: '0 0 8px', fontWeight: 800 }}>{billOcrState.error}</p>}
              {billOcrState.text && (
                <details style={{ color: 'rgba(255,255,255,0.72)', fontSize: '12px' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 900, color: colors.white }}>
                    {language === 'zh' ? '查看 OCR 原始文字' : 'View raw OCR text'}
                  </summary>
                  <pre style={{ whiteSpace: 'pre-wrap', marginTop: '10px', maxHeight: '180px', overflow: 'auto', lineHeight: 1.5 }}>{billOcrState.text}</pre>
                </details>
              )}
            </div>
          )}
          {billImportResult && (
            <div style={{ marginTop: '14px', padding: '16px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(81,240,207,0.16), rgba(141,232,255,0.08))', border: '1px solid rgba(141,232,255,0.24)', position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start', marginBottom: '12px' }}>
                <div>
                  <strong style={{ display: 'block', color: colors.white, fontSize: '16px' }}>
                    {language === 'zh' ? '批量图片已完成自动导入、预测和预警' : 'Batch image import, forecast, and alerts completed'}
                  </strong>
                  <span style={{ color: 'rgba(255,255,255,0.66)', fontSize: '12px' }}>
                    {language === 'zh' ? `${billImportResult.files} 张图片，${billImportResult.imported} 条记录，${billImportResult.errors} 条错误` : `${billImportResult.files} images, ${billImportResult.imported} records, ${billImportResult.errors} errors`}
                  </span>
                </div>
                <button type="button" style={{ ...buttonStyles.outline, padding: '9px 12px', backgroundColor: 'rgba(255,255,255,0.08)', color: colors.white, borderColor: 'rgba(255,255,255,0.22)' }} onClick={downloadConvertedCSV}>
                  {language === 'zh' ? '下载本次 CSV' : 'Download CSV'}
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(110px, 1fr))', gap: '10px' }}>
                {[
                  { label: language === 'zh' ? '导入记录' : 'Imported', value: billImportResult.imported },
                  { label: language === 'zh' ? '开放告警' : 'Open alerts', value: billImportResult.openAlerts },
                  { label: language === 'zh' ? '高风险告警' : 'High alerts', value: billImportResult.highAlerts },
                  { label: language === 'zh' ? '预测可信度' : 'Forecast confidence', value: billImportResult.forecast?.confidence || '-' }
                ].map((item) => (
                  <div key={item.label} style={{ padding: '12px', borderRadius: '14px', background: 'rgba(3,13,20,0.42)', border: '1px solid rgba(141,232,255,0.14)' }}>
                    <span style={{ display: 'block', color: 'rgba(255,255,255,0.62)', fontSize: '11px', fontWeight: 900 }}>{item.label}</span>
                    <strong style={{ color: colors.white, fontSize: '20px' }}>{item.value}</strong>
                  </div>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '10px', marginTop: '10px' }}>
                <div style={{ padding: '12px', borderRadius: '14px', background: 'rgba(3,13,20,0.34)', color: 'rgba(255,255,255,0.72)' }}>
                  <b style={{ color: colors.white }}>{language === 'zh' ? '预测结果' : 'Forecast result'}</b>
                  <p style={{ margin: '8px 0 0', fontSize: '12px', lineHeight: 1.6 }}>
                    {language === 'zh'
                      ? `未来周期预测能耗 ${billImportResult.forecast?.projected_energy_kwh ?? '-'} kWh，预测费用 ${billImportResult.forecast?.projected_cost ?? '-'}，风险等级 ${billImportResult.forecast?.risk_level || '-'}。`
                      : `Projected energy ${billImportResult.forecast?.projected_energy_kwh ?? '-'} kWh, projected cost ${billImportResult.forecast?.projected_cost ?? '-'}, risk ${billImportResult.forecast?.risk_level || '-'}.`}
                  </p>
                </div>
                <div style={{ padding: '12px', borderRadius: '14px', background: 'rgba(3,13,20,0.34)', color: 'rgba(255,255,255,0.72)' }}>
                  <b style={{ color: colors.white }}>{language === 'zh' ? '预警检查' : 'Alert check'}</b>
                  <p style={{ margin: '8px 0 0', fontSize: '12px', lineHeight: 1.6 }}>
                    {billImportResult.alerts.length > 0
                      ? billImportResult.alerts.slice(0, 2).map((alert) => `${alert.device_name || alert.device}: ${alert.severity || alert.status}`).join(' / ')
                      : (language === 'zh' ? '本批次未触发高风险异常，系统已完成检查。' : 'No high-risk anomaly triggered in this batch.')}
                  </p>
                </div>
              </div>
            </div>
          )}
          <div style={{ display: 'grid', gap: '10px', marginTop: '18px', position: 'relative', zIndex: 1 }}>
            <textarea
              value={rawImportText}
              onChange={(event) => setRawImportText(event.target.value)}
              placeholder={language === 'zh' ? '也可以直接把 JSON / 表格文本 / 太阳能监测原始数据粘贴到这里，系统会自动转换成 CSV 并导入。' : 'Paste JSON / table text / raw solar monitoring data here. The system will convert it into CSV and import it.'}
              rows={5}
              style={{ ...inputStyle, minHeight: '126px', resize: 'vertical', backgroundColor: 'rgba(3,13,20,0.52)', color: colors.white, borderColor: 'rgba(141,232,255,0.2)' }}
            />
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" style={{ ...buttonStyles.secondary, backgroundColor: colors.white, color: colors.primary, borderColor: colors.white }} onClick={handleRawSmartImport} disabled={!rawImportText.trim()}>
                {language === 'zh' ? '粘贴数据并智能导入' : 'Smart import pasted data'}
              </button>
              <button type="button" style={{ ...buttonStyles.outline, backgroundColor: 'rgba(255,255,255,0.08)', color: colors.white, borderColor: 'rgba(255,255,255,0.22)' }} onClick={() => setRawImportText('')} disabled={!rawImportText}>
                {language === 'zh' ? '清空粘贴区' : 'Clear paste box'}
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: '12px', padding: '4px', borderRadius: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <h2 style={{ ...headingStyles.h2, marginBottom: 0 }}>{t('addData')}</h2>
            <span style={badgeStyles.info}>{t('manualEntry')}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(180px, 1fr))', gap: '12px', padding: '16px', borderRadius: '18px', background: 'rgba(3,13,20,0.28)', border: '1px solid rgba(141,232,255,0.1)' }}>
            <Field label={`${t('timestamp')} *`} type="datetime-local" name="timestamp" value={formData.timestamp} onChange={handleInputChange} required />
            <Field label={`${t('area')} *`} name="area" value={formData.area} onChange={handleInputChange} required />
            <Field label={`${t('deviceName')} *`} name="device_name" value={formData.device_name} onChange={handleInputChange} required />
            <Field label={`${t('energyKwh')} *`} type="number" name="energy_kwh" value={formData.energy_kwh} onChange={handleInputChange} min="0" step="0.01" required />
            <Field label={`${t('cost')} *`} type="number" name="cost" value={formData.cost} onChange={handleInputChange} min="0" step="0.01" required />
            <Field label={t('remark')} name="remark" value={formData.remark} onChange={handleInputChange} />
          </div>
          <button type="submit" style={buttonStyles.primary}>{t('submit')}</button>
        </form>
      </section>

      <ProfessionalImportPanel
        language={language}
        pendingImport={pendingImport}
        importMode={importMode}
        setImportMode={setImportMode}
        onConfirm={confirmPendingImport}
        onCancel={cancelPendingImport}
        importBatches={importBatches}
        apiKeys={apiKeys}
        apiLogs={apiLogs}
        onCreateApiKey={createBackendApiKey}
      />

      <RealtimeCablePanel
        language={language}
        connector={realtimeConnector}
        onConnect={connectRealtimeCable}
        onDisconnect={disconnectRealtimeCable}
        onSimulate={simulateRealtimeCableUpload}
      />

      <RealDeviceReadinessPanel
        language={language}
        panel={backendPanel}
        onRefresh={refreshBackendPanel}
      />

      <ProductionBackendPanel
        language={language}
        panel={backendPanel}
        onRefresh={refreshBackendPanel}
        onCreateApiKey={createBackendApiKey}
        onBackup={downloadSystemBackup}
      />

      <DataSourceManager
        language={language}
        sources={dataSources}
        apiLogs={apiLogs}
        onTest={testDataSource}
      />

      <section style={{ ...cardStyle, marginBottom: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ ...headingStyles.h2, marginBottom: '4px' }}>{t('recordsTitle')}</h2>
            <p style={{ margin: 0, color: colors.gray, fontSize: '13px' }}>{filteredData.length} {t('matchingRecords')}</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" style={buttonStyles.outline} onClick={resetFilters}>{t('resetFilters')}</button>
            <button type="button" style={buttonStyles.danger} onClick={handleClearAllData} disabled={energyData.length === 0}>{t('clearData')}</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr repeat(3, minmax(150px, 0.7fr))', gap: '12px', marginBottom: '16px' }}>
          <input type="search" name="search" value={filters.search} onChange={updateFilter} style={inputStyle} placeholder={t('searchPlaceholder')} />
          <select name="area" value={filters.area} onChange={updateFilter} style={inputStyle}>
            <option value="">{t('allAreas')}</option>
            {areas.map((area) => <option key={area} value={area}>{area}</option>)}
          </select>
          <input type="date" name="startDate" value={filters.startDate} onChange={updateFilter} style={inputStyle} aria-label={t('startDate')} />
          <input type="date" name="endDate" value={filters.endDate} onChange={updateFilter} style={inputStyle} aria-label={t('endDate')} />
        </div>

        {filteredData.length > 0 ? (
          <div style={{ overflow: 'auto', maxHeight: '560px', border: `1px solid ${colors.borderColor}`, borderRadius: '18px', background: 'rgba(3,13,20,0.28)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)' }}>
            <table style={tableStyle}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                <tr>
                  <th style={tableHeaderStyle}>{t('timestamp')}</th>
                  <th style={tableHeaderStyle}>{t('area')}</th>
                  <th style={tableHeaderStyle}>{t('energyKwh')}</th>
                  <th style={tableHeaderStyle}>{t('status')}</th>
                  <th style={tableHeaderStyle}>{t('remark')}</th>
                  <th style={tableHeaderStyle}>{t('actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((item) => {
                  const anomaly = isAnomaly(item)
                  return (
                    <tr key={item.id} style={{ backgroundColor: anomaly ? 'rgba(255, 92, 122, 0.12)' : 'rgba(7, 23, 33, 0.42)' }}>
                      <td style={tableCellStyle}>
                        <div style={{ fontWeight: 800, color: colors.dark }}>{formatDate(item.timestamp)}</div>
                        <div style={{ color: colors.gray, fontSize: '12px' }}>{formatTime(item.timestamp)}</div>
                      </td>
                      <td style={tableCellStyle}>
                        <strong>{item.area}</strong>
                        <div style={{ color: colors.gray, fontSize: '12px' }}>{item.device_name}</div>
                      </td>
                      <td style={tableCellStyle}>
                        <strong>{formatEnergy(item.energy_kwh)}</strong>
                        <div style={{ color: colors.gray, fontSize: '12px' }}>{formatCost(item.cost)}</div>
                      </td>
                      <td style={tableCellStyle}>
                        <span style={anomaly ? badgeStyles.error : badgeStyles.success}>{anomaly ? t('anomaly') : t('normal')}</span>
                      </td>
                      <td style={{ ...tableCellStyle, maxWidth: '260px' }}>{item.remark || '-'}</td>
                      <td style={tableCellStyle}>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button type="button" style={{ ...buttonStyles.outline, ...buttonStyles.small }} onClick={() => setSelectedRecord(item)}>{t('view')}</button>
                          <button type="button" style={{ ...buttonStyles.danger, ...buttonStyles.small }} onClick={() => handleDelete(item.id)}>{t('delete')}</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={t('noMatchingRecords')} description={t('noMatchingDescription')} actionLabel={t('uploadSpreadsheet')} onAction={() => fileInputRef.current?.click()} secondaryActionLabel={t('resetFilters')} onSecondaryAction={resetFilters} />
        )}
      </section>
    </AppShell>
  )
}

const Field = ({ label, ...props }) => (
  <label style={labelStyle}>
    {label}
    <input {...props} style={inputStyle} />
  </label>
)

const ModuleSelector = ({ copy, selectedModule, onSelect, onAction }) => {
  const primaryModules = copy.modules.slice(0, 4)
  const secondaryModules = copy.modules.slice(4)

  return (
    <section className="module-selector-panel">
      <div className="module-selector-header">
        <div>
          <span className="eyebrow-pill">{copy.recommended}</span>
          <h2>{copy.title}</h2>
          <p>{copy.subtitle}</p>
        </div>
      </div>

      <div className="module-card-grid">
        {primaryModules.map((module) => (
          <ModuleCard
            key={module.id}
            module={module}
            copy={copy}
            selected={selectedModule === module.id}
            onSelect={onSelect}
            onAction={onAction}
          />
        ))}
      </div>

      <div className="module-card-grid compact">
        {secondaryModules.map((module) => (
          <ModuleCard
            key={module.id}
            module={module}
            copy={copy}
            selected={selectedModule === module.id}
            onSelect={onSelect}
            onAction={onAction}
            compact
          />
        ))}
      </div>
    </section>
  )
}

const ModuleCard = ({ module, copy, selected, onSelect, onAction, compact = false }) => (
  <article className={selected ? 'module-option-card selected' : 'module-option-card'} onClick={() => onSelect(module.id)}>
    {module.recommended && <span className="module-recommend-badge">{copy.recommended}</span>}
    <div className="module-icon">{module.icon}</div>
    <h3>{module.title}</h3>
    <p>{module.description}</p>
    <div className="module-included">{copy.included}</div>
    <ul>
      {module.features.map((feature) => (
        <li key={feature}>{feature}</li>
      ))}
    </ul>
    {!compact && (
      <button type="button" className={module.action ? 'module-action primary' : 'module-action'} onClick={(event) => { event.stopPropagation(); onAction(module) }}>
        {module.action ? copy.activate : copy.contact}
        <span>→</span>
      </button>
    )}
    {compact && (
      <button type="button" className="module-action" onClick={(event) => { event.stopPropagation(); onAction(module) }}>
        {module.action ? copy.activate : copy.comingSoon}
        <span>→</span>
      </button>
    )}
  </article>
)

const ProfessionalImportPanel = ({
  language,
  pendingImport,
  importMode,
  setImportMode,
  onConfirm,
  onCancel,
  importBatches,
  apiKeys,
  apiLogs,
  onCreateApiKey
}) => {
  const text = language === 'zh'
    ? {
        title: '专业数据接入工作台',
        subtitle: '上传后先预览、确认字段映射和导入模式，再进入系统分析流程。',
        preview: '导入前预览',
        noPreview: '上传或粘贴数据后，这里会显示预览表格、字段映射和错误行提示。',
        mapping: '字段映射确认',
        errors: '错误行提示',
        batches: '导入批次记录',
        mode: '导入模式',
        append: '追加到当前数据',
        replace: '覆盖当前数据',
        confirm: '确认导入',
        cancel: '取消预览',
        apiTitle: 'API Key 管理',
        createKey: '生成 API Key',
        logs: '接入状态日志',
        source: '来源',
        rows: '记录数',
        errorCount: '错误',
        none: '暂无',
        sourceRows: '原始行数'
      }
    : {
        title: 'Professional Data Intake Desk',
        subtitle: 'Preview uploads, confirm field mapping and import mode, then send records into analytics.',
        preview: 'Pre-import preview',
        noPreview: 'Upload or paste data to preview rows, field mapping, and error hints here.',
        mapping: 'Field mapping confirmation',
        errors: 'Error row hints',
        batches: 'Import batch history',
        mode: 'Import mode',
        append: 'Append to current data',
        replace: 'Replace current data',
        confirm: 'Confirm import',
        cancel: 'Cancel preview',
        apiTitle: 'API Key management',
        createKey: 'Generate API key',
        logs: 'Integration status log',
        source: 'Source',
        rows: 'Rows',
        errorCount: 'Errors',
        none: 'None',
        sourceRows: 'Source rows'
      }

  return (
    <section className="professional-import-panel">
      <div className="professional-import-head">
        <div>
          <span className="eyebrow-pill">{language === 'zh' ? '企业级接入' : 'Enterprise intake'}</span>
          <h2>{text.title}</h2>
          <p>{text.subtitle}</p>
        </div>
        <div className="import-mode-card">
          <strong>{text.mode}</strong>
          <label><input type="radio" name="importMode" checked={importMode === 'append'} onChange={() => setImportMode('append')} /> {text.append}</label>
          <label><input type="radio" name="importMode" checked={importMode === 'replace'} onChange={() => setImportMode('replace')} /> {text.replace}</label>
        </div>
      </div>

      <div className="professional-import-grid">
        <article className="import-preview-card">
          <h3>{text.preview}</h3>
          {pendingImport ? (
            <>
              <div className="import-preview-summary">
                <span>{text.source}: <b>{pendingImport.sourceName}</b></span>
                <span>{text.sourceRows}: <b>{pendingImport.sourceRows}</b></span>
                <span>{text.rows}: <b>{pendingImport.rows}</b></span>
              </div>
              <div className="import-preview-table">
                <table>
                  <thead>
                    <tr>{canonicalHeaders.map((header) => <th key={header}>{header}</th>)}</tr>
                  </thead>
                  <tbody>
                    {pendingImport.records.slice(0, 5).map((record, index) => (
                      <tr key={`${record.timestamp}-${index}`}>
                        {canonicalHeaders.map((header) => <td key={header}>{record[header]}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="import-confirm-row">
                <button type="button" onClick={onConfirm}>{text.confirm}</button>
                <button type="button" onClick={onCancel}>{text.cancel}</button>
              </div>
            </>
          ) : (
            <p>{text.noPreview}</p>
          )}
        </article>

        <article className="mapping-card">
          <h3>{text.mapping}</h3>
          <div className="mapping-list">
            {canonicalHeaders.map((field) => (
              <div key={field}>
                <span>{field}</span>
                <strong>{pendingImport?.fieldMap?.[field] || '-'}</strong>
              </div>
            ))}
          </div>
          <h3>{text.errors}</h3>
          <div className="error-list">
            {pendingImport?.errors?.length ? pendingImport.errors.map((error, index) => (
              <div key={`${error.line}-${index}`}>{language === 'zh' ? '行' : 'Line'} {error.line}: {error.reasons.join(', ')}</div>
            )) : <div>{text.none}</div>}
          </div>
        </article>
      </div>

      <div className="professional-import-grid lower">
        <article className="batch-card">
          <h3>{text.batches}</h3>
          <div className="batch-list">
            {importBatches.length > 0 ? importBatches.map((batch) => (
              <div key={batch.id}>
                <strong>{batch.source}</strong>
                <span>{batch.time} · {batch.mode} · {batch.rows} {text.rows} · {batch.errors} {text.errorCount}</span>
              </div>
            )) : <p>{text.none}</p>}
          </div>
        </article>

        <article className="api-key-card">
          <div className="api-key-head">
            <h3>{text.apiTitle}</h3>
            <button type="button" onClick={onCreateApiKey}>{text.createKey}</button>
          </div>
          <div className="api-key-list">
            {apiKeys.map((item) => (
              <div key={item.id}>
                <strong>{item.name}</strong>
                <code>{item.key}</code>
                <span>{item.status} · {item.lastSync}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="api-log-card">
          <h3>{text.logs}</h3>
          <div className="api-log-list">
            {apiLogs.map((log) => (
              <div key={log.id}>
                <time>{log.time}</time>
                <span>{log.message}</span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  )
}

const ProductionBackendPanel = ({ language, panel, onRefresh, onCreateApiKey, onBackup }) => {
  const text = language === 'zh'
    ? {
        eyebrow: '生产级后端能力',
        title: '数据库、权限、API Key 与操作留痕',
        subtitle: '这里展示系统已经具备从演示工具升级到企业管理平台所需的基础结构：正式数据库结构、会话权限、强校验导入、API Key 鉴权和审计日志。',
        refresh: '刷新状态',
        createKey: '创建 API Key',
        dbMode: '数据库模式',
        schema: '生产结构',
        sessions: '登录会话',
        keys: 'API Key',
        batches: '导入批次',
        logs: '操作日志',
        newKey: '新 Key 仅显示一次',
        noRows: '暂无记录，导入数据或创建 API Key 后会自动出现。',
        latestBatches: '最近导入批次',
        latestLogs: '最近操作日志',
        keyList: 'API Key 管理'
      }
    : {
        eyebrow: 'Production backend capability',
        title: 'Database, permissions, API keys, and audit trail',
        subtitle: 'This panel makes the enterprise upgrades visible: production schema, session permissions, strict imports, API key authentication, and operation logs.',
        refresh: 'Refresh status',
        createKey: 'Create API key',
        dbMode: 'Database mode',
        schema: 'Production schema',
        sessions: 'Sessions',
        keys: 'API keys',
        batches: 'Import batches',
        logs: 'Audit logs',
        newKey: 'New key, shown once',
        noRows: 'No records yet. Import data or create an API key to populate this list.',
        latestBatches: 'Latest import batches',
        latestLogs: 'Latest audit logs',
        keyList: 'API key management'
      }

  const counts = panel.info?.counts || {}
  const health = panel.health || {}
  const queue = panel.queue || health.queue || {}
  const operations = panel.operations || {}
  const opsText = language === 'zh'
    ? {
        backup: '下载系统备份',
        health: '系统健康',
        queue: '接入队列',
        syncLogs: '同步日志',
        runbook: '运维手册'
      }
    : {
        backup: 'Download backup',
        health: 'System health',
        queue: 'Ingestion queue',
        syncLogs: 'Sync logs',
        runbook: 'Runbook'
      }
  const capabilities = panel.info?.capabilities || []
  const statItems = [
    { label: opsText.health, value: health.healthScore !== undefined ? `${health.healthScore}%` : '-' },
    { label: text.dbMode, value: panel.info?.database_mode || 'json-fallback' },
    { label: text.schema, value: panel.info?.production_schema || 'prisma/schema.prisma' },
    { label: text.sessions, value: counts.sessions || 0 },
    { label: text.keys, value: counts.apiKeys || panel.apiKeys.length || 0 },
    { label: text.batches, value: counts.importBatches || panel.importBatches.length || 0 },
    { label: text.logs, value: counts.auditLogs || panel.auditLogs.length || 0 },
    { label: opsText.queue, value: queue.total || counts.ingestionQueue || 0 },
    { label: opsText.syncLogs, value: health.counts?.syncLogs || counts.syncLogs || 0 }
  ]

  return (
    <section className="production-backend-panel">
      <div className="professional-import-head">
        <div>
          <span className="eyebrow-pill">{text.eyebrow}</span>
          <h2>{text.title}</h2>
          <p>{text.subtitle}</p>
        </div>
        <div className="production-backend-actions">
          <button type="button" onClick={onRefresh}>{panel.loading ? 'Loading...' : text.refresh}</button>
          <button type="button" onClick={onCreateApiKey}>{text.createKey}</button>
          <button type="button" onClick={onBackup}>{opsText.backup}</button>
        </div>
      </div>

      {panel.error && <p className="production-backend-warning">{panel.error}</p>}
      {panel.generatedKey && (
        <div className="production-generated-key">
          <span>{text.newKey}</span>
          <code>{panel.generatedKey}</code>
        </div>
      )}

      <div className="production-backend-stats">
        {statItems.map((item) => (
          <div key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>

      <div className="production-capability-row">
        {capabilities.map((item) => <span key={item}>{item}</span>)}
      </div>

      <div className="production-backend-grid">
        <BackendListCard
          title={opsText.health}
          empty={text.noRows}
          rows={(health.checklist || []).map((item) => ({
            id: item.id,
            title: item.title,
            meta: `${item.status} · ${item.detail}`,
            time: health.generatedAt
          }))}
        />
        <BackendListCard
          title={opsText.runbook}
          empty={text.noRows}
          rows={(operations.monitoring || []).slice(0, 5).map((item, index) => ({
            id: `runbook-${index}`,
            title: item,
            meta: (operations.backupPolicy || [])[index] || 'Operational checklist item',
            time: operations.generatedAt
          }))}
        />
        <BackendListCard
          title={opsText.queue}
          empty={text.noRows}
          rows={(queue.latest || []).slice(0, 5).map((job) => ({
            id: job.id,
            title: `${job.type} · ${job.source}`,
            meta: `${job.status} · ${job.acceptedCount || 0} accepted · ${job.rejectedCount || 0} rejected`,
            time: job.completedAt || job.createdAt
          }))}
        />
      </div>

      <div className="production-backend-grid">
        <BackendListCard
          title={text.latestBatches}
          empty={text.noRows}
          rows={panel.importBatches.slice(0, 5).map((batch) => ({
            id: batch.id,
            title: batch.sourceName || batch.source || 'Import batch',
            meta: `${batch.mode || 'append'} · ${batch.acceptedRows ?? batch.importedRows ?? batch.rows ?? 0} accepted · ${batch.rejectedRows ?? batch.errors ?? 0} rejected`,
            time: batch.createdAt || batch.time
          }))}
        />
        <BackendListCard
          title={text.keyList}
          empty={text.noRows}
          rows={panel.apiKeys.slice(0, 5).map((key) => ({
            id: key.id,
            title: key.name,
            meta: `${key.status} · ${key.keyPreview || key.prefix || 'stored securely'}`,
            time: key.lastUsedAt || key.createdAt
          }))}
        />
        <BackendListCard
          title={text.latestLogs}
          empty={text.noRows}
          rows={panel.auditLogs.slice(0, 6).map((log) => ({
            id: log.id,
            title: log.action,
            meta: log.detail || 'operation recorded',
            time: log.createdAt
          }))}
        />
      </div>
    </section>
  )
}

const BackendListCard = ({ title, rows, empty }) => (
  <article className="production-list-card">
    <h3>{title}</h3>
    {rows.length === 0 ? <p>{empty}</p> : rows.map((row) => (
      <div key={row.id || `${row.title}-${row.time}`}>
        <strong>{row.title}</strong>
        <span>{row.meta}</span>
        <em>{row.time || '-'}</em>
      </div>
    ))}
  </article>
)

const RealtimeCablePanel = ({ language, connector, onConnect, onDisconnect, onSimulate }) => {
  const text = language === 'zh'
    ? {
        eyebrow: '实时线下接入',
        title: '插线后自动上传现场数据',
        subtitle: '适合 USB 转串口电表、PLC 网关、BMS 网关或现场采集盒。设备持续输出 JSON/CSV 数据行，系统会自动解析并上传到后台分析、告警、报表和预测流程。',
        connect: '连接 USB/串口设备',
        disconnect: '断开连接',
        simulate: '模拟实时上传',
        status: '连接状态',
        accepted: '已上传',
        rejected: '异常行',
        connectedAt: '连接时间',
        lastLine: '最后一行数据',
        protocol: '设备输出格式',
        unsupported: '当前浏览器不支持直接读取 USB/串口，请使用 Chrome 或 Edge，或让网关直接调用 API 上传。',
        emptyLog: '还没有实时日志。连接设备或点击模拟上传后会显示记录。'
      }
    : {
        eyebrow: 'Realtime offline intake',
        title: 'Plug in a cable and upload site readings automatically',
        subtitle: 'Works with USB serial meters, PLC gateways, BMS gateways, or local collector boxes. The device streams JSON/CSV lines, and the system uploads them into analytics, alerts, reports, and forecasts.',
        connect: 'Connect USB / serial device',
        disconnect: 'Disconnect',
        simulate: 'Simulate realtime upload',
        status: 'Status',
        accepted: 'Uploaded',
        rejected: 'Bad lines',
        connectedAt: 'Connected at',
        lastLine: 'Last data line',
        protocol: 'Device output format',
        unsupported: 'This browser cannot read USB/serial directly. Use Chrome or Edge, or let the gateway upload through the API.',
        emptyLog: 'No realtime logs yet. Connect a device or simulate an upload.'
      }
  const statusText = {
    idle: language === 'zh' ? '未连接' : 'Idle',
    connected: language === 'zh' ? '监听中' : 'Listening',
    error: language === 'zh' ? '连接异常' : 'Error'
  }[connector.status] || connector.status

  return (
    <section className="realtime-cable-panel">
      <div className="professional-import-head">
        <div>
          <span className="eyebrow-pill">{text.eyebrow}</span>
          <h2>{text.title}</h2>
          <p>{text.subtitle}</p>
        </div>
        <div className="realtime-actions">
          <button type="button" onClick={onConnect} disabled={connector.status === 'connected'}>{text.connect}</button>
          <button type="button" onClick={onDisconnect} disabled={connector.status !== 'connected'}>{text.disconnect}</button>
          <button type="button" onClick={onSimulate}>{text.simulate}</button>
        </div>
      </div>

      {!connector.supported && <p className="realtime-warning">{text.unsupported}</p>}

      <div className="realtime-grid">
        <article className="realtime-status-card">
          <span>{text.status}</span>
          <strong>{statusText}</strong>
          <p>{text.connectedAt}: {connector.connectedAt || '-'}</p>
        </article>
        <article className="realtime-status-card">
          <span>{text.accepted}</span>
          <strong>{connector.accepted}</strong>
          <p>{text.rejected}: {connector.rejected}</p>
        </article>
        <article className="realtime-protocol-card">
          <span>{text.protocol}</span>
          <code>{'{"timestamp":"2026-04-30T09:00:00","area":"Factory A","device_name":"Meter 01","energy_kwh":12.4,"cost":8.1}'}</code>
          <code>2026-04-30T09:00:00,Factory A,Meter 01,12.4,8.1,normal</code>
        </article>
      </div>

      <div className="realtime-log-card">
        <div>
          <strong>{text.lastLine}</strong>
          <span>{connector.lastError || connector.lastLine || '-'}</span>
        </div>
        {connector.logs.length === 0 ? (
          <p>{text.emptyLog}</p>
        ) : connector.logs.map((log) => (
          <p key={log.id} className={`realtime-log-${log.type}`}>
            <time>{log.time}</time>
            <span>{log.message}</span>
          </p>
        ))}
      </div>
    </section>
  )
}

const RealDeviceReadinessPanel = ({ language, panel, onRefresh }) => {
  const diagnostics = panel.diagnostics || {}
  const connectors = Array.isArray(panel.deviceConnectors) ? panel.deviceConnectors : []
  const quality = panel.realtimeQuality || {}
  const text = language === 'zh'
    ? {
        eyebrow: '真实设备接入能力',
        title: '从线下电表 / 网关 / BMS 到平台的闭环接入',
        subtitle: '客户现场常见的问题不是“能不能上传”，而是上传后能否校验、校准、去重、追踪和回测。这里把这些能力直接展示出来。',
        refresh: '重新检测',
        readiness: '接入成熟度',
        quality: '实时数据质量',
        accuracy: '预测回测准确分',
        connectors: '设备连接器',
        protocol: '协议',
        calibration: '校准',
        lastSeen: '最后心跳',
        accepted: '已接收',
        rejected: '已拒绝',
        payload: '真实网关上传格式',
        recommendations: '改进建议'
      }
    : {
        eyebrow: 'Real device integration',
        title: 'Closed-loop intake from meters, gateways, and BMS into the platform',
        subtitle: 'Real customers need validation, calibration, deduplication, traceability, and forecast backtesting after upload. This panel makes those capabilities visible.',
        refresh: 'Run check',
        readiness: 'Integration readiness',
        quality: 'Realtime data quality',
        accuracy: 'Forecast backtest score',
        connectors: 'Device connectors',
        protocol: 'Protocol',
        calibration: 'Calibration',
        lastSeen: 'Last heartbeat',
        accepted: 'Accepted',
        rejected: 'Rejected',
        payload: 'Gateway upload format',
        recommendations: 'Recommendations'
      }
  const samplePayload = diagnostics.connector_sample_payload || {
    connector_id: 1,
    timestamp: new Date().toISOString(),
    area: 'North Campus',
    device_name: 'Main Meter 01',
    energy_kwh: 12.4,
    cost: 8.06,
    external_id: 'gateway-unique-sequence-001'
  }
  const scoreCards = [
    { label: text.readiness, value: `${diagnostics.readiness_score ?? 0}%` },
    { label: text.quality, value: `${quality.average_quality_score ?? diagnostics.average_quality_score ?? 0}%` },
    { label: text.accuracy, value: `${diagnostics.forecast_accuracy_score ?? diagnostics.forecast?.accuracy_score ?? 0}` }
  ]

  return (
    <section className="real-device-panel">
      <div className="real-device-head">
        <div>
          <span>{text.eyebrow}</span>
          <h2>{text.title}</h2>
          <p>{text.subtitle}</p>
        </div>
        <button type="button" onClick={onRefresh}>{text.refresh}</button>
      </div>

      <div className="real-device-score-grid">
        {scoreCards.map((card) => (
          <article key={card.label}>
            <span>{card.label}</span>
            <strong>{card.value}</strong>
          </article>
        ))}
      </div>

      <div className="real-device-content-grid">
        <article className="real-device-card">
          <h3>{text.connectors}</h3>
          <div className="real-device-connector-list">
            {connectors.map((connector) => (
              <div key={connector.id} className="real-device-connector">
                <div>
                  <strong>{connector.name}</strong>
                  <span>{connector.area} · {connector.device_name}</span>
                </div>
                <dl>
                  <div><dt>{text.protocol}</dt><dd>{connector.protocol}</dd></div>
                  <div><dt>{text.calibration}</dt><dd>{connector.calibration_multiplier}x / {connector.calibration_offset_kwh} kWh</dd></div>
                  <div><dt>{text.lastSeen}</dt><dd>{connector.last_seen_at || '-'}</dd></div>
                  <div><dt>{text.accepted}</dt><dd>{connector.total_accepted || 0}</dd></div>
                  <div><dt>{text.rejected}</dt><dd>{connector.total_rejected || 0}</dd></div>
                </dl>
              </div>
            ))}
          </div>
        </article>

        <article className="real-device-card">
          <h3>{text.payload}</h3>
          <pre>{JSON.stringify(samplePayload, null, 2)}</pre>
          <h3>{text.recommendations}</h3>
          <ul>
            {(diagnostics.recommendations || []).map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
      </div>
    </section>
  )
}

const DataSourceManager = ({ language, sources, apiLogs, onTest }) => {
  const statusLabel = {
    active: language === 'zh' ? '可用' : 'Active',
    online: language === 'zh' ? '在线' : 'Online',
    testing: language === 'zh' ? '测试中' : 'Testing',
    planned: language === 'zh' ? '待接入' : 'Planned'
  }

  return (
    <section className="data-source-panel">
      <div className="professional-import-head">
        <div>
          <span className="eyebrow-pill">{language === 'zh' ? '数据源管理' : 'Data sources'}</span>
          <h2>{language === 'zh' ? '把文件、API、设备和财务数据统一管理' : 'Manage files, APIs, devices, and finance data together'}</h2>
          <p>
            {language === 'zh'
              ? '客户会关心数据从哪里来、是否在线、最后一次同步是什么时候。这里把接入状态做成可演示的管理面板。'
              : 'Buyers care where data comes from, whether it is online, and when it last synced. This panel makes intake status demo-ready.'}
          </p>
        </div>
      </div>
      <div className="data-source-grid">
        {sources.map((source) => (
          <article key={source.id} className="data-source-card">
            <div>
              <span>{source.type}</span>
              <strong>{source.name}</strong>
            </div>
            <p>{language === 'zh' ? '负责人' : 'Owner'}：{source.owner}</p>
            <dl>
              <div><dt>{language === 'zh' ? '状态' : 'Status'}</dt><dd>{statusLabel[source.status] || source.status}</dd></div>
              <div><dt>{language === 'zh' ? '最近同步' : 'Last sync'}</dt><dd>{source.lastSync}</dd></div>
              <div><dt>{language === 'zh' ? '记录数' : 'Records'}</dt><dd>{source.records}</dd></div>
            </dl>
            <button type="button" onClick={() => onTest(source.id)}>
              {language === 'zh' ? '测试连接 / 同步' : 'Test connection / sync'}
            </button>
          </article>
        ))}
      </div>
      <div className="data-source-log">
        <h3>{language === 'zh' ? '接入状态日志' : 'Integration status log'}</h3>
        {apiLogs.slice(0, 5).map((log) => (
          <p key={log.id}><span>{log.time}</span>{log.message}</p>
        ))}
      </div>
    </section>
  )
}

const ApiDemoPanel = ({ language, onDownload }) => {
  const content = language === 'zh'
    ? {
        title: '独立 API 演示接入',
        subtitle: '这个模块用于告诉客户：系统未来不仅能上传 CSV，也能从智能电表、BMS、IoT 网关或第三方平台自动同步数据。',
        status: '演示接口已准备',
        endpoint: 'POST /v1/meter-readings',
        sync: '建议同步频率：智能电表每 15 分钟一次，第三方电费平台每小时一次，财务系统每天一次。',
        download: '下载 API 演示文档',
        copy: '复制示例 Payload',
        copied: '示例 Payload 已复制',
        steps: ['申请 API Key', '配置站点与设备 ID', '推送 meter readings', '自动进入告警与报表流程']
      }
    : {
        title: 'Standalone API Demo Integration',
        subtitle: 'This module shows customers that the platform can grow beyond CSV by syncing smart meters, BMS, IoT gateways, or third-party energy platforms.',
        status: 'Demo endpoint ready',
        endpoint: 'POST /v1/meter-readings',
        sync: 'Suggested sync: every 15 minutes for smart meters, hourly for utility portals, and daily for finance systems.',
        download: 'Download API demo spec',
        copy: 'Copy sample payload',
        copied: 'Sample payload copied',
        steps: ['Issue API key', 'Map sites and device IDs', 'Push meter readings', 'Flow into alerts and reports']
      }

  const samplePayload = {
    timestamp: '2026-04-23T09:00:00Z',
    site_id: 'north-campus',
    area: language === 'zh' ? '一号楼' : 'Building A',
    device_name: language === 'zh' ? '主电表 01' : 'Main Meter 01',
    energy_kwh: 128.4,
    cost: 83.46,
    source: 'smart_meter'
  }

  const copyPayload = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(samplePayload, null, 2))
      window.alert(content.copied)
    } catch {
      window.alert(JSON.stringify(samplePayload, null, 2))
    }
  }

  return (
    <section className="api-demo-panel">
      <div className="api-demo-copy">
        <span className="live-dot">{content.status}</span>
        <h2>{content.title}</h2>
        <p>{content.subtitle}</p>
        <div className="api-step-grid">
          {content.steps.map((step, index) => (
            <div key={step} className="api-step">
              <span>{index + 1}</span>
              <strong>{step}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="api-code-card">
        <div className="api-code-head">
          <strong>{content.endpoint}</strong>
          <span>Bearer token</span>
        </div>
        <pre>{JSON.stringify(samplePayload, null, 2)}</pre>
        <p>{content.sync}</p>
        <div className="api-button-row">
          <button type="button" className="module-action primary" onClick={onDownload}>{content.download}</button>
          <button type="button" className="module-action" onClick={copyPayload}>{content.copy}</button>
        </div>
      </div>
    </section>
  )
}

const MonitorDemoPanel = ({ language, summary, formatDateTime, formatEnergy, onDownload, onOpenAlerts }) => {
  const content = language === 'zh'
    ? {
        status: '检测中心已启用',
        title: '异常检测不只是提醒，而是把问题变成可跟进的工作流',
        subtitle: '这里会根据已导入的数据自动汇总异常记录、风险设备和健康分，让客户感觉这是一个真正的告警中心，而不是一张表格。',
        openAlerts: '未处理异常',
        monitoredPoints: '监控记录',
        healthScore: '健康评分',
        anomalyEnergy: '异常能耗',
        noAlerts: '当前没有异常记录，上传更多数据后会自动生成检测结果。',
        download: '下载检测报告',
        open: '进入告警后台',
        workflow: ['自动识别异常', '生成优先级', '分配跟进任务', '沉淀处理记录']
      }
    : {
        status: 'Detection center active',
        title: 'Alerting turns raw readings into a follow-up workflow',
        subtitle: 'The module summarizes anomalies, risky devices, and a health score from imported data so customers see a real alert center, not only a spreadsheet.',
        openAlerts: 'Open anomalies',
        monitoredPoints: 'Monitored records',
        healthScore: 'Health score',
        anomalyEnergy: 'Anomaly energy',
        noAlerts: 'No anomalies yet. Import more data to generate detection results automatically.',
        download: 'Download detection report',
        open: 'Open alert console',
        workflow: ['Detect anomaly', 'Rank priority', 'Assign owner', 'Track resolution']
      }

  return (
    <section className="api-demo-panel module-workbench-panel">
      <div className="api-demo-copy">
        <span className="live-dot">{content.status}</span>
        <h2>{content.title}</h2>
        <p>{content.subtitle}</p>
        <div className="api-step-grid">
          {content.workflow.map((step, index) => (
            <div key={step} className="api-step">
              <span>{index + 1}</span>
              <strong>{step}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="api-code-card module-results-card">
        <div className="module-kpi-grid">
          <div>
            <span>{content.openAlerts}</span>
            <strong>{summary.openAlerts}</strong>
          </div>
          <div>
            <span>{content.monitoredPoints}</span>
            <strong>{summary.monitoredPoints}</strong>
          </div>
          <div>
            <span>{content.healthScore}</span>
            <strong>{summary.healthScore}</strong>
          </div>
          <div>
            <span>{content.anomalyEnergy}</span>
            <strong>{summary.anomalyEnergy.toFixed(1)} kWh</strong>
          </div>
        </div>
        <div className="module-result-list">
          {summary.recentAlerts.length > 0 ? summary.recentAlerts.map((alert) => (
            <div key={alert.id || `${alert.device}-${alert.timestamp}`}>
              <strong>{alert.device}</strong>
              <span>{alert.area} · {formatDateTime(alert.timestamp)} · {formatEnergy(alert.energy)} · {alert.priority}</span>
            </div>
          )) : (
            <div>
              <strong>{content.noAlerts}</strong>
              <span>Energy Orbit Detect</span>
            </div>
          )}
        </div>
        <div className="api-button-row">
          <button type="button" className="module-action primary" onClick={onDownload}>{content.download}</button>
          <button type="button" className="module-action" onClick={onOpenAlerts}>{content.open}</button>
        </div>
      </div>
    </section>
  )
}

const FinanceDemoPanel = ({ language, summary, formatCost, onDownload, onExport, onLoadDemo }) => {
  const content = language === 'zh'
    ? {
        status: '财务测算已生成',
        title: '把节能结果翻译成客户能看懂的金额、预算和回本周期',
        subtitle: '这个模块会把异常成本、月度费用预测和可追回节省金额整理成管理层语言，适合放在售前演示和汇报材料里。',
        monthlyProjection: '预计月度费用',
        estimatedSaving: '预计月节省',
        paybackDays: '预计回本天数',
        costPerKwh: '平均单位成本',
        download: '下载财务模型',
        export: '导出明细 CSV',
        loadDemo: '加载演示数据并计算',
        emptyTitle: '当前还没有可测算的数据',
        emptyBody: '先导入 CSV/Excel/API 数据，或者加载演示数据，系统会自动计算月度费用、节省金额和回本周期。',
        bullets: ['识别可追回异常成本', '估算月度预算影响', '生成回本周期模型', '给财务团队一个可下载依据']
      }
    : {
        status: 'Finance model ready',
        title: 'Translate energy performance into savings, budget impact, and payback',
        subtitle: 'This module converts anomaly cost, monthly projection, and recoverable savings into executive-ready financial language for sales demos and internal reviews.',
        monthlyProjection: 'Projected monthly cost',
        estimatedSaving: 'Estimated monthly saving',
        paybackDays: 'Estimated payback days',
        costPerKwh: 'Average unit cost',
        download: 'Download finance model',
        export: 'Export detail CSV',
        loadDemo: 'Load demo data and calculate',
        emptyTitle: 'No finance-ready data yet',
        emptyBody: 'Import CSV/Excel/API data, or load demo data. The system will calculate monthly spend, estimated savings, and payback automatically.',
        bullets: ['Identify recoverable anomaly cost', 'Estimate monthly budget impact', 'Generate payback model', 'Give finance a downloadable basis']
      }
  const hasFinancialData = summary.totalCost > 0

  return (
    <section className="api-demo-panel module-workbench-panel">
      <div className="api-demo-copy">
        <span className="live-dot">{content.status}</span>
        <h2>{content.title}</h2>
        <p>{content.subtitle}</p>
        <div className="api-step-grid">
          {content.bullets.map((step, index) => (
            <div key={step} className="api-step">
              <span>{index + 1}</span>
              <strong>{step}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="api-code-card module-results-card">
        {!hasFinancialData && (
          <div className="finance-empty-state">
            <strong>{content.emptyTitle}</strong>
            <span>{content.emptyBody}</span>
            <button type="button" onClick={onLoadDemo}>{content.loadDemo}</button>
          </div>
        )}
        <div className="module-kpi-grid">
          <div>
            <span>{content.monthlyProjection}</span>
            <strong>{formatCost(summary.monthlyProjection)}</strong>
          </div>
          <div>
            <span>{content.estimatedSaving}</span>
            <strong>{formatCost(summary.estimatedSaving)}</strong>
          </div>
          <div>
            <span>{content.paybackDays}</span>
            <strong>{summary.paybackDays}</strong>
          </div>
          <div>
            <span>{content.costPerKwh}</span>
            <strong>{formatCost(summary.costPerKwh)}</strong>
          </div>
        </div>
        <div className="module-result-list">
          <div>
            <strong>{language === 'zh' ? '异常成本池' : 'Anomaly cost pool'}</strong>
            <span>{formatCost(summary.anomalyCost)}</span>
          </div>
          <div>
            <strong>{language === 'zh' ? '演示实施预算' : 'Demo implementation budget'}</strong>
            <span>{formatCost(summary.investment)}</span>
          </div>
          <div>
            <strong>{language === 'zh' ? '节省逻辑' : 'Savings logic'}</strong>
            <span>{language === 'zh' ? '异常成本追回 + 基线费用优化' : 'Recover anomaly cost + optimize baseline spend'}</span>
          </div>
        </div>
        <div className="api-button-row">
          <button type="button" className="module-action primary" onClick={onDownload}>{content.download}</button>
          <button type="button" className="module-action" onClick={onExport}>{content.export}</button>
        </div>
      </div>
    </section>
  )
}

const StatTile = ({ label, value, danger = false, compact = false, accent = 'cyan' }) => {
  const accentColor = danger
    ? colors.error
    : { cyan: colors.secondary, blue: colors.info, green: colors.primary, red: colors.error }[accent] || colors.secondary

  return (
    <div style={{ ...statCardStyle, minHeight: '118px', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: '0 auto 0 0', width: '3px', background: `linear-gradient(180deg, transparent, ${accentColor}, transparent)`, boxShadow: `0 0 22px ${accentColor}` }} />
      <div style={{ position: 'absolute', right: '-34px', top: '-34px', width: '98px', height: '98px', borderRadius: '999px', background: accentColor, opacity: 0.1 }} />
      <p style={{ margin: 0, color: danger ? colors.error : colors.gray, fontSize: '12px', fontWeight: 900, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{label}</p>
      <strong style={{ color: danger ? colors.error : colors.dark, fontSize: compact ? '16px' : '30px', lineHeight: 1.25, letterSpacing: compact ? '-0.02em' : '-0.06em' }}>{value}</strong>
      <span style={{ color: accentColor, fontSize: '11px', fontWeight: 900, letterSpacing: '0.12em', marginTop: 'auto' }}>DATA NODE</span>
    </div>
  )
}

export default DataManagement
