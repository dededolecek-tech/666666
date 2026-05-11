import { NavLink, useNavigate } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { boxShadow, buttonStyles, colors } from '../styles/GlobalStyles.js'

const navItems = [
  { path: '/dashboard', label: 'dashboard', icon: '01' },
  { path: '/data-management', label: 'dataManagement', icon: '02' },
  { path: '/energy-usage', label: 'energyUsage', icon: '03' },
  { path: '/optimization', label: 'optimization', icon: '04' },
  { path: '/reports', label: 'reports', icon: '05' },
  { path: '/devices', label: 'devices', icon: '06' },
  { path: '/alerts', label: 'alerts', icon: '07' },
  { path: '/enterprise-management', label: 'enterpriseManagement', icon: '08' },
  { path: '/settings', label: 'settings', icon: '09' },
  { path: '/owner-console', label: 'ownerManagement', icon: '10' }
]

const linkStyle = ({ isActive }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  width: '100%',
  padding: '12px 13px',
  borderRadius: '16px',
  color: isActive ? '#041016' : 'rgba(238,252,255,0.68)',
  background: isActive ? 'linear-gradient(135deg, #eafff9 0%, #84f5d3 100%)' : 'rgba(141,232,255,0.035)',
  textDecoration: 'none',
  fontSize: '14px',
  fontWeight: isActive ? 900 : 700,
  boxSizing: 'border-box',
  border: isActive ? '1px solid rgba(141,232,255,0.58)' : '1px solid rgba(141,232,255,0.08)',
  boxShadow: isActive ? '0 0 0 1px rgba(81,240,207,0.2), 0 18px 42px rgba(0, 214, 163, 0.2)' : 'none'
})

const iconStyle = {
  width: '34px',
  height: '34px',
  borderRadius: '12px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(141,232,255,0.1)',
  fontSize: '11px',
  fontWeight: 900,
  letterSpacing: '-0.02em'
}

const AppShell = ({ title, subtitle, actions, children }) => {
  const { toggleLanguage, t } = useLanguage()
  const navigate = useNavigate()
  const currentUser = localStorage.getItem('currentUser') || 'User'
  const currentWorkspace = localStorage.getItem('currentWorkspace') || t('appName')

  const handleLogout = () => {
    localStorage.removeItem('isLoggedIn')
    navigate('/signin', { replace: true })
  }

  return (
    <div className="app-shell">
      <aside className="app-sidebar" style={{
        width: '304px',
        background: 'linear-gradient(180deg, rgba(5, 18, 27, 0.98) 0%, rgba(8, 32, 43, 0.96) 58%, rgba(3, 12, 18, 0.98) 100%)',
        color: colors.white,
        padding: '22px',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        borderRight: '1px solid rgba(141, 232, 255, 0.12)',
        boxShadow: '24px 0 80px rgba(0, 0, 0, 0.34)'
      }}>
        <div style={{
          marginBottom: '26px',
          padding: '18px',
          border: '1px solid rgba(141,232,255,0.16)',
          borderRadius: '22px',
          background: 'linear-gradient(135deg, rgba(141,232,255,0.12), rgba(81,240,207,0.05))',
          backdropFilter: 'blur(18px)',
          position: 'relative',
          zIndex: 1
        }}>
          <div style={{ fontSize: '11px', color: 'rgba(255,251,242,0.62)', fontWeight: 900, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
            {t('consoleLabel')}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span className="brand-mark">EO</span>
            <div style={{ fontSize: '22px', fontWeight: 950, lineHeight: 1.05 }}>{t('appName')}</div>
          </div>
          <div style={{ marginTop: '14px', color: 'rgba(238,252,255,0.68)', fontSize: '13px', lineHeight: 1.5 }}>
            {currentWorkspace}
          </div>
        </div>

        <nav style={{ flex: 1, position: 'relative', zIndex: 1 }}>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '8px' }}>
            {navItems.map((item) => (
              <li key={item.path}>
                <NavLink to={item.path} style={linkStyle}>
                  <span style={iconStyle}>{item.icon}</span>
                  <span>{t(item.label)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div style={{
          padding: '16px',
          border: '1px solid rgba(141,232,255,0.14)',
          borderRadius: '18px',
          backgroundColor: 'rgba(141,232,255,0.07)',
          fontSize: '12px',
          color: 'rgba(238,252,255,0.68)',
          textAlign: 'left',
          lineHeight: 1.6,
          position: 'relative',
          zIndex: 1
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
            <strong style={{ color: colors.white }}>{currentUser}</strong>
            <span style={{ color: colors.primaryLight, fontWeight: 950 }}>ONLINE</span>
          </div>
          {t('workspaceStatus')}
          <br />
          <span style={{ color: 'rgba(238,252,255,0.48)' }}>{t('versionLabel')}</span>
        </div>
      </aside>

      <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header className="app-header" style={{
          background: 'linear-gradient(135deg, rgba(7, 23, 33, 0.9), rgba(9, 31, 42, 0.72))',
          backdropFilter: 'blur(24px)',
          padding: '22px 34px',
          boxShadow: boxShadow.sm,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '20px',
          borderBottom: '1px solid rgba(141, 232, 255, 0.14)',
          position: 'sticky',
          top: 0,
          zIndex: 5
        }}>
          <div>
            <div style={{ color: colors.primaryLight, fontSize: '12px', fontWeight: 950, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '6px' }}>
              {currentWorkspace} / Portfolio Command
            </div>
            <h1 style={{ fontSize: '30px', fontWeight: 950, color: colors.dark, margin: 0, letterSpacing: '-0.04em' }}>
              {title}
            </h1>
            {subtitle && (
              <p style={{ fontSize: '14px', color: colors.gray, margin: '7px 0 0 0', lineHeight: 1.55 }}>
                {subtitle}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {actions}
            <button type="button" style={buttonStyles.ghost} onClick={toggleLanguage}>
              {t('languageSwitch')}
            </button>
            <button type="button" style={buttonStyles.outline} onClick={handleLogout}>
              {t('logout')}
            </button>
          </div>
        </header>

        <div className="page-content" style={{ flex: 1, padding: '30px 34px 44px', overflowY: 'auto' }}>
          {children}
        </div>
      </main>
    </div>
  )
}

export default AppShell
