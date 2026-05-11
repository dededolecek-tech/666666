import { Link } from 'react-router-dom'
import PreLoginLayout from './PreLoginLayout.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles } from '../styles/GlobalStyles.js'

const copy = {
  zh: {
    language: 'English',
    eyebrow: '节能不是口号，是经营能力',
    title: '每一度电背后，都是成本、风险和碳排放。',
    body: 'Energy Orbit 帮助团队在登录后台之前就理解产品价值：它不是简单展示表格，而是把能耗可视化、异常识别、节省机会和行动闭环组合成一个能源运营系统。',
    primary: '查看行动方案',
    secondary: '进入登录',
    proofEyebrow: '示例评价与模拟数据',
    proofTitle: '如果被正确使用，能源监控系统应该带来可量化的节省。',
    proofNote: '以下为产品展示用的模拟案例，用于说明 Energy Orbit 的价值表达方式；正式对外宣传前请替换为真实客户数据。',
    cards: [
      ['成本压力', '持续上涨的能源成本会吞噬利润，越早发现浪费点，越容易形成持续节省。'],
      ['运营安全', '异常能耗通常意味着设备过载、老化或使用不规范，及时告警能降低停机风险。'],
      ['低碳合规', '能耗数据是碳管理、审计和绿色绩效证明的基础。']
    ],
    metrics: [
      ['18.4%', '示例平均电费下降'],
      ['42h', '示例每月巡检节省时间'],
      ['31%', '示例异常发现速度提升']
    ],
    testimonials: [
      {
        name: '河畔办公园区 运营经理',
        quote: 'Energy Orbit 让我们的团队不再靠猜。周度预测和设备排行让能源会议更短，也更容易落实到具体动作。',
        stats: ['月度电费下降 18.4%', '预计每月节省 26,800 元', '关闭 9 个重复异常']
      },
      {
        name: '北校区 设施负责人',
        quote: '最大的变化是能看清楚了。我们终于知道哪些楼在下班后还在浪费电，并能把问题分配成具体跟进任务。',
        stats: ['30 天减少 12.7 MWh 浪费', '复核 23 台重点设备', '节省 42 小时人工巡检']
      },
      {
        name: '轻工业园区 财务总监',
        quote: '以前只能月底看到账单，现在我们每周都能跟踪费用风险，也能解释为什么某些设备需要优先维护。',
        stats: ['能源支出下降 14.2%', '优化 3 台高负载设备', '示例模型 6 天回本']
      }
    ],
    sectionTitle: '为什么必须先把能耗看清楚？',
    points: ['看不见的数据无法优化', '没有基线就无法证明节能是否有效', '异常越晚发现，维护成本越高', '节能不是一次项目，而是持续运营机制']
  },
  en: {
    language: '中文',
    eyebrow: 'Energy saving is an operating capability',
    title: 'Every kilowatt-hour carries cost, risk, and emissions.',
    body: 'Energy Orbit helps teams understand the value before they enter the backend: it is not just a table viewer, but an operating system for visibility, anomaly detection, saving opportunities, and action follow-through.',
    primary: 'See action plan',
    secondary: 'Go to sign in',
    proofEyebrow: 'Sample reviews and illustrative data',
    proofTitle: 'Used correctly, an energy monitoring system should create measurable savings.',
    proofNote: 'The examples below are simulated product-demo cases. Replace them with verified customer results before making public claims.',
    cards: [
      ['Cost pressure', 'Rising utility cost reduces margin. Earlier visibility makes savings repeatable.'],
      ['Operational safety', 'Abnormal usage often points to overload, aging equipment, or poor operating patterns.'],
      ['Low-carbon proof', 'Energy data is the foundation for carbon management, audits, and green performance.']
    ],
    metrics: [
      ['18.4%', 'sample electricity cost reduction'],
      ['42h', 'sample monthly inspection time saved'],
      ['31%', 'sample faster anomaly discovery']
    ],
    testimonials: [
      {
        name: 'Operations Manager, Riverside Office Park',
        quote: 'Energy Orbit helped our team stop guessing. The weekly forecast and device ranking made energy meetings shorter and much more actionable.',
        stats: ['18.4% lower monthly electricity cost', '$3,720 estimated monthly saving', '9 recurring anomalies closed']
      },
      {
        name: 'Facility Lead, North Campus',
        quote: 'The biggest change was visibility. We finally saw which buildings were wasting power after working hours and could assign concrete follow-up tasks.',
        stats: ['12.7 MWh avoided in 30 days', '23 devices reviewed', '42 staff-hours saved']
      },
      {
        name: 'Finance Director, Light Industrial Site',
        quote: 'Instead of only seeing the bill at month end, we could track cost risk every week and explain why certain equipment needed maintenance.',
        stats: ['14.2% spend reduction', '3 high-load devices optimized', '6-day payback in sample model']
      }
    ],
    sectionTitle: 'Why visibility comes first',
    points: ['Invisible data cannot be optimized', 'No baseline means no proof of improvement', 'Late anomaly detection raises maintenance cost', 'Energy saving is a continuous operating system']
  }
}

const EnergyImportance = () => {
  const { language, toggleLanguage } = useLanguage()
  const text = copy[language]

  return (
    <PreLoginLayout language={language} toggleLanguage={toggleLanguage} languageLabel={text.language}>
      <section className="marketing-hero">
        <div>
          <span className="eyebrow-pill">{text.eyebrow}</span>
          <h1 className="marketing-title">{text.title}</h1>
          <p className="marketing-copy">{text.body}</p>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '32px' }}>
            <Link to="/energy-action-plan" style={buttonStyles.primary}>{text.primary}</Link>
            <Link to="/signin" style={buttonStyles.outline}>{text.secondary}</Link>
          </div>
        </div>

        <aside className="insight-panel">
          <div style={{ display: 'grid', gap: '14px' }}>
            {text.metrics.map(([value, label]) => (
              <div key={label} className="metric-strip">
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </aside>
      </section>

      <section className="proof-section">
        <div className="proof-header">
          <span className="eyebrow-pill">{text.proofEyebrow}</span>
          <h2>{text.proofTitle}</h2>
          <p>{text.proofNote}</p>
        </div>

        <div className="testimonial-grid">
          {text.testimonials.map((testimonial) => (
            <article key={testimonial.name} className="testimonial-card">
              <p>&ldquo;{testimonial.quote}&rdquo;</p>
              <strong>{testimonial.name}</strong>
              <div className="testimonial-stats">
                {testimonial.stats.map((stat) => (
                  <span key={stat}>{stat}</span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="marketing-grid">
        {text.cards.map(([title, description]) => (
          <article key={title} className="marketing-card">
            <h2>{title}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>

      <section className="story-band">
        <div>
          <h2>{text.sectionTitle}</h2>
          <div style={{ display: 'grid', gap: '12px', marginTop: '18px' }}>
            {text.points.map((point, index) => (
              <div key={point} className="story-point">
                <span>{index + 1}</span>
                {point}
              </div>
            ))}
          </div>
        </div>
        <div className="energy-orbit-visual" aria-hidden="true">
          <div />
          <div />
          <div />
        </div>
      </section>
    </PreLoginLayout>
  )
}

export default EnergyImportance
