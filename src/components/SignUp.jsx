import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles, colors, inputStyle } from '../styles/GlobalStyles.js'

const pageCopy = {
  zh: {
    brand: 'Energy Orbit',
    switchLanguage: 'English',
    eyebrow: '创建能源工作台',
    heroTitle: '创建一个能讲清价值、也能跑通功能的能源产品。',
    heroBody: '注册信息保存在当前浏览器。注册后可继续使用导入、筛选、报表、设备、告警和系统设置能力。',
    heroFooter: '适合业务演示、课程展示和早期产品验证。',
    localMode: '本地演示模式，无需后端也能注册登录。',
    trendWindow: '趋势窗口',
    dataImport: '数据导入',
    forecastLogic: '阈值逻辑',
    title: '创建账号',
    subtitle: '填写工作台名称、用户名和密码即可进入系统。',
    workspaceName: '工作台名称',
    username: '用户名',
    email: '邮箱，可选',
    password: '密码',
    confirmPassword: '确认密码',
    passwordPlaceholder: '至少 6 位',
    passwordStrength: '密码强度',
    scoreLabels: ['较弱', '基础', '良好', '强', '很强'],
    createAccount: '创建账号',
    hasAccount: '已有账号？',
    goSignIn: '去登录',
    defaultWorkspace: '能源运营中心',
    usernameTooShort: '用户名至少需要 3 个字符。',
    invalidUsername: '用户名只能包含字母、数字、下划线或短横线。',
    invalidEmail: '请输入有效邮箱，或留空不填。',
    passwordTooShort: '密码至少需要 6 位。',
    passwordMismatch: '两次输入的密码不一致。',
    usernameExists: '这个用户名已经存在，请换一个。',
    success: '注册成功，正在跳转到登录页。',
    why: '为什么节能',
    plan: '行动方案'
  },
  en: {
    brand: 'Energy Orbit',
    switchLanguage: '中文',
    eyebrow: 'Create energy workspace',
    heroTitle: 'Create an energy product that explains value and runs the workflow.',
    heroBody: 'Registration is saved in this browser. Existing imports, filters, reports, devices, alerts, and settings remain available after sign up.',
    heroFooter: 'Designed for business demos, coursework, and early product validation.',
    localMode: 'Local demo mode works without a backend.',
    trendWindow: 'Trend window',
    dataImport: 'Data import',
    forecastLogic: 'Threshold logic',
    title: 'Create account',
    subtitle: 'Name your workspace, choose a username, and enter the system.',
    workspaceName: 'Workspace name',
    username: 'Username',
    email: 'Email optional',
    password: 'Password',
    confirmPassword: 'Confirm password',
    passwordPlaceholder: 'At least 6 characters',
    passwordStrength: 'Password strength',
    scoreLabels: ['Weak', 'Basic', 'Good', 'Strong', 'Excellent'],
    createAccount: 'Create account',
    hasAccount: 'Already have an account?',
    goSignIn: 'Sign in',
    defaultWorkspace: 'Energy Operations',
    usernameTooShort: 'Username must be at least 3 characters.',
    invalidUsername: 'Username can only contain letters, numbers, underscores, or hyphens.',
    invalidEmail: 'Enter a valid email address, or leave it blank.',
    passwordTooShort: 'Password must be at least 6 characters.',
    passwordMismatch: 'The two passwords do not match.',
    usernameExists: 'This username already exists. Please choose another one.',
    success: 'Account created. Redirecting to sign in.',
    why: 'Why saving matters',
    plan: 'Action plan'
  }
}

const labelStyle = {
  display: 'grid',
  gap: '8px',
  fontSize: '13px',
  fontWeight: 900,
  color: colors.darkMedium
}

const messageStyle = (type) => ({
  padding: '13px 15px',
  borderRadius: '16px',
  marginBottom: '16px',
  fontWeight: 800,
  fontSize: '14px',
  backgroundColor: type === 'success' ? colors.successLight : colors.errorLight,
  color: type === 'success' ? colors.success : colors.error
})

