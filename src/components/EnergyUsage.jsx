import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import AppShell from './AppShell.jsx'
import EmptyState from './EmptyState.jsx'
import { useData } from '../contexts/DataContext.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles, cardStyle, inputStyle, headingStyles } from '../styles/GlobalStyles.js'

const colors = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2']

const EnergyUsage = () => {
  const { filters, updateFilters, resetFilters, getFilteredData, getAreas, getDevices } = useData()
  const { t } = useLanguage()
  const data = getFilteredData()
  const areas = getAreas()
  const devices = getDevices()

  const byArea = Object.values(data.reduce((map, item) => {
    map[item.area] = map[item.area] || { area: item.area, energy: 0 }
    map[item.area].energy += item.energy_kwh
    return map
  }, {}))

  const byDevice = Object.values(data.reduce((map, item) => {
    map[item.device_name] = map[item.device_name] || { device: item.device_name, energy: 0 }
    map[item.device_name].energy += item.energy_kwh
    return map
  }, {}))

  const handleFilterChange = (event) => updateFilters({ [event.target.name]: event.target.value })

  return (
    <AppShell title={t('energyUsage')} subtitle={t('filter')}>
      <section style={{ ...cardStyle, marginBottom: '24px' }}>
        <h2 style={headingStyles.h2}>{t('filter')}</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
          <input type="date" name="startDate" value={filters.startDate} onChange={handleFilterChange} style={inputStyle} aria-label={t('startDate')} />
          <input type="date" name="endDate" value={filters.endDate} onChange={handleFilterChange} style={inputStyle} aria-label={t('endDate')} />
          <select name="area" value={filters.area} onChange={handleFilterChange} style={inputStyle}>
            <option value="">{t('allAreas')}</option>
            {areas.map((area) => <option key={area} value={area}>{area}</option>)}
          </select>
          <select name="device_name" value={filters.device_name} onChange={handleFilterChange} style={inputStyle}>
            <option value="">{t('allDevices')}</option>
            {devices.map((device) => <option key={device} value={device}>{device}</option>)}
          </select>
          <button type="button" onClick={resetFilters} style={buttonStyles.outline}>{t('resetFilters')}</button>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        <section style={cardStyle}>
          <h2 style={headingStyles.h2}>{t('area')}</h2>
          <div style={{ height: '340px' }}>
            {byArea.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byArea}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="area" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="energy" name={t('energyKwh')} fill="#2563eb" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title={t('noData')} />
            )}
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={headingStyles.h2}>{t('deviceName')}</h2>
          <div style={{ height: '340px' }}>
            {byDevice.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byDevice} dataKey="energy" nameKey="device" outerRadius={110} label>
                    {byDevice.map((entry, index) => <Cell key={entry.device} fill={colors[index % colors.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title={t('noData')} />
            )}
          </div>
        </section>
      </div>
    </AppShell>
  )
}

export default EnergyUsage
