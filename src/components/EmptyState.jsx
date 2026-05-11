import { emptyStateStyle, buttonStyles, colors } from '../styles/GlobalStyles.js'
import { useLanguage } from '../contexts/LanguageContext.jsx'

const EmptyState = ({
  message,
  icon = 'i',
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction
}) => {
  const { t } = useLanguage()

  return (
    <div style={emptyStateStyle}>
      <div style={{
        width: '74px',
        height: '74px',
        borderRadius: '24px',
        background: `linear-gradient(135deg, ${colors.secondaryLight}, ${colors.white})`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '30px',
        fontWeight: 950,
        color: colors.secondary,
        marginBottom: '18px',
        boxShadow: '0 18px 44px rgba(54, 43, 27, 0.1)'
      }}>
        {icon}
      </div>
      {(title || t('noData')) && (
        <h3 style={{
          marginBottom: '8px',
          color: colors.dark,
          fontSize: '20px',
          fontWeight: 900,
          letterSpacing: '-0.03em'
        }}>
          {title || t('noData')}
        </h3>
      )}
      <p style={{
        color: colors.gray,
        fontSize: '14px',
        marginBottom: '16px',
        maxWidth: '460px',
        lineHeight: 1.65
      }}>
        {description || message || t('noData')}
      </p>
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
        {actionLabel && onAction && (
          <button type="button" style={buttonStyles.primary} onClick={onAction}>
            {actionLabel}
          </button>
        )}
        {secondaryActionLabel && onSecondaryAction && (
          <button type="button" style={buttonStyles.outline} onClick={onSecondaryAction}>
            {secondaryActionLabel}
          </button>
        )}
      </div>
    </div>
  )
}

export default EmptyState
