import { Link } from 'react-router-dom'
import PreLoginLayout from './PreLoginLayout.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles, colors } from '../styles/GlobalStyles.js'

const copy = {
  zh: {
    language: 'English',
    eyebrow: '从数据到节能结果',
    title: '一个好系统，要帮你把节能变成可执行流程。',
    body: '这套产品不应该只是“有几个表格”。它应该围绕采集、诊断、行动、复盘四个环节，帮助团队建立稳定的能源管理闭环。',
    primary: '开始使用',
    secondary: '了解节能价值',
    phases: [
      ['01 采集', '导入 CSV 或手动录入能耗记录，先形成可靠的数据底座。'],
      ['02 诊断', '通过区域、设备、时间窗口和阈值识别高能耗与异常。'],
      ['03 行动', '优先处理高成本设备、重复异常区域和峰值使用时段。'],
      ['04 复盘', '导出报表，持续比较趋势，让节能改造有证据。']
    ],
    promiseTitle: '产品应当解决的真实问题',
    promise: ['让非技术人员也能看懂能耗情况', '让异常不再隐藏在表格里', '让管理层快速看到节省机会', '让数据能导入、能查询、能导出、能复盘'],
    quote: '能源节约不是关灯这么简单，而是把每一次使用都变得更聪明。'
  },
  en: {
    language: '中文',
    eyebrow: 'From data to savings',
    title: 'A good system turns energy saving into an executable workflow.',
    body: 'This product should not be just a few tables. It should organize collection, diagnosis, action, and review into a repeatable energy management loop.',
    primary: 'Start using',
    secondary: 'Why saving matters',
    phases: [
      ['01 Collect', 'Import CSV records or add manual entries to build a reliable data foundation.'],
      ['02 Diagnose', 'Use areas, devices, time windows, and thresholds to find high usage and anomalies.'],
      ['03 Act', 'Prioritize costly devices, repeated anomalies, and peak usage periods.'],
      ['04 Review', 'Export reports and compare trends so improvements have evidence.']
    ],
    promiseTitle: 'Real problems the product should solve',
    promise: ['Make energy status readable for non-technical teams', 'Stop anomalies from hiding inside spreadsheets', 'Help leaders see saving opportunities quickly', 'Keep data importable, searchable, exportable, and reviewable'],
    quote: 'Energy saving is not just switching off lights. It is making every use smarter.'
  }
}

const EnergyActionPlan = () => {
  const { language, toggleLanguage } = useLanguage()
  const text = copy[language]

  return (
    <PreLoginLayout language={language} toggleLanguage={toggleLanguage} languageLabel={text.language}>
      <section className="marketing-hero compact">
        <div>
          <span className="eyebrow-pill">{text.eyebrow}</span>
          <h1 className="marketing-title">{text.title}</h1>
          <p className="marketing-copy">{text.body}</p>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '32px' }}>
            <Link to="/signin" style={buttonStyles.primary}>{text.primary}</Link>
            <Link to="/why-energy-saving" style={buttonStyles.outline}>{text.secondary}</Link>
          </div>
        </div>
        <blockquote className="quote-card">
          {text.quote}
        </blockquote>
      </section>

      <section className="timeline-grid">
        {text.phases.map(([title, description]) => (
          <article key={title} className="timeline-card">
            <h2>{title}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>

      <section className="story-band">
        <div>
          <span style={{ color: colors.secondary, fontWeight: 950, letterSpacing: '0.12em', textTransform: 'uppercase', fontSize: '12px' }}>
            Energy Orbit
          </span>
          <h2>{text.promiseTitle}</h2>
        </div>
        <div style={{ display: 'grid', gap: '12px' }}>
          {text.promise.map((item, index) => (
            <div key={item} className="story-point">
              <span>{index + 1}</span>
              {item}
            </div>
          ))}
        </div>
      </section>
    </PreLoginLayout>
  )
}

export default EnergyActionPlan
