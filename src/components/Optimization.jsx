import { Link } from 'react-router-dom'
import AppShell from './AppShell.jsx'
import EmptyState from './EmptyState.jsx'
import { useData } from '../contexts/DataContext.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { badgeStyles, buttonStyles, cardStyle, colors, headingStyles, statCardStyle } from '../styles/GlobalStyles.js'
import { analyzeNextWeek } from '../utils/energyForecast.js'

const sumBy = (data, key) => Object.values(data.reduce((map, item) => {
  const name = item[key] || '-'
  map[name] = map[name] || { name, energy: 0, cost: 0, records: 0, anomalies: 0 }
  map[name].energy += item.energy_kwh
  map[name].cost += item.cost
  map[name].records += 1
  return map
}, {}))

const Optimization = () => {
  const { getFilteredData, getAnomalies, settings } = useData()
  const { language, t } = useLanguage()
  const data = getFilteredData()
  const anomalies = getAnomalies()
  const formatEnergy = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('kwhChinese')}` : `${value.toFixed(2)} kWh`
  const formatCost = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('yuan')}` : `$${value.toFixed(2)}`

  const totalEnergy = data.reduce((sum, item) => sum + item.energy_kwh, 0)
  const totalCost = data.reduce((sum, item) => sum + item.cost, 0)
  const nextWeekAnalysis = analyzeNextWeek(data, settings)
  const anomalyRatio = data.length > 0 ? anomalies.length / data.length : 0
  const optimizationScore = data.length === 0 ? 100 : Math.max(0, Math.round(100 - anomalyRatio * 45 - Math.min(totalEnergy / Math.max(data.length, 1), 30)))
  const savingRate = anomalyRatio > 0.18 ? 0.18 : anomalyRatio > 0.08 ? 0.12 : 0.08
  const estimatedMonthlySaving = totalCost * savingRate

  const byDevice = sumBy(data, 'device_name').map((device) => ({
    ...device,
    anomalies: anomalies.filter((item) => item.device_name === device.name).length
  })).sort((a, b) => b.energy - a.energy)

  const byArea = sumBy(data, 'area').map((area) => ({
    ...area,
    anomalies: anomalies.filter((item) => item.area === area.name).length
  })).sort((a, b) => b.energy - a.energy)

  const focusDevice = byDevice[0]
  const focusArea = byArea[0]
  const riskLevel = nextWeekAnalysis.riskLevel === 'high' ? t('highImpact') : nextWeekAnalysis.riskLevel === 'medium' ? t('mediumImpact') : t('lowImpact')

  const actions = [
    {
      title: t('recommendationOne'),
      impact: focusDevice?.anomalies > 0 || focusDevice?.energy > totalEnergy * 0.3 ? t('highImpact') : t('mediumImpact')
    },
    {
      title: t('recommendationTwo'),
      impact: anomalies.length > 0 ? t('highImpact') : t('lowImpact')
    },
    {
      title: t('recommendationThree'),
      impact: focusArea?.energy > totalEnergy * 0.35 ? t('mediumImpact') : t('lowImpact')
    },
    {
      title: t('recommendationFour'),
      impact: settings.highEnergyThreshold <= 0 || settings.highCostThreshold <= 0 ? t('highImpact') : t('mediumImpact')
    }
  ]

  return (
    <AppShell
      title={t('optimization')}
      subtitle={t('optimizationSubtitle')}
      actions={<Link to="/data-management" style={buttonStyles.secondary}>{t('uploadSpreadsheet')}</Link>}
    >
      {data.length === 0 ? (
        <EmptyState
          title={t('optimization')}
          description={t('optimizationEmpty')}
          actionLabel={t('dataManagement')}
          onAction={() => window.location.assign('/data-management')}
        />
      ) : (
        <>
          <section style={{
            ...cardStyle,
            marginBottom: '22px',
            padding: '28px',
            background: `radial-gradient(circle at 84% 18%, rgba(213, 138, 42, 0.22), transparent 18rem), linear-gradient(135deg, ${colors.primaryDark}, ${colors.primary})`,
            color: colors.white,
            border: 'none',
            overflow: 'hidden'
          }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(240px, 0.4fr)', gap: '24px', alignItems: 'center' }}>
              <div>
                <span style={{ display: 'inline-flex', padding: '6px 12px', borderRadius: '999px', background: 'rgba(255,251,242,0.12)', fontSize: '12px', fontWeight: 950 }}>
                  {t('opportunityMap')}
                </span>
                <h2 style={{ fontSize: '34px', lineHeight: 1.08, letterSpacing: '-0.05em', margin: '16px 0 10px' }}>
                  {t('focusDevice')}: {focusDevice?.name || '-'}
                </h2>
                <p style={{ color: 'rgba(255,251,242,0.72)', lineHeight: 1.7, margin: 0 }}>
                  {t('focusArea')}: {focusArea?.name || '-'} / {t('riskLevel')}: {riskLevel}
                </p>
              </div>
              <div style={{ textAlign: 'center', padding: '22px', borderRadius: '24px', background: 'rgba(255,251,242,0.1)', border: '1px solid rgba(255,251,242,0.16)' }}>
                <strong style={{ display: 'block', fontSize: '54px', letterSpacing: '-0.08em' }}>{optimizationScore}</strong>
                <span style={{ color: 'rgba(255,251,242,0.7)', fontWeight: 900 }}>{t('optimizationScore')}</span>
              </div>
            </div>
          </section>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(180px, 1fr))', gap: '18px', marginBottom: '22px' }}>
            <InsightTile label={t('baselineInsight')} value={`${data.length} ${t('records')}`} />
            <InsightTile label={t('totalEnergy')} value={formatEnergy(totalEnergy)} />
            <InsightTile label={t('projectedNextWeekEnergy')} value={formatEnergy(nextWeekAnalysis.projectedEnergy)} />
            <InsightTile label={t('estimatedWeeklySaving')} value={formatCost(nextWeekAnalysis.projectedSaving || estimatedMonthlySaving / 4)} accent />
          </div>

          <section style={{ ...cardStyle, marginBottom: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'flex-start', marginBottom: '16px', flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ ...headingStyles.h2, marginBottom: '5px' }}>{t('nextWeekImprovementPlan')}</h2>
                <p style={{ margin: 0, color: colors.gray, lineHeight: 1.55 }}>
                  {t('nextWeekImprovementSubtitle')}
                </p>
              </div>
              <span style={nextWeekAnalysis.riskLevel === 'high' ? badgeStyles.error : nextWeekAnalysis.riskLevel === 'medium' ? badgeStyles.warning : badgeStyles.success}>
                {nextWeekAnalysis.riskLevel === 'high' ? t('highRisk') : nextWeekAnalysis.riskLevel === 'medium' ? t('mediumRisk') : t('lowRisk')}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(220px, 1fr))', gap: '14px' }}>
              <PlanCard index={1} title={t('peakControlPlan')} detail={t('forecastSuggestionPeak', { date: nextWeekAnalysis.peakDay?.date || '-', energy: formatEnergy(nextWeekAnalysis.peakDay?.energy || 0) })} />
              <PlanCard index={2} title={t('deviceControlPlan')} detail={t('forecastSuggestionDevice', { device: nextWeekAnalysis.topDevice?.name || '-', energy: formatEnergy(nextWeekAnalysis.topDevice?.energy || 0) })} />
              <PlanCard index={3} title={t('areaControlPlan')} detail={t('forecastSuggestionArea', { area: nextWeekAnalysis.topArea?.name || '-', saving: formatCost(nextWeekAnalysis.projectedSaving) })} />
            </div>
          </section>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(340px, 0.8fr)', gap: '22px' }}>
            <section style={cardStyle}>
              <h2 style={headingStyles.h2}>{t('priorityActions')}</h2>
              <div style={{ display: 'grid', gap: '12px' }}>
                {actions.map((action, index) => (
                  <div key={action.title} style={{ display: 'grid', gridTemplateColumns: '42px 1fr auto', gap: '14px', alignItems: 'center', padding: '16px', borderRadius: '18px', background: colors.surfaceMuted, border: `1px solid ${colors.borderColor}` }}>
                    <span style={{ width: '42px', height: '42px', borderRadius: '15px', background: colors.secondaryLight, color: '#6b3b0b', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 950 }}>
                      {index + 1}
                    </span>
                    <strong style={{ color: colors.darkMedium, lineHeight: 1.55 }}>{action.title}</strong>
                    <span style={action.impact === t('highImpact') ? badgeStyles.warning : badgeStyles.info}>{action.impact}</span>
                  </div>
                ))}
              </div>
            </section>

            <section style={cardStyle}>
              <h2 style={headingStyles.h2}>{t('actionChecklist')}</h2>
              <OpportunityRow label={t('focusDevice')} value={focusDevice?.name || '-'} detail={focusDevice ? formatEnergy(focusDevice.energy) : '-'} />
              <OpportunityRow label={t('focusArea')} value={focusArea?.name || '-'} detail={focusArea ? formatEnergy(focusArea.energy) : '-'} />
              <OpportunityRow label={t('totalAnomalies')} value={anomalies.length} detail={`${(anomalyRatio * 100).toFixed(1)}%`} />
              <OpportunityRow label={t('highEnergyThreshold')} value={formatEnergy(settings.highEnergyThreshold)} detail={t('settings')} />
            </section>
          </div>
        </>
      )}
    </AppShell>
  )
}

