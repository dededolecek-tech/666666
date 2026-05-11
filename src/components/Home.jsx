import { Link } from 'react-router-dom'
import { useState } from 'react'
import PreLoginLayout from './PreLoginLayout.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles } from '../styles/GlobalStyles.js'

const copy = {
  zh: {
    switchLanguage: 'English',
    badge: '能源资产运营平台',
    title: '把每一度电，变成可监控、可追责、可优化的资产。',
    body: 'Energy Orbit 面向楼宇、园区和分布式能源场景，把站点资产、实时能耗、异常告警、节省机会和运维动作放进同一个工作台。',
    primary: '进入运营控制台',
    secondary: '查看节能路线',
    tertiary: '创建账号',
    trusted: '为能源经理、运维团队和企业管理者设计',
    trustTitle: '面向真实企业交付的能源运营系统',
    trustLead: '以下为演示用合作单位名称，用于说明 Energy Orbit 适合服务的行业和部署场景。正式对外材料可替换为真实客户信息。',
    logoTitle: '适用客户类型',
    securityTitle: '数据安全与使用边界',
    deploymentTitle: '部署方式',
    supportTitle: '服务支持',
    versionTitle: '版本说明',
    contactTitle: '预约演示 / 联系销售',
    contactLead: '留下基本需求后，可用于给客户或领导演示完整采购沟通流程。',
    submit: '提交演示需求',
    submitted: '已记录演示需求，销售顾问会根据场景准备方案。',
    fields: {
      company: '公司名称',
      contact: '联系人',
      phone: '电话 / 邮箱',
      needs: '需求说明'
    },
    logos: ['星河产业园', '北辰制造中心', '海川能源管理中心', '凌云商业资产', '东岭校园后勤', '启明智能工厂'],
    security: [
      ['本地 / 平台分析', '导入数据仅用于能耗分析、异常识别和报告生成，不用于无关用途。'],
      ['CSV / Excel 入口', '支持低门槛文件导入，适合先用历史账单或巡检数据验证价值。'],
      ['可扩展权限体系', '后续可增加管理员、运维、财务和只读角色，满足企业内部协作。']
    ],
    deployment: [
      ['云端部署', '适合快速试点、跨站点访问和销售演示。'],
      ['企业内网部署', '适合对数据边界和访问网络有要求的组织。'],
      ['私有化部署', '后续可接入真实数据库、智能电表、BMS 和 IoT 网关。']
    ],
    support: ['数据导入格式指导', '能耗阈值与分析模型配置', '节省报告导出支持', '异常问题排查与演示协助'],
    version: ['当前为 Demo / MVP 版本', '已覆盖数据导入、监测、告警、洞察、报表和 API 演示', '后续可升级为企业正式版，补充权限、审计、数据库和设备接入'],
    previewTitle: '资产组合总览',
    previewSubtitle: '7 个站点在线 / 23 台设备接入',
    forecast: '下周预测',
    saving: '预计节省',
    health: '健康度',
    alerts: '待处理告警',
    modules: ['资产台账', '实时监控', '告警闭环', '能耗预测', '节省机会', '报表导出'],
    outcomes: [
      ['少停机', '提前发现异常负载、设备老化和越限风险。'],
      ['少浪费', '把高耗能区域、设备和时间段转化为节能任务。'],
      ['少人力', '用统一工作台替代 Excel、微信群和手工巡检。']
    ]
  },
  en: {
    switchLanguage: '中文',
    badge: 'Energy asset operations platform',
    title: 'Turn every kilowatt-hour into a monitored, accountable, optimizable asset.',
    body: 'Energy Orbit brings sites, meters, consumption, anomaly alerts, savings opportunities, and operating actions into one workspace for building and distributed-energy teams.',
    primary: 'Open operations console',
    secondary: 'View action plan',
    tertiary: 'Create account',
    trusted: 'Designed for energy managers, operators, and business leaders',
    trustTitle: 'Built to look like a deliverable SaaS platform',
    trustLead: 'The following names are realistic demo references to show the customer segments Energy Orbit can serve. Replace them with verified accounts for formal sales materials.',
    logoTitle: 'Customer profiles',
    securityTitle: 'Data security and usage boundary',
    deploymentTitle: 'Deployment options',
    supportTitle: 'Service support',
    versionTitle: 'Version note',
    contactTitle: 'Book a demo / Contact sales',
    contactLead: 'Capture the basic scenario so the sales flow feels complete during demos.',
    submit: 'Submit demo request',
    submitted: 'Demo request recorded. The sales team can prepare a scenario-based walkthrough.',
    fields: {
      company: 'Company',
      contact: 'Contact person',
      phone: 'Phone / email',
      needs: 'Requirements'
    },
    logos: ['Aster Industrial Park', 'Northline Manufacturing', 'Harbor Energy Center', 'Cloudridge Assets', 'Eastfield Campus Services', 'Lumen Smart Factory'],
    security: [
      ['Local / platform analysis', 'Imported data is used for energy analysis, anomaly detection, and reporting only.'],
      ['CSV / Excel intake', 'Low-friction imports help teams validate value using bills or inspection records first.'],
      ['Permission-ready', 'Admin, operator, finance, and read-only roles can be added for enterprise collaboration.']
    ],
    deployment: [
      ['Cloud deployment', 'Best for quick pilots, multi-site access, and sales demonstrations.'],
      ['Enterprise intranet', 'Suitable for organizations with stricter data boundary requirements.'],
      ['Private deployment', 'Can later connect real databases, smart meters, BMS, and IoT gateways.']
    ],
    support: ['Data import guidance', 'Energy analysis configuration', 'Report export support', 'Anomaly troubleshooting and demo support'],
    version: ['Current version: Demo / MVP', 'Includes import, monitoring, alerts, insights, reports, and API demo flows', 'Can upgrade to an enterprise edition with permissions, audit logs, database, and device connections'],
    previewTitle: 'Portfolio overview',
    previewSubtitle: '7 sites online / 23 devices connected',
    forecast: 'Next-week forecast',
    saving: 'Projected saving',
    health: 'Health score',
    alerts: 'Open alerts',
    modules: ['Asset registry', 'Live monitoring', 'Alert workflow', 'Energy forecast', 'Saving opportunities', 'Report export'],
    outcomes: [
      ['Less downtime', 'Catch abnormal loads, aging equipment, and threshold risk earlier.'],
      ['Less waste', 'Turn high-use areas, devices, and time windows into saving tasks.'],
      ['Less manual work', 'Replace spreadsheets, chat groups, and manual inspections with one operating desk.']
    ]
  }
}

