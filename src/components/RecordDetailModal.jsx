import { badgeStyles, buttonStyles, colors } from '../styles/GlobalStyles.js'

const backdropStyle = {
  position: 'fixed',
  inset: 0,
  backgroundColor: 'rgba(11, 32, 24, 0.58)',
  backdropFilter: 'blur(16px)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '24px',
  zIndex: 50
}

const RecordDetailModal = ({ record, isAnomaly, onClose, onDelete, t, formatEnergy, formatCost, formatDateTime }) => {
  if (!record) return null

  const details = [
    [t('timestamp'), formatDateTime ? formatDateTime(record.timestamp) : new Date(record.timestamp).toLocaleString()],
    [t('area'), record.area],
    [t('deviceName'), record.device_name],
    [t('energyKwh'), formatEnergy ? formatEnergy(record.energy_kwh) : `${record.energy_kwh.toFixed(2)} kWh`],
    [t('cost'), formatCost ? formatCost(record.cost) : `$${record.cost.toFixed(2)}`],
    [t('remark'), record.remark || '-']
  ]

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div
        style={{
          width: 'min(560px, 100%)',
          background: 'linear-gradient(135deg, rgba(255,251,242,0.98), rgba(249,241,228,0.94))',
          borderRadius: '28px',
          boxShadow: '0 34px 90px rgba(54, 43, 27, 0.28)',
          border: `1px solid ${colors.borderColor}`,
          overflow: 'hidden'
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div style={{
          padding: '24px 26px',
          borderBottom: `1px solid ${colors.borderColor}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px'
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '24px', letterSpacing: '-0.04em', color: colors.dark }}>{record.device_name}</h2>
            <p style={{ margin: '6px 0 0', color: colors.gray, fontWeight: 800 }}>{record.area}</p>
          </div>
          <span style={isAnomaly(record) ? badgeStyles.error : badgeStyles.success}>
            {isAnomaly(record) ? t('anomaly') : t('normal')}
          </span>
        </div>

        <div style={{ padding: '24px 26px', display: 'grid', gap: '12px' }}>
          {details.map(([label, value]) => (
            <div key={label} style={{
              display: 'grid',
              gridTemplateColumns: '150px 1fr',
              gap: '12px',
              padding: '12px',
              borderRadius: '16px',
              backgroundColor: 'rgba(255,255,255,0.52)',
              border: `1px solid ${colors.borderColor}`
            }}>
              <span style={{ color: colors.gray, fontWeight: 800, fontSize: '13px' }}>{label}</span>
              <strong style={{ color: colors.darkMedium, fontSize: '14px' }}>{value}</strong>
            </div>
          ))}
        </div>

        <div style={{
          padding: '18px 26px',
          borderTop: `1px solid ${colors.borderColor}`,
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '10px'
        }}>
          <button type="button" style={buttonStyles.outline} onClick={onClose}>{t('close')}</button>
          <button
            type="button"
            style={buttonStyles.danger}
            onClick={() => {
              onDelete(record.id)
              onClose()
            }}
          >
            {t('delete')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default RecordDetailModal
