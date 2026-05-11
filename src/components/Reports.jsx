import AppShell from './AppShell.jsx'
import EmptyState from './EmptyState.jsx'
import { useData } from '../contexts/DataContext.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles, cardStyle, headingStyles, tableStyle, tableHeaderStyle, tableCellStyle, statCardStyle } from '../styles/GlobalStyles.js'

const Reports = () => {
  const { getFilteredData, getStatistics, exportCSV } = useData()
  const { language, t } = useLanguage()
  const data = getFilteredData()
  const stats = getStatistics()
  const formatEnergy = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('kwhChinese')}` : `${value.toFixed(2)} kWh`
  const formatCost = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('yuan')}` : `$${value.toFixed(2)}`

  const topAreas = Object.values(data.reduce((map, item) => {
    map[item.area] = map[item.area] || { name: item.area, energy: 0 }
    map[item.area].energy += item.energy_kwh
    return map
  }, {})).sort((a, b) => b.energy - a.energy).slice(0, 5)

  const topDevices = Object.values(data.reduce((map, item) => {
    map[item.device_name] = map[item.device_name] || { name: item.device_name, energy: 0 }
    map[item.device_name].energy += item.energy_kwh
    return map
  }, {})).sort((a, b) => b.energy - a.energy).slice(0, 5)
  const realDataSources = Object.values(data.reduce((map, item) => {
    const isRealPvdaq = String(item.area || '').includes('NREL PVDAQ') || String(item.remark || '').includes('Real NREL PVDAQ')
    if (!isRealPvdaq) return map
    const key = item.area || 'NREL PVDAQ'
    map[key] = map[key] || { name: key, records: 0, energy: 0, cost: 0, devices: new Set(), first: item.timestamp, last: item.timestamp }
    map[key].records += 1
    map[key].energy += Number(item.energy_kwh || 0)
    map[key].cost += Number(item.cost || 0)
    map[key].devices.add(item.device_name)
    if (new Date(item.timestamp) < new Date(map[key].first)) map[key].first = item.timestamp
    if (new Date(item.timestamp) > new Date(map[key].last)) map[key].last = item.timestamp
    return map
  }, {})).map((source) => ({ ...source, devices: source.devices.size }))

  const exportPrintableReport = () => {
    const today = new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US').format(new Date())
    const rows = [
      [language === 'zh' ? '总能耗' : 'Total energy', formatEnergy(stats.totalEnergy)],
      [language === 'zh' ? '总费用' : 'Total cost', formatCost(stats.totalCost)],
      [language === 'zh' ? '设备数量' : 'Devices', stats.deviceCount],
      [language === 'zh' ? '异常数量' : 'Anomalies', stats.anomalyCount]
    ]
    const html = `<!doctype html>
<html lang="${language === 'zh' ? 'zh-CN' : 'en'}">
<head>
  <meta charset="utf-8" />
  <title>Energy Orbit Report</title>
  <style>
    body { font-family: Arial, sans-serif; color: #10222c; padding: 36px; line-height: 1.6; }
    h1 { font-size: 34px; margin: 0 0 6px; }
    h2 { margin-top: 28px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #d8e5ea; padding: 10px; text-align: left; }
    th { background: #eaf7f6; }
    .note { color: #5c7078; }
  </style>
</head>
<body>
  <h1>${language === 'zh' ? 'Energy Orbit 管理层能耗报告' : 'Energy Orbit Management Report'}</h1>
  <p class="note">${language === 'zh' ? '生成日期' : 'Generated'}：${today}</p>
  <h2>${language === 'zh' ? '核心指标' : 'Key metrics'}</h2>
  <table>${rows.map(([label, value]) => `<tr><th>${label}</th><td>${value}</td></tr>`).join('')}</table>
  <h2>${language === 'zh' ? '高能耗区域' : 'Top energy areas'}</h2>
  <table><tr><th>${t('area')}</th><th>${t('energyKwh')}</th></tr>${topAreas.map((row) => `<tr><td>${row.name}</td><td>${formatEnergy(row.energy)}</td></tr>`).join('')}</table>
  <h2>${language === 'zh' ? '高能耗设备' : 'Top energy devices'}</h2>
  <table><tr><th>${t('deviceName')}</th><th>${t('energyKwh')}</th></tr>${topDevices.map((row) => `<tr><td>${row.name}</td><td>${formatEnergy(row.energy)}</td></tr>`).join('')}</table>
  <p class="note">${language === 'zh' ? '提示：打开此文件后可在浏览器中选择“打印 / 另存为 PDF”。' : 'Tip: open this file and choose Print / Save as PDF in the browser.'}</p>
</body>
</html>`
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'energy-orbit-management-report.html'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <AppShell
      title={t('reports')}
      subtitle={t('reportSummary')}
      actions={(
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" style={buttonStyles.secondary} onClick={exportPrintableReport}>
            {language === 'zh' ? '导出 PDF 报告' : 'Export PDF report'}
          </button>
          <button type="button" style={buttonStyles.secondary} onClick={exportCSV}>{t('exportCSV')}</button>
        </div>
      )}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '18px', marginBottom: '24px' }}>
        <div style={statCardStyle}><p>{t('totalEnergy')}</p><strong>{formatEnergy(stats.totalEnergy)}</strong></div>
        <div style={statCardStyle}><p>{t('totalCost')}</p><strong>{formatCost(stats.totalCost)}</strong></div>
        <div style={statCardStyle}><p>{t('totalDevices')}</p><strong>{stats.deviceCount}</strong></div>
        <div style={statCardStyle}><p>{t('totalAnomalies')}</p><strong>{stats.anomalyCount}</strong></div>
      </div>

      <RealDataReportCard
        language={language}
        sources={realDataSources}
        formatEnergy={formatEnergy}
        formatCost={formatCost}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        <ReportTable title={t('area')} nameHeader={t('area')} rows={topAreas} t={t} formatEnergy={formatEnergy} />
        <ReportTable title={t('deviceName')} nameHeader={t('deviceName')} rows={topDevices} t={t} formatEnergy={formatEnergy} />
      </div>
    </AppShell>
  )
}

