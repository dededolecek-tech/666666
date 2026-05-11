import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import AppShell from './AppShell.jsx'
import EmptyState from './EmptyState.jsx'
import Loading from './Loading.jsx'
import { useData } from '../contexts/DataContext.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { badgeStyles, buttonStyles, cardStyle, colors, headingStyles, statCardStyle, tableCellStyle, tableHeaderStyle, tableStyle } from '../styles/GlobalStyles.js'
import { analyzeNextWeek } from '../utils/energyForecast.js'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

const rangeOptions = [
  { key: 'today', labelKey: 'today', days: 1 },
  { key: '7d', labelKey: 'last7Days', days: 7 },
  { key: '30d', labelKey: 'last30Days', days: 30 }
]

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

const getDateKey = (date) => {
  const value = new Date(date)
  return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10)
}

const percentChange = (current, previous) => {
  if (previous === 0 && current === 0) return 0
  if (previous === 0) return 100
  return ((current - previous) / previous) * 100
}

const Dashboard = () => {
  const { energyData, isLoading, error, getFilteredData, fetchEnergyData, settings } = useData()
  const { language, t } = useLanguage()
  const [range, setRange] = useState('30d')
  const [mlForecast, setMlForecast] = useState(null)
  const [mlForecastLoading, setMlForecastLoading] = useState(false)

  const selectedRange = rangeOptions.find((option) => option.key === range) || rangeOptions[2]
  const selectedRangeLabel = t(selectedRange.labelKey)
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

  const baseData = getFilteredData()
  const rangeStart = useMemo(() => {
    const start = startOfDay(new Date())
    start.setDate(start.getDate() - selectedRange.days + 1)
    return start
  }, [selectedRange.days])
  const previousRangeStart = useMemo(() => {
    const start = new Date(rangeStart)
    start.setDate(start.getDate() - selectedRange.days)
    return start
  }, [rangeStart, selectedRange.days])

  const rangeData = baseData.filter((item) => {
    const date = new Date(item.timestamp)
    return !Number.isNaN(date.getTime()) && date >= rangeStart
  })
  const previousRangeData = baseData.filter((item) => {
    const date = new Date(item.timestamp)
    return !Number.isNaN(date.getTime()) && date >= previousRangeStart && date < rangeStart
  })

  const isRecordAnomaly = (item) => item.energy_kwh > 15 || item.cost > 10
  const anomalies = rangeData.filter(isRecordAnomaly)
  const previousAnomalies = previousRangeData.filter(isRecordAnomaly)

  const totals = {
    energy: rangeData.reduce((sum, item) => sum + item.energy_kwh, 0),
    cost: rangeData.reduce((sum, item) => sum + item.cost, 0),
    devices: new Set(rangeData.map((item) => item.device_name)).size,
    alerts: anomalies.length
  }

  const previousTotals = {
    energy: previousRangeData.reduce((sum, item) => sum + item.energy_kwh, 0),
    cost: previousRangeData.reduce((sum, item) => sum + item.cost, 0),
    devices: new Set(previousRangeData.map((item) => item.device_name)).size,
    alerts: previousAnomalies.length
  }

  const changes = {
    energy: percentChange(totals.energy, previousTotals.energy),
    cost: percentChange(totals.cost, previousTotals.cost),
    devices: percentChange(totals.devices, previousTotals.devices),
    alerts: percentChange(totals.alerts, previousTotals.alerts)
  }

  const chartData = Object.values(rangeData.reduce((map, item) => {
    const key = getDateKey(item.timestamp)
    if (!key) return map
    map[key] = map[key] || { time: key, energy: 0, cost: 0, alerts: 0 }
    map[key].energy += item.energy_kwh
    map[key].cost += item.cost
    if (isRecordAnomaly(item)) map[key].alerts += 1
    return map
  }, {})).sort((a, b) => new Date(a.time) - new Date(b.time))

  const topDevices = Object.values(rangeData.reduce((map, item) => {
    map[item.device_name] = map[item.device_name] || { name: item.device_name, energy: 0, cost: 0, alerts: 0 }
    map[item.device_name].energy += item.energy_kwh
    map[item.device_name].cost += item.cost
    if (isRecordAnomaly(item)) map[item.device_name].alerts += 1
    return map
  }, {})).sort((a, b) => b.energy - a.energy).slice(0, 6)

  const recentAlerts = [...anomalies].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 5)
  const healthScore = rangeData.length === 0 ? 100 : Math.max(0, Math.round(100 - (anomalies.length / rangeData.length) * 100))
  const statisticalNextWeekAnalysis = useMemo(() => analyzeNextWeek(baseData, settings), [baseData, settings])
  const apiRecords = rangeData.filter((item) => item.source && item.source !== 'manual' && item.source !== 'csv')
  const dataQualityScore = rangeData.length === 0
    ? 100
    : Math.max(55, Math.round(100 - (anomalies.length / rangeData.length) * 22 - (apiRecords.length === 0 ? 8 : 0)))
  const automationRate = rangeData.length === 0 ? 0 : Math.round((apiRecords.length / rangeData.length) * 100)
  const projectedMonthlyCost = totals.cost * (30 / Math.max(1, selectedRange.days))
  const estimatedMonthlySaving = Math.max(totals.cost * 0.08, anomalies.reduce((sum, item) => sum + item.cost, 0) * 0.36)
  const highRiskDevices = topDevices.filter((device) => device.alerts > 0).length
  const lastDataTime = rangeData.length > 0
    ? formatDateTime(Math.max(...rangeData.map((item) => new Date(item.timestamp).getTime())))
    : '-'

  const downloadDashboardSnapshot = () => {
    const snapshot = {
      name: 'Energy Orbit Dashboard Snapshot',
      version: '1.2.0',
      generated_at: new Date().toISOString(),
      range: selectedRange.key,
      totals,
      previousTotals,
      changes,
      operations: {
        healthScore,
        dataQualityScore,
        automationRate,
        highRiskDevices,
        lastDataTime
      },
      finance: {
        projectedMonthlyCost,
        estimatedMonthlySaving
      },
      topDevices,
      recentAlerts
    }
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'energy-orbit-dashboard-snapshot.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const portfolioSites = Object.values(rangeData.reduce((map, item) => {
    map[item.area] = map[item.area] || { name: item.area, energy: 0, cost: 0, alerts: 0, devices: new Set() }
    map[item.area].energy += item.energy_kwh
    map[item.area].cost += item.cost
    map[item.area].devices.add(item.device_name)
    if (isRecordAnomaly(item)) map[item.area].alerts += 1
    return map
  }, {})).sort((a, b) => b.energy - a.energy).slice(0, 4)
  const realDataset = energyData.filter((item) => (
    String(item.area || '').includes('NREL PVDAQ') ||
    String(item.remark || '').includes('Real NREL PVDAQ')
  ))
  const realDatasetSummary = {
    records: realDataset.length,
    energy: realDataset.reduce((sum, item) => sum + Number(item.energy_kwh || 0), 0),
    cost: realDataset.reduce((sum, item) => sum + Number(item.cost || 0), 0),
    devices: new Set(realDataset.map((item) => item.device_name)).size,
    source: realDataset[0]?.area || 'NREL PVDAQ System 4 - Golden CO',
    dateStart: realDataset.length > 0 ? realDataset.map((item) => new Date(item.timestamp)).sort((a, b) => a - b)[0] : null,
    dateEnd: realDataset.length > 0 ? realDataset.map((item) => new Date(item.timestamp)).sort((a, b) => b - a)[0] : null
  }

  useEffect(() => {
    let cancelled = false
    const loadMlForecast = async () => {
      if (baseData.length < 45) {
        setMlForecast(null)
        return
      }
      setMlForecastLoading(true)
      try {
        const response = await axios.get(`${API_BASE_URL}/api/analytics/forecast`, {
          params: { horizon: 7, model_mode: 'auto' }
        })
        if (!cancelled) setMlForecast(response.data)
      } catch {
        if (!cancelled) setMlForecast(null)
      } finally {
        if (!cancelled) setMlForecastLoading(false)
      }
    }
    loadMlForecast()
    return () => {
      cancelled = true
    }
  }, [baseData.length])

  const nextWeekAnalysis = useMemo(() => {
    if (!mlForecast || !Array.isArray(mlForecast.forecast) || mlForecast.forecast.length === 0) {
      return statisticalNextWeekAnalysis
    }
    const forecast = mlForecast.forecast.slice(0, 7).map((item) => ({
      date: item.date,
      energy: Number(item.energy_kwh) || 0,
      cost: Number(item.cost) || 0,
      risk: item.risk || 'low',
      lowerEnergy: Number(item.lower_energy_kwh) || 0,
      upperEnergy: Number(item.upper_energy_kwh) || 0,
      p10: Number(item.p10 ?? item.lower_bound ?? item.lower_energy_kwh) || 0,
      p50: Number(item.p50 ?? item.energy_kwh) || 0,
      p90: Number(item.p90 ?? item.upper_bound ?? item.upper_energy_kwh) || 0
    }))
    const projectedEnergy = Number(mlForecast.projected_energy_kwh) || forecast.reduce((sum, item) => sum + item.energy, 0)
    const projectedCost = Number(mlForecast.projected_cost) || forecast.reduce((sum, item) => sum + item.cost, 0)
    return {
      ...statisticalNextWeekAnalysis,
      hasData: true,
      forecast,
      projectedEnergy,
      projectedCost,
      projectedSaving: projectedCost * 0.1,
      peakDay: [...forecast].sort((a, b) => b.energy - a.energy)[0] || null,
      riskLevel: mlForecast.riskLevel || mlForecast.risk_level || statisticalNextWeekAnalysis.riskLevel,
      confidence: mlForecast.confidence || statisticalNextWeekAnalysis.confidence,
      model: mlForecast.model || 'ml',
      bestModel: mlForecast.bestModel || mlForecast.best_model,
      method: mlForecast.method,
      accuracyScore: mlForecast.accuracy_score,
      accuracy: mlForecast.accuracy,
      confidenceScore: mlForecast.confidenceScore,
      backtest: mlForecast.backtest,
      predictionInterval: mlForecast.predictionInterval,
      featureImportance: mlForecast.featureImportance || mlForecast.feature_importance || [],
      topFactors: mlForecast.topFactors || mlForecast.featureImportance || mlForecast.feature_importance || [],
      explanation: mlForecast.explanation || mlForecast.explanations?.summary,
      lowConfidenceReasons: mlForecast.lowConfidenceReasons || mlForecast.explanations?.lowConfidenceReasons || [],
      historicalSeries: mlForecast.historicalSeries || [],
      warnings: mlForecast.warnings || [],
      fallbackUsed: mlForecast.fallback_used
    }
  }, [mlForecast, statisticalNextWeekAnalysis])

  const actions = (
    <>
      <button type="button" style={buttonStyles.outline} onClick={fetchEnergyData} disabled={isLoading}>
        {isLoading ? t('refreshing') : t('refresh')}
      </button>
      <button type="button" style={buttonStyles.outline} onClick={downloadDashboardSnapshot}>
        {language === 'zh' ? '导出快照' : 'Export snapshot'}
      </button>
      <Link to="/data-management" style={buttonStyles.secondary}>
        {t('importCSV')}
      </Link>
    </>
  )

  return (
    <AppShell title={t('dashboard')} subtitle={t('dashboardSubtitle')} actions={actions}>
      {error && <div style={{ ...cardStyle, marginBottom: '20px', color: colors.error }}>{error}</div>}
      {isLoading && energyData.length === 0 ? (
        <Loading text={t('loading')} fullScreen={false} />
      ) : (
        <>
          <section className="command-hero">
            <div>
              <span className="eyebrow-pill">{t('realTimeOperations')}</span>
              <h2>{healthScore >= 85 ? t('systemNormal') : t('systemAttention')}</h2>
              <p>{t('currentWindow')}: {selectedRangeLabel}. {t('dashboardSubtitle')}</p>
              <RangeSelector range={range} onChange={setRange} t={t} />
            </div>
            <div className="command-map" aria-hidden="true">
              <span className="command-node command-node-a" />
              <span className="command-node command-node-b" />
              <span className="command-node command-node-c" />
              <span className="command-path path-a" />
              <span className="command-path path-b" />
              <strong>{healthScore}</strong>
              <small>{t('health')}</small>
            </div>
          </section>

          <section className="dashboard-trust-strip">
            {(language === 'zh'
              ? [
                  ['Demo / MVP 版本', '当前用于客户演示和方案验证，后续可升级企业正式版。'],
                  ['数据分析边界', '导入数据仅用于本地 / 平台能耗分析、告警和报表生成。'],
                  ['部署可扩展', '支持云端、企业内网、私有化部署和真实设备接入。']
                ]
              : [
                  ['Demo / MVP version', 'Current build is for demos and solution validation, upgradeable to enterprise edition.'],
                  ['Data boundary', 'Imported data is used only for platform analysis, alerting, and reporting.'],
                  ['Deployment-ready', 'Supports cloud, intranet, private deployment, and real device connections.']
                ]).map(([title, body]) => (
              <article key={title}>
                <strong>{title}</strong>
                <p>{body}</p>
              </article>
            ))}
          </section>

          <RealDatasetVerification
            language={language}
            summary={realDatasetSummary}
            formatEnergy={formatEnergy}
            formatCost={formatCost}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(180px, 1fr))', gap: '18px', marginBottom: '22px' }}>
            <MetricCard label={t('totalEnergy')} value={formatEnergy(totals.energy)} change={changes.energy} t={t} />
            <MetricCard label={t('totalCost')} value={formatCost(totals.cost)} change={changes.cost} inverse t={t} />
            <MetricCard label={t('activeDevices')} value={totals.devices} change={changes.devices} t={t} />
            <MetricCard label={t('activeAlerts')} value={totals.alerts} change={changes.alerts} inverse t={t} />
          </div>

          <ExecutiveUpgradePanel
            language={language}
            healthScore={healthScore}
            dataQualityScore={dataQualityScore}
            automationRate={automationRate}
            highRiskDevices={highRiskDevices}
            projectedMonthlyCost={projectedMonthlyCost}
            estimatedMonthlySaving={estimatedMonthlySaving}
            lastDataTime={lastDataTime}
            formatCost={formatCost}
          />

          <section style={{ ...cardStyle, marginBottom: '22px' }}>
            <ChartHeader title={language === 'zh' ? '资产组合运营状态' : 'Portfolio Operating Status'} subtitle={language === 'zh' ? '按区域聚合能耗、费用、设备和异常队列。' : 'Aggregated energy, spend, device count, and alert queue by area.'} badge={`${portfolioSites.length} ${t('areas')}`} />
            <div className="portfolio-status-grid">
              {portfolioSites.length > 0 ? portfolioSites.map((site, index) => (
                <PortfolioCard
                  key={site.name}
                  site={site}
                  index={index}
                  t={t}
                  formatEnergy={formatEnergy}
                  formatCost={formatCost}
                />
              )) : (
                <EmptyState title={t('noData')} description={t('csvHelp')} />
              )}
            </div>
          </section>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.25fr) minmax(320px, 0.85fr)', gap: '22px', marginBottom: '22px' }}>
            <section style={{ ...cardStyle, minHeight: '380px' }}>
              <ChartHeader title={t('usageTrend')} subtitle={`${rangeData.length} ${t('records')} / ${selectedRangeLabel}`} badge={formatEnergy(totals.energy)} />
              <div style={{ height: '300px' }}>
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={colors.borderColor} />
                      <XAxis dataKey="time" tick={{ fill: colors.gray, fontSize: 12 }} />
                      <YAxis tick={{ fill: colors.gray, fontSize: 12 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="energy" name={t('energyKwh')} stroke={colors.primary} fill={colors.primaryLight} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState title={t('noData')} description={t('csvHelp')} />
                )}
              </div>
            </section>

            <section style={{ ...cardStyle, minHeight: '380px' }}>
              <ChartHeader title={t('alertTrend')} subtitle={t('dailyAlerts')} badge={`${totals.alerts} ${t('items')}`} danger={totals.alerts > 0} />
              <div style={{ height: '300px' }}>
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={colors.borderColor} />
                      <XAxis dataKey="time" tick={{ fill: colors.gray, fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fill: colors.gray, fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="alerts" name={t('alerts')} fill={colors.error} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState title={t('noData')} description={t('noAlertActivity')} />
                )}
              </div>
            </section>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(320px, 1fr)', gap: '22px', marginBottom: '22px' }}>
            <RecentAlerts alerts={recentAlerts} t={t} formatEnergy={formatEnergy} formatCost={formatCost} formatDateTime={formatDateTime} />
            <StatusCard score={healthScore} totalRecords={rangeData.length} alertCount={totals.alerts} t={t} />
          </div>

          <NextWeekForecast analysis={nextWeekAnalysis} t={t} language={language} formatEnergy={formatEnergy} formatCost={formatCost} mlLoading={mlForecastLoading} />

          <section style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <h2 style={{ ...headingStyles.h2, marginBottom: '4px' }}>{t('topDevices')}</h2>
                <p style={{ margin: 0, color: colors.gray, fontSize: '13px' }}>{t('highestConsumptionDevices')}</p>
              </div>
              <Link to="/devices" style={buttonStyles.outline}>{t('devices')}</Link>
            </div>
            <RankingTable rows={topDevices} t={t} formatEnergy={formatEnergy} formatCost={formatCost} />
          </section>
        </>
      )}
    </AppShell>
  )
}