const getUsers = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem('users') || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const passwordScore = (password) => {
  let score = 0
  if (password.length >= 6) score += 1
  if (password.length >= 10) score += 1
  if (/[A-Z]/.test(password)) score += 1
  if (/[0-9]/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  return Math.min(score, 4)
}

const SignUp = () => {
  const { language, toggleLanguage } = useLanguage()
  const text = pageCopy[language]
  const [workspaceName, setWorkspaceName] = useState(text.defaultWorkspace)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const navigate = useNavigate()

  const score = useMemo(() => passwordScore(password), [password])

  useEffect(() => {
    const defaults = Object.values(pageCopy).map((item) => item.defaultWorkspace)
    if (defaults.includes(workspaceName)) {
      setWorkspaceName(text.defaultWorkspace)
    }
  }, [text.defaultWorkspace, workspaceName])

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    const cleanUsername = username.trim()
    const cleanEmail = email.trim()
    const cleanWorkspace = workspaceName.trim() || text.defaultWorkspace

    if (cleanUsername.length < 3) {
      setError(text.usernameTooShort)
      return
    }

    if (!/^[A-Za-z0-9_-]+$/.test(cleanUsername)) {
      setError(text.invalidUsername)
      return
    }

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(text.invalidEmail)
      return
    }

    if (password.length < 6) {
      setError(text.passwordTooShort)
      return
    }

    if (password !== confirmPassword) {
      setError(text.passwordMismatch)
      return
    }

    const users = getUsers()
    const exists = users.some((user) => user.username.toLowerCase() === cleanUsername.toLowerCase())
    if (exists) {
      setError(text.usernameExists)
      return
    }

    users.push({
      username: cleanUsername,
      email: cleanEmail,
      password,
      workspaceName: cleanWorkspace,
      createdAt: new Date().toISOString()
    })
    localStorage.setItem('users', JSON.stringify(users))
    localStorage.setItem('lastRegisteredUser', cleanUsername)
    setSuccess(text.success)

    window.setTimeout(() => {
      navigate('/signin')
    }, 700)
  }

  return (
    <div className="auth-shell enhanced-auth">
      <aside className="auth-panel" style={{ color: colors.white, padding: '58px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '36px', flexWrap: 'wrap' }}>
            <Link to="/" style={{ color: colors.white, fontSize: '15px', letterSpacing: '0.14em', textTransform: 'uppercase', textDecoration: 'none', fontWeight: 950 }}>{text.brand}</Link>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <Link to="/why-energy-saving" style={{ ...buttonStyles.ghost, color: colors.white, borderColor: 'rgba(255,255,255,0.22)' }}>{text.why}</Link>
              <Link to="/energy-action-plan" style={{ ...buttonStyles.ghost, color: colors.white, borderColor: 'rgba(255,255,255,0.22)' }}>{text.plan}</Link>
              <button type="button" style={{ ...buttonStyles.ghost, color: colors.white, borderColor: 'rgba(255,255,255,0.22)' }} onClick={toggleLanguage}>
                {text.switchLanguage}
              </button>
            </div>
          </div>
          <span style={{ color: colors.secondaryLight, fontWeight: 900, letterSpacing: '0.14em', textTransform: 'uppercase', fontSize: '12px' }}>{text.eyebrow}</span>
          <h1 style={{ fontSize: 'clamp(42px, 6vw, 72px)', lineHeight: 0.95, letterSpacing: '-0.07em', margin: '18px 0 24px', fontWeight: 950 }}>
            {text.heroTitle}
          </h1>
          <p style={{ color: 'rgba(255,251,242,0.78)', lineHeight: 1.8, fontSize: '16px', maxWidth: '560px' }}>
            {text.heroBody}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px', marginTop: '32px' }}>
            <InfoTile value="30" label={text.trendWindow} />
            <InfoTile value="CSV" label={text.dataImport} />
            <InfoTile value="Ready" label={text.forecastLogic} />
          </div>
        </div>
        <div style={{ position: 'relative', zIndex: 1, display: 'grid', gap: '12px', color: 'rgba(255,251,242,0.72)', fontSize: '14px', lineHeight: 1.7 }}>
          <div>{text.heroFooter}</div>
          <div style={{ height: '1px', backgroundColor: 'rgba(255,251,242,0.16)' }} />
          <div>{text.localMode}</div>
        </div>
      </aside>

      <main className="auth-main" style={{ display: 'grid', placeItems: 'center', padding: '42px' }}>
        <section className="glass-card auth-card" style={{ width: 'min(520px, calc(100vw - 42px))', borderRadius: '30px', boxShadow: '0 34px 90px rgba(54, 43, 27, 0.16)', padding: '38px' }}>
          <div style={{ marginBottom: '26px' }}>
            <span style={{ color: colors.secondary, fontSize: '12px', fontWeight: 950, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{text.eyebrow}</span>
            <h2 style={{ margin: '10px 0 0', fontSize: '34px', letterSpacing: '-0.05em', color: colors.dark }}>{text.title}</h2>
            <p style={{ margin: '12px 0 0', color: colors.gray, lineHeight: 1.7 }}>{text.subtitle}</p>
          </div>

          {error && <div style={messageStyle('error')}>{error}</div>}
          {success && <div style={messageStyle('success')}>{success}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '16px' }}>
            <label style={labelStyle}>
              {text.workspaceName}
              <input value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} style={inputStyle} placeholder={text.defaultWorkspace} />
            </label>

            <label style={labelStyle}>
              {text.username}
              <input value={username} onChange={(event) => setUsername(event.target.value)} style={inputStyle} autoComplete="username" required />
            </label>

            <label style={labelStyle}>
              {text.email}
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} style={inputStyle} autoComplete="email" />
            </label>

            <label style={labelStyle}>
              {text.password}
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} style={inputStyle} placeholder={text.passwordPlaceholder} autoComplete="new-password" required />
            </label>

            <div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '7px', marginBottom: '7px' }}>
                {[0, 1, 2, 3].map((index) => (
                  <div
                    key={index}
                    style={{
                      height: '7px',
                      borderRadius: '999px',
                      background: score > index ? `linear-gradient(135deg, ${colors.secondary}, ${colors.accent})` : colors.lighter
                    }}
                  />
                ))}
              </div>
              <div style={{ fontSize: '12px', color: colors.gray, fontWeight: 800 }}>
                {text.passwordStrength}: {text.scoreLabels[score]}
              </div>
            </div>

            <label style={labelStyle}>
              {text.confirmPassword}
              <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} style={inputStyle} autoComplete="new-password" required />
            </label>

            <button type="submit" style={buttonStyles.primary}>{text.createAccount}</button>
          </form>

          <p style={{ textAlign: 'center', color: colors.gray, margin: '24px 0 0' }}>
            {text.hasAccount}{' '}
            <Link to="/signin" style={{ color: colors.primary, fontWeight: 900, textDecoration: 'none' }}>
              {text.goSignIn}
            </Link>
          </p>
        </section>
      </main>
    </div>
  )
}

const InfoTile = ({ value, label }) => (
  <div style={{ padding: '16px', border: '1px solid rgba(255,251,242,0.14)', borderRadius: '18px', background: 'rgba(255,251,242,0.08)' }}>
    <strong style={{ display: 'block', fontSize: '26px', marginBottom: '8px' }}>{value}</strong>
    <span style={{ color: 'rgba(255,251,242,0.68)', fontSize: '13px', fontWeight: 800 }}>{label}</span>
  </div>
)

export default SignUp
