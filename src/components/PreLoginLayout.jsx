import { Link } from 'react-router-dom'
import { buttonStyles, colors } from '../styles/GlobalStyles.js'

const linkBase = {
  color: colors.darkMedium,
  fontSize: '14px',
  fontWeight: 900,
  textDecoration: 'none'
}

const PreLoginLayout = ({ language, toggleLanguage, languageLabel, children }) => (
  <div className="marketing-shell">
    <header className="marketing-nav">
      <Link to="/" style={{ ...linkBase, display: 'inline-flex', alignItems: 'center', gap: '12px', color: colors.dark }}>
        <span className="brand-mark">EO</span>
        <span>
          <strong style={{ display: 'block', lineHeight: 1 }}>Energy Orbit</strong>
          <small style={{ color: colors.gray, fontWeight: 800 }}>{language === 'zh' ? '能源运营系统' : 'Energy operations'}</small>
        </span>
      </Link>

      <nav className="marketing-links">
        <Link to="/why-energy-saving" style={linkBase}>
          {language === 'zh' ? '为什么节能' : 'Why saving matters'}
        </Link>
        <Link to="/energy-action-plan" style={linkBase}>
          {language === 'zh' ? '行动方案' : 'Action plan'}
        </Link>
        <Link to="/signin" style={linkBase}>
          {language === 'zh' ? '登录' : 'Sign in'}
        </Link>
        <Link to="/signup" style={buttonStyles.primary}>
          {language === 'zh' ? '创建账号' : 'Create account'}
        </Link>
        <button type="button" onClick={toggleLanguage} style={buttonStyles.outline}>
          {languageLabel}
        </button>
      </nav>
    </header>

    <main className="marketing-content">
      {children}
    </main>
  </div>
)

export default PreLoginLayout