const previewRows = [
  { site: 'North Campus', status: 'Stable', load: 74 },
  { site: 'Factory Line 2', status: 'Watch', load: 91 },
  { site: 'Office Tower', status: 'Saving', load: 62 }
]

const Home = () => {
  const { language, toggleLanguage } = useLanguage()
  const text = copy[language]
  const [demoSubmitted, setDemoSubmitted] = useState(false)

  const handleDemoSubmit = (event) => {
    event.preventDefault()
    setDemoSubmitted(true)
  }

  return (
    <PreLoginLayout language={language} toggleLanguage={toggleLanguage} languageLabel={text.switchLanguage}>
      <section className="orbit-hero">
        <div className="orbit-hero-copy">
          <span className="eyebrow-pill">{text.badge}</span>
          <h1 className="marketing-title">{text.title}</h1>
          <p className="marketing-copy">{text.body}</p>

          <div className="hero-actions">
            <Link to="/signin" style={buttonStyles.primary}>{text.primary}</Link>
            <Link to="/energy-action-plan" style={buttonStyles.outline}>{text.secondary}</Link>
            <Link to="/signup" style={buttonStyles.ghost}>{text.tertiary}</Link>
          </div>

          <p className="trusted-line">{text.trusted}</p>
        </div>

        <section className="ops-preview-card" aria-label="Energy Orbit product preview">
          <div className="preview-toolbar">
            <div>
              <span>Energy Orbit</span>
              <strong>{text.previewTitle}</strong>
              <p>{text.previewSubtitle}</p>
            </div>
            <span className="live-dot">Live</span>
          </div>

          <div className="portfolio-map">
            <span className="map-node node-a" />
            <span className="map-node node-b" />
            <span className="map-node node-c" />
            <span className="map-route route-a" />
            <span className="map-route route-b" />
          </div>

          <div className="ops-metric-grid">
            <Metric label={text.forecast} value="12.8 MWh" />
            <Metric label={text.saving} value="18.4%" accent />
            <Metric label={text.health} value="92" />
            <Metric label={text.alerts} value="6" warning />
          </div>

          <div className="asset-list">
            {previewRows.map((row) => (
              <div key={row.site} className="asset-row">
                <div>
                  <strong>{row.site}</strong>
                  <span>{row.status}</span>
                </div>
                <div className="load-track">
                  <i style={{ width: `${row.load}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </section>

      <section className="module-strip">
        {text.modules.map((module) => (
          <span key={module}>{module}</span>
        ))}
      </section>

      <section className="outcome-grid">
        {text.outcomes.map(([title, body]) => (
          <article key={title} className="outcome-card">
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>

      <section className="trust-suite" aria-labelledby="trust-suite-title">
        <div className="trust-suite-head">
          <span className="eyebrow-pill">{language === 'zh' ? '企业可信度' : 'Enterprise trust'}</span>
          <h2 id="trust-suite-title">{text.trustTitle}</h2>
          <p>{text.trustLead}</p>
        </div>

        <div className="customer-logo-panel">
          <strong>{text.logoTitle}</strong>
          <div>
            {text.logos.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
        </div>

        <div className="trust-info-grid">
          <TrustCard title={text.securityTitle} items={text.security} />
          <TrustCard title={text.deploymentTitle} items={text.deployment} />
        </div>

        <div className="trust-delivery-grid">
          <article>
            <h3>{text.supportTitle}</h3>
            <ul>
              {text.support.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>
          <article>
            <h3>{text.versionTitle}</h3>
            <ul>
              {text.version.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>
        </div>

        <div className="demo-request-panel">
          <div>
            <span className="live-dot">{language === 'zh' ? '可演示流程' : 'Demo-ready flow'}</span>
            <h3>{text.contactTitle}</h3>
            <p>{text.contactLead}</p>
            {demoSubmitted && <strong className="demo-submit-note">{text.submitted}</strong>}
          </div>
          <form onSubmit={handleDemoSubmit}>
            <input name="company" placeholder={text.fields.company} required />
            <input name="contact" placeholder={text.fields.contact} required />
            <input name="phone" placeholder={text.fields.phone} required />
            <textarea name="needs" placeholder={text.fields.needs} rows={4} />
            <button type="submit">{text.submit}</button>
          </form>
        </div>
      </section>
    </PreLoginLayout>
  )
}

const TrustCard = ({ title, items }) => (
  <article className="trust-card">
    <h3>{title}</h3>
    <div>
      {items.map(([heading, body]) => (
        <section key={heading}>
          <strong>{heading}</strong>
          <p>{body}</p>
        </section>
      ))}
    </div>
  </article>
)

const Metric = ({ label, value, accent = false, warning = false }) => (
  <div className={accent ? 'ops-metric accent' : warning ? 'ops-metric warning' : 'ops-metric'}>
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
)

export default Home
