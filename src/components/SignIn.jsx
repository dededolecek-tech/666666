import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import { BrowserMockup, PreLoginNav } from './PreLoginProductPages.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles, colors, inputStyle } from '../styles/GlobalStyles.js'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

const copy = {
  zh: {
    heroTitle: '一个企业能源运营入口',
    heroHighlight: '从监控到节省证明',
    heroBody: '登录进入工作台后，可以查看能耗趋势、设备排行、异常告警、API 同步状态、节省分析和预测结果。',
    primary: '进入演示工作台',
    secondary: '查看产品页面',
    signinTitle: '登录工作台',
    signinSubtitle: '支持账号密码或邮箱验证码登录，更接近真实 SaaS 权限系统。',
    username: '用户名',
    password: '密码',
    signIn: '登录',
    demoLogin: '演示登录',
    demoAccount: '演示账号：demo / demo123456',
    noAccount: '还没有账号？',
    createAccount: '创建账号',
    invalidLogin: '用户名或密码不正确。请先注册，或使用演示登录。',
    workspace: '能源运营中心',
    preview: '产品实时预览',
    passwordTab: '密码登录',
    emailTab: '邮箱验证码',
    email: '企业邮箱',
    emailPlaceholder: 'name@company.com',
    code: '验证码',
    codePlaceholder: '6 位数字验证码',
    sendCode: '发送验证码',
    resendCode: '重新发送',
    verifyCode: '验证并登录',
    emailLoginTip: '适合客户演示：先验证邮箱，再进入受保护后台。',
    codeSent: '验证码已发送，请查看邮箱。',
    demoCodeTip: '演示模式验证码',
    invalidEmail: '请输入有效邮箱地址。',
    invalidCode: '请输入 6 位验证码。',
    emailLoginFailed: '邮箱验证码登录失败，请重试。'
  },
  en: {
    heroTitle: 'One entrance for energy operations',
    heroHighlight: 'From monitoring to savings proof',
    heroBody: 'After signing in, teams can review consumption trends, device rankings, anomaly alerts, API sync status, savings analysis, and forecasts.',
    primary: 'Open demo workspace',
    secondary: 'View product page',
    signinTitle: 'Sign in',
    signinSubtitle: 'Use password login or email verification for a more realistic SaaS permission flow.',
    username: 'Username',
    password: 'Password',
    signIn: 'Sign in',
    demoLogin: 'Demo login',
    demoAccount: 'Demo account: demo / demo123456',
    noAccount: 'No account yet?',
    createAccount: 'Create account',
    invalidLogin: 'The username or password is incorrect. Create an account first, or use demo login.',
    workspace: 'Energy Operations',
    preview: 'Live product preview',
    passwordTab: 'Password',
    emailTab: 'Email code',
    email: 'Business email',
    emailPlaceholder: 'name@company.com',
    code: 'Verification code',
    codePlaceholder: '6-digit code',
    sendCode: 'Send code',
    resendCode: 'Resend',
    verifyCode: 'Verify and sign in',
    emailLoginTip: 'Enterprise-friendly demo: verify email before entering the protected console.',
    codeSent: 'Verification code sent. Check your inbox.',
    demoCodeTip: 'Demo mode code',
    invalidEmail: 'Enter a valid email address.',
    invalidCode: 'Enter the 6-digit code.',
    emailLoginFailed: 'Email verification failed. Please try again.'
  }
}

const labelStyle = {
  display: 'grid',
  gap: '8px',
  fontSize: '13px',
  fontWeight: 900,
  color: colors.darkMedium
}

const getUsers = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem('users') || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