const InsightTile = ({ label, value, accent = false }) => (
  <div style={{ ...statCardStyle, minHeight: '124px' }}>
    <p style={{ margin: 0, color: accent ? colors.secondary : colors.gray, fontSize: '12px', fontWeight: 950 }}>{label}</p>
    <strong style={{ color: accent ? colors.primary : colors.dark, fontSize: '28px', lineHeight: 1.15 }}>{value}</strong>
  </div>
)

const PlanCard = ({ index, title, detail }) => (
  <div style={{ padding: '16px', borderRadius: '18px', background: colors.surfaceMuted, border: `1px solid ${colors.borderColor}` }}>
    <span style={{ width: '36px', height: '36px', borderRadius: '13px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: colors.secondaryLight, color: colors.secondary, fontWeight: 950 }}>
      {index}
    </span>
    <h3 style={{ ...headingStyles.h3, color: colors.dark, margin: '12px 0 8px' }}>{title}</h3>
    <p style={{ margin: 0, color: colors.darkMedium, lineHeight: 1.6, fontWeight: 800 }}>{detail}</p>
  </div>
)

const OpportunityRow = ({ label, value, detail }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '14px', padding: '14px 0', borderTop: `1px solid ${colors.borderColor}` }}>
    <div>
      <div style={{ color: colors.gray, fontSize: '12px', fontWeight: 950 }}>{label}</div>
      <strong style={{ color: colors.dark, display: 'block', marginTop: '4px' }}>{value}</strong>
    </div>
    <span style={{ color: colors.darkMedium, fontWeight: 900 }}>{detail}</span>
  </div>
)

export default Optimization
