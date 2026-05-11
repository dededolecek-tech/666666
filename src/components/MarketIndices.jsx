import { useEffect, useState } from 'react'
import { colors } from '../styles/GlobalStyles.js'

const copy = {
  zh: {
    title: '美股市场脉搏',
    subtitle: 'NASDAQ / Dow Jones 实时或延迟行情',
    loading: '正在同步市场数据...',
    unavailable: '市场数据暂时不可用',
    retry: '稍后会自动重试',
    asOf: '更新',
    intraday: '日内',
    source: '来源'
  },
  en: {
    title: 'US Market Pulse',
    subtitle: 'NASDAQ / Dow Jones live or delayed quotes',
    loading: 'Syncing market data...',
    unavailable: 'Market data is temporarily unavailable',
    retry: 'Will retry automatically',
    asOf: 'Updated',
    intraday: 'Intraday',
    source: 'Source'
  }
}

const formatNumber = (value) => new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2
}).format(value)

const formatTime = (value, language) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '--'
  return new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: language === 'en'
  }).format(date)
}

const MarketIndices = ({ language = 'zh' }) => {
  const text = copy[language]
  const [state, setState] = useState({ status: 'loading', indices: [], refreshedAt: '' })

  useEffect(() => {
    let ignore = false

    const loadMarketData = async () => {
      try {
        const response = await fetch('/api/market-indices')
        if (!response.ok) throw new Error('Market request failed')
        const data = await response.json()
        if (!ignore) {
          setState({
            status: 'ready',
            indices: Array.isArray(data.indices) ? data.indices : [],
            refreshedAt: data.refreshedAt || ''
          })
        }
      } catch {
        if (!ignore) {
          setState((current) => ({
            status: 'error',
            indices: current.indices,
            refreshedAt: current.refreshedAt
          }))
        }
      }
    }

    loadMarketData()
    const timer = window.setInterval(loadMarketData, 60000)

    return () => {
      ignore = true
      window.clearInterval(timer)
    }
  }, [])

  return (
    <section className="market-card" aria-label={text.title}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '14px', alignItems: 'flex-start', marginBottom: '16px' }}>
        <div>
          <div style={{ color: colors.secondaryLight, fontSize: '11px', fontWeight: 950, letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '6px' }}>
            {text.title}
          </div>
          <p style={{ margin: 0, color: 'rgba(255,251,242,0.72)', fontSize: '12px', lineHeight: 1.5 }}>
            {text.subtitle}
          </p>
        </div>
        <span style={{
          width: '9px',
          height: '9px',
          borderRadius: '999px',
          marginTop: '4px',
          backgroundColor: state.status === 'ready' ? '#9df2c7' : colors.secondary,
          boxShadow: state.status === 'ready' ? '0 0 18px rgba(157,242,199,0.8)' : '0 0 18px rgba(213,138,42,0.6)'
        }} />
      </div>

      {state.status === 'loading' && (
        <div style={{ color: 'rgba(255,251,242,0.72)', fontSize: '13px', fontWeight: 800 }}>
          {text.loading}
        </div>
      )}

      {state.status === 'error' && state.indices.length === 0 && (
        <div style={{ color: 'rgba(255,251,242,0.72)', fontSize: '13px', lineHeight: 1.6 }}>
          <strong style={{ color: colors.white, display: 'block' }}>{text.unavailable}</strong>
          {text.retry}
        </div>
      )}

      {state.indices.length > 0 && (
        <div style={{ display: 'grid', gap: '10px' }}>
          {state.indices.map((item) => {
            const isPositive = item.change >= 0
            return (
              <div key={item.symbol} className="market-row">
                <div>
                  <strong>{item.label}</strong>
                  <span>{item.symbol}</span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{formatNumber(item.value)}</strong>
                  <span style={{ color: isPositive ? '#9df2c7' : '#ffb4a3' }}>
                    {isPositive ? '+' : ''}{formatNumber(item.change)} / {isPositive ? '+' : ''}{item.changePercent.toFixed(2)}%
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {(state.refreshedAt || state.indices[0]?.source) && (
        <div style={{ marginTop: '12px', color: 'rgba(255,251,242,0.52)', fontSize: '11px', fontWeight: 800, display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <span>{text.asOf}: {formatTime(state.refreshedAt, language)}</span>
          <span>{text.source}: {state.indices[0]?.source || 'Stooq'}</span>
        </div>
      )}
    </section>
  )
}

export default MarketIndices
