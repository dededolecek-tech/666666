import { colors } from '../styles/GlobalStyles.js'
import { useLanguage } from '../contexts/LanguageContext.jsx'

const Loading = ({ 
  size = 'medium', 
  text,
  fullScreen = false 
}) => {
  const { t } = useLanguage()
  const sizeMap = {
    small: '24px',
    medium: '40px',
    large: '60px'
  }

  const spinnerSize = sizeMap[size] || sizeMap.medium

  const containerStyle = fullScreen ? {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(255, 251, 242, 0.88)',
    backdropFilter: 'blur(18px)',
    zIndex: 9999,
    gap: '20px'
  } : {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '72px 20px',
    gap: '20px'
  }

  const spinnerInternalStyle = {
    width: spinnerSize,
    height: spinnerSize,
    border: `3px solid rgba(23, 59, 47, 0.12)`,
    borderTopColor: colors.secondary,
    borderRightColor: colors.primary,
    borderRadius: '50%',
    animation: 'spin 0.85s linear infinite',
    boxShadow: '0 16px 40px rgba(54, 43, 27, 0.1)'
  }

  return (
    <div style={containerStyle}>
      <style>
        {`@keyframes spin {
          to { transform: rotate(360deg); }
        }`}
      </style>
      <div style={spinnerInternalStyle} />
      {(text || t('loading')) && (
        <p style={{ 
          color: colors.darkMedium,
          fontSize: '14px',
          fontWeight: 850,
          letterSpacing: '0.02em'
        }}>
          {text || t('loading')}
        </p>
      )}
    </div>
  )
}

export default Loading