const RangeSelector = ({ range, onChange, t }) => (
  <div style={{ display: 'flex', gap: '8px', padding: '5px', border: '1px solid rgba(255,255,255,0.18)', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.1)' }}>
    {rangeOptions.map((option) => (
      <button
        key={option.key}
        type="button"
        onClick={() => onChange(option.key)}
        style={{ minWidth: '70px', height: '36px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontWeight: 900, backgroundColor: range === option.key ? colors.white : 'transparent', color: range === option.key ? colors.primary : colors.white }}
      >
        {t(option.labelKey)}
      </button>
    ))}
  </div>
)

const MetricCard = ({ label, value, change, inverse = false, t }) => {
  const isPositive = change >= 0
  const isGood = inverse ? !isPositive : isPositive
  return (
    <div style={{ ...statCardStyle, boxShadow: '0 14px 32px rgba(15, 23, 42, 0.08)' }}>
      <p style={{ margin: '0 0 10px', color: colors.gray, fontSize: '12px', fontWeight: 900 }}>{label}</p>
      <strong style={{ fontSize: '30px', color: colors.dark, lineHeight: 1 }}>{value}</strong>
      <div style={{ marginTop: '14px' }}>
        <span style={isGood ? badgeStyles.success : badgeStyles.warning}>
          {isPositive ? '+' : ''}{change.toFixed(1)}% {t('previousPeriod')}
        </span>
      </div>
    </div>
  )
}

const ChartHeader = ({ title, subtitle, badge, danger = false }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '16px' }}>
    <div>
      <h2 style={{ ...headingStyles.h2, marginBottom: '4px' }}>{title}</h2>
      <p style={{ margin: 0, color: colors.gray, fontSize: '13px' }}>{subtitle}</p>
    </div>
    <span style={danger ? badgeStyles.error : badgeStyles.info}>{badge}</span>
  </div>
)

const RealDatasetVerification = ({ language, summary, formatEnergy, formatCost }) => {
  const hasData = summary.records > 0
  const formatDate = (value) => value
    ? new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' }).format(value)
    : '-'
  const text = language === 'zh'
    ? {
        eyebrow: '真实数据接入验证',
        title: hasData ? '已接入 NREL PVDAQ 真实光伏数据' : '等待接入真实数据',
        body: hasData
          ? '这组数据来自公开光伏数据集，已经进入同一套仪表盘、报表、预测和告警链路。因为它是历史公开数据，所以不会被最近 30 天筛选窗口限制。'
          : '导入真实数据后，这里会显示来源、记录数、时间范围和数据质量。',
        source: '数据来源',
        records: '真实记录',
        energy: '真实发电量',
        cost: '折算金额',
        period: '数据时间',
        device: '设备数',
        note: '说明：公开历史数据用于验证接入链路，正式项目可替换成客户现场电表、BMS 或网关数据。'
      }
    : {
        eyebrow: 'Real data verification',
        title: hasData ? 'NREL PVDAQ real solar data connected' : 'Waiting for real data',
        body: hasData
          ? 'This public photovoltaic dataset now flows through the same dashboard, reporting, forecasting, and alerting chain. It is shown independently because historical public data may sit outside the recent 30-day window.'
          : 'After importing real data, this panel will show source, records, time range, and quality signals.',
        source: 'Source',
        records: 'Real records',
        energy: 'Real generation',
        cost: 'Converted value',
        period: 'Data period',
        device: 'Devices',
        note: 'Note: public historical data validates the intake pipeline. Production projects can replace it with customer meters, BMS, or gateway data.'
      }

  return (
    <section className="real-dataset-verification">
      <div className="real-dataset-copy">
        <span>{text.eyebrow}</span>
        <h2>{text.title}</h2>
        <p>{text.body}</p>
      </div>
      <div className="real-dataset-metrics">
        <article><small>{text.records}</small><strong>{summary.records}</strong></article>
        <article><small>{text.energy}</small><strong>{formatEnergy(summary.energy)}</strong></article>
        <article><small>{text.cost}</small><strong>{formatCost(summary.cost)}</strong></article>
        <article><small>{text.device}</small><strong>{summary.devices}</strong></article>
      </div>
      <div className="real-dataset-foot">
        <p><strong>{text.source}:</strong> {summary.source}</p>
        <p><strong>{text.period}:</strong> {formatDate(summary.dateStart)} - {formatDate(summary.dateEnd)}</p>
        <p>{text.note}</p>
      </div>
    </section>
  )
}

const ExecutiveUpgradePanel = ({
  language,
  healthScore,
  dataQualityScore,
  automationRate,
  highRiskDevices,
  projectedMonthlyCost,
  estimatedMonthlySaving,
  lastDataTime,
  formatCost
}) => {
  const copy = language === 'zh'
    ? {
        badge: 'v1.2 运营升级',
        title: '从数据看板升级为能源运营指挥台',
        subtitle: '系统会同时判断健康度、数据质量、自动化接入比例和财务影响，帮助客户更快知道现在该处理什么。',
        health: '资产健康度',
        quality: '数据质量',
        automation: '自动化接入',
        risk: '风险设备',
        finance: '预计月度费用',
        saving: '预计月节省',
        last: '最近数据时间',
        points: ['API 数据已进入统一分析链路', '异常会同步影响告警、设备和预测', '财务测算会根据当前窗口自动估算']
      }
    : {
        badge: 'v1.2 Operations Upgrade',
        title: 'Upgraded from a dashboard into an energy command center',
        subtitle: 'The system now evaluates health, data quality, automation coverage, and financial impact so customers can see what needs attention first.',
        health: 'Portfolio health',
        quality: 'Data quality',
        automation: 'Automation coverage',
        risk: 'Risk devices',
        finance: 'Projected monthly cost',
        saving: 'Estimated monthly saving',
        last: 'Latest data time',
        points: ['API readings flow into the same analytics chain', 'Anomalies feed alerts, devices, and forecasts', 'Finance estimates update from the selected window']
      }

  return (
    <section className="executive-upgrade-panel">
      <div>
        <span className="live-dot">{copy.badge}</span>
        <h2>{copy.title}</h2>
        <p>{copy.subtitle}</p>
        <div className="upgrade-point-list">
          {copy.points.map((point, index) => (
            <strong key={point}><span>{index + 1}</span>{point}</strong>
          ))}
        </div>
      </div>
      <div className="upgrade-metric-grid">
        <UpgradeMetric label={copy.health} value={healthScore} suffix="/100" />
        <UpgradeMetric label={copy.quality} value={dataQualityScore} suffix="/100" />
        <UpgradeMetric label={copy.automation} value={automationRate} suffix="%" />
        <UpgradeMetric label={copy.risk} value={highRiskDevices} />
        <UpgradeMetric label={copy.finance} value={formatCost(projectedMonthlyCost)} wide />
        <UpgradeMetric label={copy.saving} value={formatCost(estimatedMonthlySaving)} wide accent />
        <div className="upgrade-latest wide">
          <span>{copy.last}</span>
          <strong>{lastDataTime}</strong>
        </div>
      </div>
    </section>
  )
}

const UpgradeMetric = ({ label, value, suffix = '', wide = false, accent = false }) => (
  <div className={wide ? 'upgrade-metric wide' : 'upgrade-metric'}>
    <span>{label}</span>
    <strong className={accent ? 'accent' : ''}>{value}{suffix}</strong>
  </div>
)

const PortfolioCard = ({ site, index, t, formatEnergy, formatCost }) => {
  const risk = site.alerts > 2 ? 'high' : site.alerts > 0 ? 'medium' : 'low'
  const statusStyle = risk === 'high' ? badgeStyles.error : risk === 'medium' ? badgeStyles.warning : badgeStyles.success
  const statusLabel = risk === 'high' ? t('highRisk') : risk === 'medium' ? t('mediumRisk') : t('lowRisk')

  return (
    <article className="portfolio-status-card">
      <div className="portfolio-status-top">
        <span>{String(index + 1).padStart(2, '0')}</span>
        <span style={statusStyle}>{statusLabel}</span>
      </div>
      <h3>{site.name}</h3>
      <div className="portfolio-meter">
        <i style={{ width: `${Math.min(100, Math.max(12, site.energy * 2))}%` }} />
      </div>
      <div className="portfolio-facts">
        <div>
          <span>{t('energyKwh')}</span>
          <strong>{formatEnergy(site.energy)}</strong>
        </div>
        <div>
          <span>{t('cost')}</span>
          <strong>{formatCost(site.cost)}</strong>
        </div>
        <div>
          <span>{t('devices')}</span>
          <strong>{site.devices.size}</strong>
        </div>
        <div>
          <span>{t('alerts')}</span>
          <strong>{site.alerts}</strong>
        </div>
      </div>
    </article>
  )
}

const RecentAlerts = ({ alerts, t, formatEnergy, formatCost, formatDateTime }) => (
  <section style={cardStyle}>
    <ChartHeader title={t('recentAlerts')} subtitle={t('latestAnomalies')} badge={`${alerts.length} ${t('items')}`} danger={alerts.length > 0} />
    {alerts.length > 0 ? (
      <div style={{ display: 'grid', gap: '10px' }}>
        {alerts.map((alert) => (
          <div key={alert.id} style={{ padding: '12px', borderRadius: '8px', border: `1px solid ${colors.borderColor}`, backgroundColor: colors.surfaceMuted }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', marginBottom: '6px' }}>
              <strong style={{ color: colors.dark }}>{alert.device_name}</strong>
              <span style={badgeStyles.error}>{t('anomaly')}</span>
            </div>
            <div style={{ color: colors.gray, fontSize: '13px' }}>{alert.area} · {formatDateTime(alert.timestamp)}</div>
            <div style={{ color: colors.darkMedium, fontSize: '13px', marginTop: '6px' }}>
              {formatEnergy(alert.energy_kwh)} · {formatCost(alert.cost)}
            </div>
          </div>
        ))}
      </div>
    ) : (
      <EmptyState title={t('noActiveAlerts')} description={t('allWithinThresholds')} />
    )}
  </section>
)

const NextWeekForecast = ({ analysis, t, language, formatEnergy, formatCost, mlLoading = false }) => {
  const formatDate = (value) => new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
    month: '2-digit',
    day: '2-digit',
    weekday: 'short'
  }).format(new Date(value))

  if (!analysis.hasData) {
    return (
      <section style={{ ...cardStyle, marginBottom: '22px' }}>
        <EmptyState title={t('nextWeekForecast')} description={t('forecastEmpty')} />
      </section>
    )
  }

  const riskBadge = analysis.riskLevel === 'high'
    ? badgeStyles.error
    : analysis.riskLevel === 'medium'
      ? badgeStyles.warning
      : badgeStyles.success
  const confidenceLabel = analysis.confidence === 'high' ? t('confidenceHigh') : analysis.confidence === 'medium' ? t('confidenceMedium') : t('confidenceLow')
  const riskLabel = analysis.riskLevel === 'high' ? t('highRisk') : analysis.riskLevel === 'medium' ? t('mediumRisk') : t('lowRisk')
  const suggestions = [
    t('forecastSuggestionPeak', { date: analysis.peakDay ? formatDate(analysis.peakDay.date) : '-', energy: formatEnergy(analysis.peakDay?.energy || 0) }),
    t('forecastSuggestionDevice', { device: analysis.topDevice?.name || '-', energy: formatEnergy(analysis.topDevice?.energy || 0) }),
    t('forecastSuggestionArea', { area: analysis.topArea?.name || '-', saving: formatCost(analysis.projectedSaving) })
  ]
  const explainChartData = [
    ...(analysis.historicalSeries || []).map((item) => ({
      date: item.date,
      actual: Number(item.actual_energy_kwh) || 0,
      forecast: null,
      p10: null,
      p90: null
    })),
    ...analysis.forecast.map((day) => ({
      date: day.date,
      actual: null,
      forecast: Number(day.p50 || day.energy) || 0,
      p10: Number(day.p10 || day.lowerEnergy) || 0,
      p90: Number(day.p90 || day.upperEnergy) || 0
    }))
  ]
  const featureBarData = (analysis.topFactors || analysis.featureImportance || []).slice(0, 10).map((item) => ({
    name: language === 'zh' ? (item.label || item.feature) : (item.label_en || item.feature),
    importance: Number(item.importance || 0)
  }))

  return (
    <section style={{ ...cardStyle, marginBottom: '22px', overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'flex-start', marginBottom: '18px', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ ...headingStyles.h2, marginBottom: '6px' }}>{t('nextWeekForecast')}</h2>
          <p style={{ margin: 0, color: colors.gray, lineHeight: 1.55 }}>{t('nextWeekForecastSubtitle')}</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <span style={riskBadge}>{riskLabel}</span>
          <span style={badgeStyles.info}>{confidenceLabel}</span>
          <span style={!analysis.fallbackUsed && analysis.model !== 'statistical_fallback_v3' ? badgeStyles.success : badgeStyles.warning}>
            {mlLoading
              ? (language === 'zh' ? '模型计算中' : 'Model running')
              : !analysis.fallbackUsed && analysis.model !== 'statistical_fallback_v3'
                ? (language === 'zh' ? `模型 ${analysis.bestModel || analysis.model} ${analysis.accuracyScore ?? '-'}%` : `Model ${analysis.bestModel || analysis.model} ${analysis.accuracyScore ?? '-'}%`)
                : (language === 'zh' ? '稳健统计模型' : 'Robust statistical model')}
          </span>
          {analysis.confidenceScore !== undefined && (
            <span style={badgeStyles.info}>{language === 'zh' ? `置信分 ${analysis.confidenceScore}` : `Confidence ${analysis.confidenceScore}`}</span>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(160px, 1fr))', gap: '14px', marginBottom: '18px' }}>
        <ForecastMetric label={t('projectedNextWeekEnergy')} value={formatEnergy(analysis.projectedEnergy)} />
        <ForecastMetric label={t('projectedNextWeekCost')} value={formatCost(analysis.projectedCost)} />
        <ForecastMetric label={t('peakForecastDay')} value={analysis.peakDay ? formatDate(analysis.peakDay.date) : '-'} />
        <ForecastMetric label={t('estimatedWeeklySaving')} value={formatCost(analysis.projectedSaving)} accent />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(280px, 0.65fr)', gap: '16px', marginBottom: '18px' }}>
        <div style={{ minHeight: 280, padding: '14px', borderRadius: '18px', background: 'rgba(3,13,20,0.28)', border: `1px solid ${colors.borderColor}` }}>
          <strong style={{ color: colors.darkMedium }}>{language === 'zh' ? '实际历史曲线 / 预测曲线 / 置信区间' : 'Actual history / forecast / confidence band'}</strong>
          <div style={{ height: 230, marginTop: '12px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={explainChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="date" tick={{ fill: colors.gray, fontSize: 10 }} />
                <YAxis tick={{ fill: colors.gray, fontSize: 10 }} />
                <Tooltip />
                <Area type="monotone" dataKey="p90" stroke="rgba(81,240,207,0.25)" fill="rgba(81,240,207,0.10)" connectNulls name="P90" />
                <Area type="monotone" dataKey="p10" stroke="rgba(81,240,207,0.18)" fill="rgba(3,13,20,0.22)" connectNulls name="P10" />
                <Area type="monotone" dataKey="actual" stroke={colors.primaryLight} fill="rgba(129,230,217,0.16)" connectNulls name={language === 'zh' ? '实际能耗' : 'Actual'} />
                <Area type="monotone" dataKey="forecast" stroke={colors.secondary} fill="rgba(94,234,212,0.24)" connectNulls name={language === 'zh' ? '预测能耗' : 'Forecast'} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div style={{ minHeight: 280, padding: '14px', borderRadius: '18px', background: 'rgba(3,13,20,0.28)', border: `1px solid ${colors.borderColor}` }}>
          <strong style={{ color: colors.darkMedium }}>{language === 'zh' ? 'Top 10 影响因素' : 'Top 10 forecast drivers'}</strong>
          <div style={{ height: 230, marginTop: '12px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={featureBarData} layout="vertical" margin={{ left: 8, right: 8, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis type="number" tick={{ fill: colors.gray, fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={96} tick={{ fill: colors.gray, fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="importance" fill={colors.primaryLight} radius={[0, 10, 10, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(300px, 0.8fr)', gap: '18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(84px, 1fr))', gap: '10px' }}>
          {analysis.forecast.map((day) => (
            <div key={day.date} style={{ padding: '12px', borderRadius: '16px', background: 'rgba(3,13,20,0.32)', border: `1px solid ${day.risk === 'high' ? 'rgba(255,92,122,0.28)' : colors.borderColor}` }}>
              <div style={{ color: colors.gray, fontSize: '12px', fontWeight: 900 }}>{formatDate(day.date)}</div>
              <strong style={{ display: 'block', color: colors.dark, marginTop: '8px', fontSize: '16px' }}>{formatEnergy(day.energy)}</strong>
              <span style={{ display: 'block', color: colors.gray, marginTop: '4px', fontSize: '12px' }}>{formatCost(day.cost)}</span>
              <small style={{ display: 'block', color: colors.primaryLight, marginTop: '6px', fontWeight: 900 }}>
                P10-P90 {formatEnergy(day.p10 || day.lowerEnergy || 0)} - {formatEnergy(day.p90 || day.upperEnergy || 0)}
              </small>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gap: '10px' }}>
          {analysis.fallbackUsed && (
            <div style={{ display: 'grid', gap: '8px', padding: '12px', borderRadius: '16px', background: 'rgba(255,183,77,0.12)', border: '1px solid rgba(255,183,77,0.28)' }}>
              <strong style={{ color: colors.darkMedium }}>
                {language === 'zh' ? '当前数据量不足，系统已使用稳健统计预测模型。' : 'Data is limited, so the system used the robust statistical forecast model.'}
              </strong>
            </div>
          )}
          {analysis.model && (
            <div style={{ display: 'grid', gap: '8px', padding: '12px', borderRadius: '16px', background: 'rgba(81,240,207,0.12)', border: '1px solid rgba(81,240,207,0.24)' }}>
              <strong style={{ color: colors.darkMedium }}>
                {language === 'zh' ? '预测模型解释' : 'Forecast model explanation'}
              </strong>
              {analysis.explanation && (
                <p style={{ margin: 0, color: colors.darkMedium, fontSize: '13px', lineHeight: 1.6 }}>{analysis.explanation}</p>
              )}
              <span style={{ color: colors.gray, fontSize: '12px', lineHeight: 1.5 }}>
                {language === 'zh'
                  ? `当前模型：${analysis.bestModel || analysis.method || analysis.model}；MAE ${analysis.accuracy?.mae ?? '-'}；RMSE ${analysis.accuracy?.rmse ?? '-'}；MAPE ${analysis.accuracy?.mape ?? analysis.backtest?.mape ?? '-'}%；sMAPE ${analysis.accuracy?.smape ?? analysis.backtest?.smape ?? '-'}%。`
                  : `Model: ${analysis.bestModel || analysis.method || analysis.model}; MAE ${analysis.accuracy?.mae ?? '-'}; RMSE ${analysis.accuracy?.rmse ?? '-'}; MAPE ${analysis.accuracy?.mape ?? analysis.backtest?.mape ?? '-'}%; sMAPE ${analysis.accuracy?.smape ?? analysis.backtest?.smape ?? '-'}%.`}
              </span>
              {analysis.lowConfidenceReasons?.length > 0 && (
                <span style={{ color: colors.warning || '#fbbf24', fontSize: '12px', lineHeight: 1.5 }}>
                  {language === 'zh' ? '置信度说明' : 'Confidence notes'}: {analysis.lowConfidenceReasons.slice(0, 2).join(' / ')}
                </span>
              )}
              {analysis.featureImportance?.length > 0 && (
                <span style={{ color: colors.primaryLight, fontSize: '12px', fontWeight: 900 }}>
                  {language === 'zh' ? '重要特征' : 'Top features'}: {analysis.featureImportance.slice(0, 10).map((item) => item.feature).join(', ')}
                </span>
              )}
              {analysis.backtest?.model_comparison?.length > 0 && (
                <span style={{ color: colors.gray, fontSize: '12px', lineHeight: 1.5 }}>
                  {language === 'zh' ? '候选模型' : 'Candidates'}: {analysis.backtest.model_comparison.slice(0, 4).map((item) => `${item.model} sMAPE ${item.smape}`).join(' / ')}
                </span>
              )}
            </div>
          )}
          {suggestions.map((suggestion, index) => (
            <div key={suggestion} style={{ display: 'grid', gridTemplateColumns: '34px 1fr', gap: '10px', alignItems: 'center', padding: '12px', borderRadius: '16px', background: colors.surfaceMuted, border: `1px solid ${colors.borderColor}` }}>
              <span style={{ width: '34px', height: '34px', borderRadius: '12px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: colors.secondaryLight, color: colors.secondary, fontWeight: 950 }}>{index + 1}</span>
              <strong style={{ color: colors.darkMedium, lineHeight: 1.5 }}>{suggestion}</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const ForecastMetric = ({ label, value, accent = false }) => (
  <div style={{ padding: '16px', borderRadius: '18px', background: accent ? 'rgba(81,240,207,0.12)' : 'rgba(3,13,20,0.28)', border: `1px solid ${accent ? 'rgba(81,240,207,0.22)' : colors.borderColor}` }}>
    <p style={{ margin: '0 0 8px', color: accent ? colors.primaryLight : colors.gray, fontSize: '12px', fontWeight: 950 }}>{label}</p>
    <strong style={{ color: colors.dark, fontSize: '20px', lineHeight: 1.2 }}>{value}</strong>
  </div>
)

const StatusCard = ({ score, totalRecords, alertCount, t }) => (
  <section style={cardStyle}>
    <h2 style={headingStyles.h2}>{t('systemStatus')}</h2>
    <div style={{ display: 'grid', placeItems: 'center', padding: '12px 0 18px' }}>
      <strong style={{ fontSize: '42px', color: score >= 85 ? colors.success : colors.warning }}>{score}</strong>
      <div style={{ color: colors.gray, fontSize: '12px', fontWeight: 900 }}>{t('health')}</div>
    </div>
    <StatusLine label={t('recordsMonitored')} value={totalRecords} />
    <StatusLine label={t('activeAlerts')} value={alertCount} danger={alertCount > 0} />
  </section>
)

const StatusLine = ({ label, value, danger = false }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: `1px solid ${colors.borderColor}` }}>
    <span style={{ color: colors.gray, fontWeight: 800 }}>{label}</span>
    <strong style={{ color: danger ? colors.error : colors.dark }}>{value}</strong>
  </div>
)

const RankingTable = ({ rows, t, formatEnergy, formatCost }) => (
  rows.length > 0 ? (
    <div style={{ overflowX: 'auto', border: `1px solid ${colors.borderColor}`, borderRadius: '8px' }}>
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={tableHeaderStyle}>{t('rank')}</th>
            <th style={tableHeaderStyle}>{t('deviceName')}</th>
            <th style={tableHeaderStyle}>{t('energyKwh')}</th>
            <th style={tableHeaderStyle}>{t('cost')}</th>
            <th style={tableHeaderStyle}>{t('alerts')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.name}>
              <td style={tableCellStyle}>{index + 1}</td>
              <td style={tableCellStyle}><strong>{row.name}</strong></td>
              <td style={tableCellStyle}>{formatEnergy(row.energy)}</td>
              <td style={tableCellStyle}>{formatCost(row.cost)}</td>
              <td style={tableCellStyle}>
                <span style={row.alerts > 0 ? badgeStyles.error : badgeStyles.success}>{row.alerts}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <EmptyState title={t('noDeviceData')} />
  )
)

export default Dashboard