const SignIn = () => {
  const { language } = useLanguage()
  const text = copy[language]
  const [loginMode, setLoginMode] = useState('password')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [emailStatus, setEmailStatus] = useState(null)
  const [isSendingCode, setIsSendingCode] = useState(false)
  const [isVerifyingCode, setIsVerifyingCode] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    const lastRegisteredUser = localStorage.getItem('lastRegisteredUser')
    if (lastRegisteredUser) setUsername(lastRegisteredUser)
  }, [])

  const signIn = (user, auth = {}) => {
    localStorage.setItem('isLoggedIn', 'true')
    localStorage.setItem('currentUser', user.username)
    localStorage.setItem('currentWorkspace', user.workspaceName || text.workspace)
    if (user.email) localStorage.setItem('currentUserEmail', user.email)
    if (user.role) localStorage.setItem('currentUserRole', user.role)
    if (auth.token) {
      localStorage.setItem('authToken', auth.token)
      axios.defaults.headers.common.Authorization = `Bearer ${auth.token}`
    }
    if (auth.expiresAt) localStorage.setItem('authExpiresAt', auth.expiresAt)
    navigate('/dashboard')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')
    const cleanUsername = username.trim()
    const users = getUsers()
    const foundUser = users.find((user) => user.username.toLowerCase() === cleanUsername.toLowerCase() && user.password === password)
    if (!foundUser) {
      setError(text.invalidLogin)
      return
    }
    signIn(foundUser)
  }

  const handleRequestEmailCode = async () => {
    setError('')
    setEmailStatus(null)
    const cleanEmail = email.trim().toLowerCase()
    if (!isValidEmail(cleanEmail)) {
      setError(text.invalidEmail)
      return
    }
    setIsSendingCode(true)
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/email-code/request`, { email: cleanEmail })
      setEmailStatus({
        message: text.codeSent,
        demoCode: response.data.demoCode || '',
        expiresAt: response.data.expiresAt || ''
      })
    } catch (requestError) {
      setError(requestError.response?.data?.message || text.emailLoginFailed)
    } finally {
      setIsSendingCode(false)
    }
  }

  const handleVerifyEmailCode = async (event) => {
    event.preventDefault()
    setError('')
    const cleanEmail = email.trim().toLowerCase()
    const cleanCode = emailCode.trim()
    if (!isValidEmail(cleanEmail)) {
      setError(text.invalidEmail)
      return
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setError(text.invalidCode)
      return
    }
    setIsVerifyingCode(true)
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/email-code/verify`, {
        email: cleanEmail,
        code: cleanCode
      })
      signIn({
        username: response.data.user.username,
        email: response.data.user.email,
        role: response.data.user.role,
        workspaceName: text.workspace
      }, {
        token: response.data.token,
        expiresAt: response.data.expiresAt
      })
    } catch (verifyError) {
      setError(verifyError.response?.data?.message || text.emailLoginFailed)
    } finally {
      setIsVerifyingCode(false)
    }
  }

  const handleDemoLogin = () => {
    const users = getUsers()
    let demoUser = users.find((user) => user.username === 'demo')
    if (!demoUser) {
      demoUser = {
        username: 'demo',
        password: 'demo123456',
        workspaceName: text.workspace,
        email: '',
        role: 'ADMIN',
        createdAt: new Date().toISOString()
      }
      users.push(demoUser)
      localStorage.setItem('users', JSON.stringify(users))
    }
    signIn(demoUser)
  }

  return (
    <div className="prelogin-product-page login-premium-page">
      <PreLoginNav />
      <main>
        <section className="product-hero signin-hero">
          <div className="product-hero-copy">
            <h1>{text.heroTitle}<br /><span>{text.heroHighlight}</span></h1>
            <p>{text.heroBody}</p>
            <div className="product-hero-actions">
              <button type="button" onClick={handleDemoLogin}>{text.primary}</button>
              <Link to="/product">{text.secondary}</Link>
            </div>
          </div>

          <section id="signin" className="product-signin-card">
            <div>
              <span>{loginMode === 'password' ? text.demoAccount : text.emailLoginTip}</span>
              <h2>{text.signinTitle}</h2>
              <p>{text.signinSubtitle}</p>
            </div>

            <div className="auth-mode-tabs">
              <button type="button" className={loginMode === 'password' ? 'active' : ''} onClick={() => setLoginMode('password')}>
                {text.passwordTab}
              </button>
              <button type="button" className={loginMode === 'email' ? 'active' : ''} onClick={() => setLoginMode('email')}>
                {text.emailTab}
              </button>
            </div>
            <Link className="owner-console-link" to="/owner-console">
              Owner 管理者入口
            </Link>

            {error && <div className="product-login-error">{error}</div>}
            {loginMode === 'password' ? (
              <form onSubmit={handleSubmit}>
                <label style={labelStyle}>
                  {text.username}
                  <input value={username} onChange={(event) => setUsername(event.target.value)} style={inputStyle} autoComplete="username" required />
                </label>
                <label style={labelStyle}>
                  {text.password}
                  <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} style={inputStyle} autoComplete="current-password" required />
                </label>
                <button type="submit" style={buttonStyles.primary}>{text.signIn}</button>
                <button type="button" onClick={handleDemoLogin} style={buttonStyles.outline}>{text.demoLogin}</button>
              </form>
            ) : (
              <form onSubmit={handleVerifyEmailCode}>
                <label style={labelStyle}>
                  {text.email}
                  <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} style={inputStyle} placeholder={text.emailPlaceholder} autoComplete="email" required />
                </label>
                <button type="button" onClick={handleRequestEmailCode} style={buttonStyles.outline} disabled={isSendingCode}>
                  {isSendingCode ? '...' : (emailStatus ? text.resendCode : text.sendCode)}
                </button>
                {emailStatus && (
                  <div className="email-code-status">
                    <strong>{emailStatus.message}</strong>
                    {emailStatus.demoCode && <span>{text.demoCodeTip}: {emailStatus.demoCode}</span>}
                  </div>
                )}
                <label style={labelStyle}>
                  {text.code}
                  <input value={emailCode} onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, '').slice(0, 6))} style={inputStyle} placeholder={text.codePlaceholder} inputMode="numeric" autoComplete="one-time-code" required />
                </label>
                <button type="submit" style={buttonStyles.primary} disabled={isVerifyingCode}>
                  {isVerifyingCode ? '...' : text.verifyCode}
                </button>
              </form>
            )}
            <p className="product-signup-link">
              {text.noAccount} <Link to="/signup">{text.createAccount}</Link>
            </p>
          </section>
        </section>

        <section className="signin-preview-section">
          <div>
            <span>{text.preview}</span>
            <BrowserMockup />
          </div>
        </section>
      </main>
    </div>
  )
}

export default SignIn
