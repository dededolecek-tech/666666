import AppShell from './AppShell.jsx'
import EmptyState from './EmptyState.jsx'
import { useData } from '../contexts/DataContext.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { cardStyle, headingStyles, tableStyle, tableHeaderStyle, tableCellStyle, badgeStyles } from '../styles/GlobalStyles.js'

const Devices = () => {
  const { getFilteredData, isAnomaly } = useData()
  const { language, t } = useLanguage()
  const data = getFilteredData()
  const formatEnergy = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('kwhChinese')}` : `${value.toFixed(2)} kWh`
  const formatCost = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('yuan')}` : `$${value.toFixed(2)}`

  const devices = Object.values(data.reduce((map, item) => {
    map[item.device_name] = map[item.device_name] || {
      name: item.device_name,
      area: item.area,
      energy: 0,
      cost: 0,
      records: 0,
      anomalies: 0
    }
    map[item.device_name].energy += item.energy_kwh
    map[item.device_name].cost += item.cost
    map[item.device_name].records += 1
    if (isAnomaly(item)) map[item.device_name].anomalies += 1
    return map
  }, {})).sort((a, b) => b.energy - a.energy)
  const totalEnergy = devices.reduce((sum, device) => sum + device.energy, 0)
  const totalCost = devices.reduce((sum, device) => sum + device.cost, 0)
  const riskDevices = devices.filter((device) => device.anomalies > 0).length
  const monitoredAreas = new Set(data.map((item) => item.area)).size
  const getDeviceLevel = (device) => {
    if (device.anomalies >= 2) return language === 'zh' ? '重点巡检' : 'Priority inspection'
    if (device.anomalies === 1) return language === 'zh' ? '观察中' : 'Watch'
    return language === 'zh' ? '运行正常' : 'Healthy'
  }

  return (
    <AppShell title={t('devices')} subtitle={t('deviceSummary')}>
      <section className="alert-command-grid">
        <DeviceSummary label={language === 'zh' ? '设备总数' : 'Total devices'} value={devices.length} />
        <DeviceSummary label={language === 'zh' ? '风险设备' : 'Risk devices'} value={riskDevices} danger={riskDevices > 0} />
        <DeviceSummary label={language === 'zh' ? '覆盖区域' : 'Covered areas'} value={monitoredAreas} />
        <DeviceSummary label={language === 'zh' ? '累计费用' : 'Total cost'} value={formatCost(totalCost)} />
      </section>
      <section style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '14px', alignItems: 'flex-start', marginBottom: '16px', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ ...headingStyles.h2, marginBottom: '4px' }}>{language === 'zh' ? '设备资产健康排行' : 'Device Asset Health Ranking'}</h2>
            <p style={{ margin: 0, color: '#8aa6af', lineHeight: 1.6 }}>
              {language === 'zh' ? `累计监控 ${formatEnergy(totalEnergy)}，按能耗、费用和异常次数排序。` : `Monitoring ${formatEnergy(totalEnergy)} in total, ranked by energy, spend, and anomaly count.`}
            </p>
          </div>
          <span style={riskDevices > 0 ? badgeStyles.warning : badgeStyles.success}>
            {riskDevices > 0 ? (language === 'zh' ? '存在风险设备' : 'Risk devices found') : (language === 'zh' ? '全部正常' : 'All healthy')}
          </span>
        </div>
        {devices.length > 0 ? (
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={tableHeaderStyle}>{t('deviceName')}</th>
                <th style={tableHeaderStyle}>{t('area')}</th>
                <th style={tableHeaderStyle}>{t('totalEnergy')}</th>
                <th style={tableHeaderStyle}>{t('totalCost')}</th>
                <th style={tableHeaderStyle}>{t('records')}</th>
                <th style={tableHeaderStyle}>{t('status')}</th>
                <th style={tableHeaderStyle}>{language === 'zh' ? '运维建议' : 'Ops suggestion'}</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((device) => (
                <tr key={device.name}>
                  <td style={tableCellStyle}>{device.name}</td>
                  <td style={tableCellStyle}>{device.area}</td>
                  <td style={tableCellStyle}>{formatEnergy(device.energy)}</td>
                  <td style={tableCellStyle}>{formatCost(device.cost)}</td>
                  <td style={tableCellStyle}>{device.records}</td>
                  <td style={tableCellStyle}>
                    <span style={device.anomalies > 0 ? badgeStyles.error : badgeStyles.success}>
                      {device.anomalies > 0 ? t('anomaly') : t('normal')}
                    </span>
                  </td>
                  <td style={tableCellStyle}>{getDeviceLevel(device)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState title={t('noData')} />
        )}
      </section>
    </AppShell>
  )
}

const DeviceSummary = ({ label, value, danger = false }) => (
  <div className="alert-summary-card">
    <span>{label}</span>
    <strong className={danger ? 'danger' : ''}>{value}</strong>
  </div>
)

export default Devices
