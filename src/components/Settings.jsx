import { useEffect, useState } from 'react'
import AppShell from './AppShell.jsx'
import Notification from './Notification.jsx'
import { useData } from '../contexts/DataContext.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles, cardStyle, inputStyle, headingStyles } from '../styles/GlobalStyles.js'

const Settings = () => {
  const { settings, updateSettings, resetSettings } = useData()
  const { language, t } = useLanguage()
  const [notification, setNotification] = useState(null)
  const [formData, setFormData] = useState({
    highEnergyThreshold: settings.highEnergyThreshold,
    highCostThreshold: settings.highCostThreshold,
    defaultExportFilename: settings.defaultExportFilename
  })

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((current) => ({
      ...current,
      [name]: name === 'defaultExportFilename' ? value : Number.parseFloat(value)
    }))
  }

  const handleSave = () => {
    updateSettings(formData)
    setNotification({ type: 'success', message: t('settingsSaved') })
  }

  const handleReset = () => {
    resetSettings()
    setFormData({
      highEnergyThreshold: 15,
      highCostThreshold: 10,
      defaultExportFilename: t('defaultFileName')
    })
    setNotification({ type: 'success', message: t('settingsReset') })
  }

  useEffect(() => {
    setFormData((current) => {
      if (language === 'zh' && current.defaultExportFilename === 'energy_data') {
        return { ...current, defaultExportFilename: '能耗数据' }
      }
      if (language === 'en' && current.defaultExportFilename === '能耗数据') {
        return { ...current, defaultExportFilename: 'energy_data' }
      }
      return current
    })
  }, [language])

  return (
    <AppShell title={t('settings')} subtitle={t('systemSettings')}>
      {notification && <Notification type={notification.type} message={notification.message} onClose={() => setNotification(null)} />}
      <section style={{ ...cardStyle, maxWidth: '680px' }}>
        <h2 style={headingStyles.h2}>{t('systemSettings')}</h2>
        <div style={{ display: 'grid', gap: '18px' }}>
          <label>
            {t('highEnergyThreshold')}
            <input type="number" name="highEnergyThreshold" value={formData.highEnergyThreshold} onChange={handleChange} min="0" step="0.1" style={inputStyle} />
          </label>
          <label>
            {t('highCostThreshold')}
            <input type="number" name="highCostThreshold" value={formData.highCostThreshold} onChange={handleChange} min="0" step="0.01" style={inputStyle} />
          </label>
          <label>
            {t('defaultExportFilename')}
            <input type="text" name="defaultExportFilename" value={formData.defaultExportFilename} onChange={handleChange} style={inputStyle} />
          </label>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button type="button" style={buttonStyles.primary} onClick={handleSave}>{t('saveSettings')}</button>
            <button type="button" style={buttonStyles.outline} onClick={handleReset}>{t('resetToDefault')}</button>
          </div>
        </div>
      </section>
    </AppShell>
  )
}

export default Settings