const ReportTable = ({ title, nameHeader, rows, t, formatEnergy }) => (
  <section style={cardStyle}>
    <h2 style={headingStyles.h2}>{title}</h2>
    {rows.length > 0 ? (
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={tableHeaderStyle}>{nameHeader}</th>
            <th style={tableHeaderStyle}>{t('energyKwh')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td style={tableCellStyle}>{row.name}</td>
              <td style={tableCellStyle}>{formatEnergy(row.energy)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ) : (
      <EmptyState title={t('noData')} />
    )}
  </section>
)

const RealDataReportCard = ({ language, sources, formatEnergy, formatCost }) => {
  const text = language === 'zh'
    ? {
        title: '真实数据源报告',
        subtitle: '这里单独列出已经接入系统的公开真实能源数据，便于客户确认数据不是纯演示造数。',
        source: '来源',
        records: '记录数',
        devices: '设备数',
        energy: '能量',
        cost: '金额',
        period: '时间范围',
        empty: '暂无真实数据源，请先导入 PVDAQ、真实电表、BMS 或 API 网关数据。'
      }
    : {
        title: 'Real Data Source Report',
        subtitle: 'This section separates connected public real-world energy data from pure demo records for buyer confidence.',
        source: 'Source',
        records: 'Records',
        devices: 'Devices',
        energy: 'Energy',
        cost: 'Value',
        period: 'Period',
        empty: 'No real data source yet. Import PVDAQ, real meter, BMS, or API gateway data first.'
      }
  const formatDate = (value) => new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US').format(new Date(value))

  return (
    <section style={{ ...cardStyle, marginBottom: '24px' }}>
      <h2 style={{ ...headingStyles.h2, marginBottom: '6px' }}>{text.title}</h2>
      <p style={{ margin: '0 0 16px', color: '#8aa6af' }}>{text.subtitle}</p>
      {sources.length > 0 ? (
        <table style={tableStyle}>
          <thead>
            <tr>
              <th style={tableHeaderStyle}>{text.source}</th>
              <th style={tableHeaderStyle}>{text.records}</th>
              <th style={tableHeaderStyle}>{text.devices}</th>
              <th style={tableHeaderStyle}>{text.energy}</th>
              <th style={tableHeaderStyle}>{text.cost}</th>
              <th style={tableHeaderStyle}>{text.period}</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((source) => (
              <tr key={source.name}>
                <td style={tableCellStyle}>{source.name}</td>
                <td style={tableCellStyle}>{source.records}</td>
                <td style={tableCellStyle}>{source.devices}</td>
                <td style={tableCellStyle}>{formatEnergy(source.energy)}</td>
                <td style={tableCellStyle}>{formatCost(source.cost)}</td>
                <td style={tableCellStyle}>{formatDate(source.first)} - {formatDate(source.last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <EmptyState title={text.empty} />
      )}
    </section>
  )
}

export default Reports
