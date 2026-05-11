import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext.jsx'

const copy = {
  zh: {
    brand: 'Energy Orbit',
    switchLanguage: 'English',
    nav: [
      ['产品', '/product'],
      ['集成实施', '/integrations'],
      ['案例方案', '/stories'],
      ['定价', '/pricing'],
      ['安全资料', '/resources'],
      ['常见问题', '/faq']
    ],
    trial: '试用',
    contact: '联系销售',
    productTitle: '产品',
    productLead: '从能耗监测、异常告警到节省复盘，Energy Orbit 把能源管理变成可执行的日常运营流程。',
    tabs: ['监测', '告警', '洞察', '报表', '集成', 'API'],
    capabilityTitle: '从数据接入到节省复盘',
    capabilityBody: '客户购买的不是一个上传工具，而是一套能源运营流程。每个模块都围绕发现问题、分配动作、证明结果设计。',
    capabilities: [
      ['实时仪表盘', '统一查看站点、设备、能耗、费用和健康度。'],
      ['告警与工单', '把异常转成可跟踪任务，避免问题停留在报表里。'],
      ['性能分析', '识别高耗能设备、低效区域和异常时间段。'],
      ['节省报告', '导出管理层可读的节省金额、趋势和复盘记录。'],
      ['运营预测', '根据近期趋势生成未来 7 天能耗与费用预测。'],
      ['设备台账', '把智能电表、HVAC、产线设备和区域关系整理成资产视图。']
    ],
    integrationTitle: '集成与实施',
    integrationLead: '把数据接入、系统部署和交付流程放在一个页面里，客户能同时看到“能接什么”和“怎么落地”。',
    integrations: [
      ['CSV / Excel', '适合早期项目、历史账单和人工巡检数据。'],
      ['REST API', '用于智能电表、BMS 和第三方系统自动推送读数。'],
      ['Smart meters', '接入电表后按设备、站点和区域持续同步。'],
      ['BMS', '对接楼宇自控系统，监控空调、照明和公共区域负载。'],
      ['IoT Gateway', '接入边缘网关，统一采集多品牌设备数据。'],
      ['Finance export', '把节省金额、成本趋势和回本周期交给财务复盘。']
    ],
    storiesTitle: '案例与行业方案',
    storiesLead: '把客户成果和行业场景放在一个页面里，先让客户看到适不适合自己，再看具体节省结果。',
    cases: [
      ['办公园区', '6 栋楼 / 23 台重点设备', '月度电费下降 18.4%', '夜间用电识别发现空调和公共照明在非办公时段持续运行。系统生成 9 个重复异常并分配给物业团队，30 天内预计节省 26,800 元。', ['12.7 MWh 用电浪费被避免', '42 小时人工巡检被节省', '异常处理周期从 5 天降至 1.5 天']],
      ['轻工业站点', '2 条产线 / 3 台高负载设备', '能源支出下降 14.2%', '设备排行显示压缩机和冷却泵长期处于高负载状态。团队调整运行时段并建立周度复盘，示例模型中 6 天收回优化成本。', ['3 台高负载设备完成优化', '峰值用电下降 11.6%', '每周生成 1 份节能复盘报告']],
      ['商业综合体', '商铺 / 公共区域 / 地下车库', '告警噪音减少 31%', '阈值分级和区域过滤把低价值告警从运营队列中剔除，让团队只关注高费用和高风险异常。', ['重复告警从 47 条降至 19 条', '高优先级响应时间缩短 38%', '月度报表整理时间减少 2 天']],
      ['学校园区', '教学楼 / 实验室 / 宿舍', '非教学时段能耗下降 16.9%', '系统识别周末和夜间实验室设备待机能耗偏高，并按楼栋生成巡检清单。', ['识别 14 个异常待机场景', '宿舍区夜间能耗下降 9.8%', '月度预算预测误差缩小到 6% 内']]
    ],
    faqTitle: '常见问题',
    faqLead: '这些问题是客户在采购能源监控系统前最常关心的几个点。',
    faqs: [
      ['必须先安装硬件吗？', '不需要。可以先用 CSV 或账单数据验证价值，再接入智能电表、BMS 或 API。'],
      ['CSV 会不会太基础？', 'CSV 只是低门槛入口。系统会继续生成仪表盘、告警、预测、报告和节省分析。'],
      ['能否接入第三方系统？', '可以。后端已经有 /api/meter-readings 和 /api/sync-status，用于展示智能电表、BMS、IoT 网关或外部平台同步。'],
      ['如何证明节省效果？', '通过基线、同周期对比、异常关闭记录、费用趋势和导出报告证明。'],
      ['数据是否会丢失？', '当前后端使用本地 JSON 持久化存储，演示数据会保存在 server/data 目录。正式部署可以换成数据库。'],
      ['适合哪些客户？', '办公园区、学校、商业综合体、轻工业站点、物业团队和需要能源成本复盘的企业。']
    ]
  },
  en: {
    brand: 'Energy Orbit',
    switchLanguage: '中文',
    nav: [
      ['Product', '/product'],
      ['Integrations & Delivery', '/integrations'],
      ['Stories & Solutions', '/stories'],
      ['Pricing', '/pricing'],
      ['Security & Resources', '/resources'],
      ['FAQ', '/faq']
    ],
    trial: 'Try demo',
    contact: 'Contact sales',
    productTitle: 'Product',
    productLead: 'Energy Orbit turns monitoring, alerts, insights, and savings review into a daily operating workflow.',
    tabs: ['Monitor', 'Alerts', 'Insights', 'Reports', 'Integrations', 'API'],
    capabilityTitle: 'From data intake to savings review',
    capabilityBody: 'Customers are not buying an upload tool. They are buying an operating workflow for finding issues, assigning action, and proving results.',
    capabilities: [
      ['Live dashboard', 'View sites, devices, consumption, spend, and health in one place.'],
      ['Alerts and tickets', 'Turn anomalies into trackable actions instead of leaving them in reports.'],
      ['Performance analysis', 'Find high-load devices, inefficient areas, and abnormal time windows.'],
      ['Savings reports', 'Export management-ready savings, trends, and review records.'],
      ['Operations forecast', 'Generate next 7-day energy and cost forecasts from recent trends.'],
      ['Device registry', 'Map smart meters, HVAC, production equipment, and site relationships.']
    ],
    integrationTitle: 'Integrations & Delivery',
    integrationLead: 'Show what the system can connect to and how it can be deployed in one buyer-friendly page.',
    integrations: [
      ['CSV / Excel', 'Best for early pilots, historical bills, and inspection records.'],
      ['REST API', 'Push readings from smart meters, BMS, and external platforms.'],
      ['Smart meters', 'Continuously sync readings by device, site, and area.'],
      ['BMS', 'Monitor HVAC, lighting, and shared building loads.'],
      ['IoT Gateway', 'Collect multi-brand equipment data through edge gateways.'],
      ['Finance export', 'Send savings, cost trends, and payback evidence to finance teams.']
    ],
    storiesTitle: 'Stories & Industry Solutions',
    storiesLead: 'Show fit and outcomes in one place: who the product serves, what problems it solves, and what results can be tracked.',
    cases: [
      ['Office portfolio', '6 buildings / 23 priority devices', '18.4% lower monthly electricity cost', 'Night-load analysis revealed HVAC and shared lighting running outside office hours. The platform created 9 recurring anomalies and assigned them to facility teams, with an estimated monthly saving of $3,720.', ['12.7 MWh waste avoided', '42 inspection hours saved', 'Issue cycle reduced from 5 days to 1.5 days']],
      ['Light industrial site', '2 production lines / 3 high-load devices', '14.2% energy spend reduction', 'Device ranking showed compressors and cooling pumps staying at high load. The team adjusted schedules and created weekly reviews, reaching payback in 6 days in the sample model.', ['3 high-load devices optimized', 'Peak load reduced by 11.6%', '1 weekly savings review generated']],
      ['Commercial complex', 'Retail / public areas / parking', '31% fewer noisy alerts', 'Threshold tiers and area filters removed low-value alerts from the operations queue so teams could focus on expensive and high-risk anomalies.', ['Recurring alerts reduced from 47 to 19', 'High-priority response improved by 38%', 'Monthly reporting reduced by 2 days']],
      ['Education campus', 'Classrooms / labs / dormitories', '16.9% lower off-hours consumption', 'The system found weekend and night standby loads in lab equipment, then generated building-level inspection lists for the facilities team.', ['14 standby-load scenarios identified', 'Dormitory night load reduced by 9.8%', 'Budget forecast error kept within 6%']]
    ],
    faqTitle: 'FAQ',
    faqLead: 'These are the questions buyers usually ask before adopting an energy monitoring platform.',
    faqs: [
      ['Do we need hardware first?', 'No. Start with CSV or utility bills, then connect smart meters, BMS, or APIs later.'],
      ['Is CSV too basic?', 'CSV is only the entry point. The platform turns records into dashboards, alerts, forecasts, reports, and savings analysis.'],
      ['Can it connect to external systems?', 'Yes. The backend already exposes /api/meter-readings and /api/sync-status for smart meters, BMS, IoT gateways, or external platforms.'],
      ['How do we prove savings?', 'Use baselines, like-for-like period comparison, closed anomaly records, cost trends, and exportable reports.'],
      ['Will demo data persist?', 'The current backend uses local JSON persistence under server/data. Production can move to a database.'],
      ['Who is this for?', 'Office portfolios, schools, commercial buildings, light industrial sites, facility teams, and companies reviewing energy cost.']
    ]
  }
}

const storyDetails = {
  zh: [
    {
      industry: '物业能源运营',
      before: '原来每周由 3 名运营人员手工汇总电表、账单和巡检记录，异常通常到月底才被发现。',
      after: '导入历史数据后，系统把夜间负载、重复告警和高耗设备放进同一张运营看板，并形成周度复盘。',
      quote: '以前我们只知道电费高，现在能看到哪栋楼、哪个时段、哪类设备在拖累成本。',
      person: '林嘉辰，园区运营经理',
      proof: ['首周识别 9 个重复异常', '30 天预计节省 ¥26,800', '月度复盘准备时间减少 42 小时']
    },
    {
      industry: '轻工业与产线能耗',
      before: '压缩机和冷却泵缺少统一监测，产线负责人只能根据经验判断是否存在浪费。',
      after: '系统按设备负载、峰值时段和费用影响排序，把需要先处理的设备直接推给运维团队。',
      quote: '最有价值的是优先级，不是又多一张图表。我们终于知道先动哪台设备。',
      person: '周明，设备主管',
      proof: ['3 台高负载设备完成优化', '峰值用电下降 11.6%', '示例模型 6 天回收优化成本']
    },
    {
      industry: '商业综合体管理',
      before: '告警太多、价值不清，运营团队容易忽略真正影响费用和客户体验的异常。',
      after: '通过区域过滤和阈值分级，低价值提醒被降噪，高费用异常进入优先处理队列。',
      quote: '告警少了，但重要问题更明显了。我们能把时间放在真正影响账单的地方。',
      person: '陈若妍，商业项目负责人',
      proof: ['重复告警从 47 条降至 19 条', '高优先级响应时间缩短 38%', '月度报表整理减少 2 天']
    },
    {
      industry: '校园设施管理',
      before: '教学楼、实验室和宿舍用电规律不同，人工报表很难判断哪些能耗是异常。',
      after: '系统把非教学时段、周末待机和宿舍夜间负载拆开分析，形成楼栋级巡检清单。',
      quote: '它把我们以前说不清的异常变成了可以安排给楼栋负责人的任务。',
      person: '许宁，校园后勤主任',
      proof: ['识别 14 个异常待机场景', '宿舍夜间能耗下降 9.8%', '预算预测误差控制在 6% 内']
    }
  ],
  en: [
    {
      industry: 'Facility energy operations',
      before: 'Three operators manually merged meter exports, bills, and inspection notes every week, so issues were often found at month end.',
      after: 'After importing historical data, night load, recurring alerts, and high-load assets were combined into one operating review.',
      quote: 'We no longer just know the bill is high. We can see which building, hour, and device group is driving it.',
      person: 'Jason Lin, Portfolio Operations Manager',
      proof: ['9 recurring anomalies identified in week one', '$3,720 estimated monthly saving', '42 reporting hours removed']
    },
    {
      industry: 'Light industrial energy',
      before: 'Compressors and cooling pumps were monitored separately, leaving line managers to guess where waste came from.',
      after: 'The system ranked equipment by load, peak timing, and cost impact so maintenance knew which assets to handle first.',
      quote: 'The value is priority, not another chart. We finally know which equipment to touch first.',
      person: 'Ming Zhou, Equipment Lead',
      proof: ['3 high-load assets optimized', '11.6% lower peak demand', '6-day payback in sample model']
    },
    {
      industry: 'Commercial complex management',
      before: 'Too many alerts made the operations team miss the anomalies that actually affected cost and tenant experience.',
      after: 'Area filters and threshold tiers reduced low-value noise and moved expensive anomalies into a priority queue.',
      quote: 'There are fewer alerts, but the important ones are clearer. The team spends time where the bill changes.',
      person: 'Renee Chen, Commercial Asset Manager',
      proof: ['Recurring alerts reduced from 47 to 19', '38% faster high-priority response', '2 days removed from monthly reporting']
    },
    {
      industry: 'Campus facility management',
      before: 'Classrooms, labs, and dormitories had different usage patterns, making manual reports hard to interpret.',
      after: 'The system separated off-hour, weekend standby, and night dormitory loads into building-level inspection lists.',
      quote: 'It turned vague anomalies into tasks we could assign to building owners.',
      person: 'Ning Xu, Campus Facility Director',
      proof: ['14 standby-load scenarios found', '9.8% lower dormitory night load', 'Forecast error kept within 6%']
    }
  ]
}

export const PreLoginNav = ({ active }) => {
  const { language, toggleLanguage } = useLanguage()
  const text = copy[language]

  return (
    <header className="product-nav">
      <Link to="/signin" className="product-brand">
        <span className="product-logo-mark" />
        <strong>{text.brand}</strong>
      </Link>
      <nav>
        {text.nav.map(([label, path]) => (
          <Link key={path} to={path} className={active === path ? 'active' : ''}>{label}</Link>
        ))}
      </nav>
      <div className="product-nav-actions">
        <button type="button" onClick={toggleLanguage}>{text.switchLanguage}</button>
        <Link to="/signin">{text.trial}</Link>
        <Link to="/contact-sales">{text.contact}</Link>
      </div>
    </header>
  )
}

const PageShell = ({ active, title, lead, children }) => (
  <div className="prelogin-product-page">
    <PreLoginNav active={active} />
    <main className="prelogin-subpage">
      <section className="subpage-hero">
        <h1>{title}</h1>
        <p>{lead}</p>
      </section>
      {children}
    </main>
  </div>
)

const productModuleCopy = {
  zh: [
    {
      key: 'monitor',
      tab: '监测',
      eyebrow: '实时监测',
      title: '从数据接入到节省复盘',
      body: '客户购买的不是一个上传工具，而是一套能源运营流程。所有站点、设备、能耗、费用和健康度会进入同一个运营视图。',
      metrics: ['92 健康度', '18.4% 节省机会', '6 个站点'],
      bullets: ['智能导入 CSV / JSON / 太阳能原始数据', '区域、设备、费用与能耗统一看板', '自动识别高耗能设备和异常时段'],
      outcomes: ['10 分钟完成历史数据接入', '减少人工汇总表格时间', '让客户第一眼看到资产状态'],
      cta: '进入演示后台'
    },
    {
      key: 'alerts',
      tab: '告警',
      eyebrow: '异常告警',
      title: '把异常变成能跟进的处理队列',
      body: '不是简单弹出红色提示，而是把高能耗、高费用、重复异常分成优先级，让物业、设备和财务团队知道先处理什么。',
      metrics: ['31% 告警降噪', '38% 响应提升', '19 条重复告警关闭'],
      bullets: ['高优先级、区域、设备多维筛选', '异常费用池自动汇总', '每条告警带处理建议和责任动作'],
      outcomes: ['减少无效告警干扰', '缩短异常响应时间', '保留处理记录证明运营动作'],
      cta: '查看告警队列'
    },
    {
      key: 'insights',
      tab: '洞察',
      eyebrow: '数据洞察',
      title: '从能耗曲线里找到真正的节省机会',
      body: '系统会分析设备排行、区域对比、峰谷变化和下周趋势，把“哪里浪费、为什么浪费、下一步做什么”讲清楚。',
      metrics: ['Top 5 高耗设备', '7 天预测', '11.6% 峰值下降'],
      bullets: ['设备与区域能耗排行', '下周能耗和费用预测', '识别夜间待机与异常峰值'],
      outcomes: ['让客户看到可执行建议', '把数据转成运营优先级', '支持周会和月度复盘'],
      cta: '查看洞察能力'
    },
    {
      key: 'reports',
      tab: '报表',
      eyebrow: '管理层报表',
      title: '把节能成果变成客户愿意汇报的材料',
      body: '报表模块不只是导出表格，而是把费用趋势、节省金额、异常关闭记录和回本周期整理成管理层可以直接看的结果。',
      metrics: ['2 天报表时间节省', '¥26,800 月节省估算', '6 天回本模型'],
      bullets: ['一键导出运营快照和节省模型', '按站点、设备、费用结构汇总', '适合销售演示、物业复盘和财务沟通'],
      outcomes: ['更容易证明 ROI', '降低客户内部汇报成本', '提高采购决策信心'],
      cta: '生成示例报表'
    },
    {
      key: 'integrations',
      tab: '集成',
      eyebrow: '系统集成',
      title: '先低门槛上线，再逐步接入真实硬件和业务系统',
      body: '客户可以先用 CSV、Excel、账单或太阳能板数据验证价值，后续再接入智能电表、BMS、IoT 网关和财务系统。',
      metrics: ['CSV / Excel', 'Smart Meter', 'BMS / IoT'],
      bullets: ['支持文件上传和智能字段识别', '接入电表、楼控和第三方能源平台', '同步状态、设备台账、异常链路统一管理'],
      outcomes: ['降低首次部署阻力', '适合试点到正式项目扩展', '让销售不被硬件前置条件卡住'],
      cta: '查看集成方式'
    },
    {
      key: 'api',
      tab: 'API',
      eyebrow: '开放 API',
      title: '让外部系统把读数直接推送进 Energy Orbit',
      body: '后端已经预留 API 接入演示，可以接收智能电表、BMS、IoT 网关或第三方系统推送的 meter readings，并进入同一套分析链路。',
      metrics: ['POST /meter-readings', 'Sync Status', 'JSON Spec'],
      bullets: ['支持批量读数接入', '自动生成设备、告警和统计', '可下载 API 演示规范给技术团队'],
      outcomes: ['让产品看起来具备企业级扩展能力', '方便对接客户已有系统', '从手动上传升级为自动同步'],
      cta: '查看 API 演示'
    }
  ],
  en: [
    {
      key: 'monitor',
      tab: 'Monitor',
      eyebrow: 'Live monitoring',
      title: 'From data intake to savings review',
      body: 'Customers are not buying an upload tool. They are buying an operating workflow that brings sites, devices, consumption, spend, and health into one view.',
      metrics: ['92 Health', '18.4% saving opportunity', '6 sites'],
      bullets: ['Smart import for CSV / JSON / solar raw data', 'Unified site, device, energy, and spend dashboard', 'Automatic high-load and abnormal time-window detection'],
      outcomes: ['Connect historical data in minutes', 'Reduce manual spreadsheet work', 'Show portfolio status immediately'],
      cta: 'Open demo console'
    },
    {
      key: 'alerts',
      tab: 'Alerts',
      eyebrow: 'Anomaly alerts',
      title: 'Turn anomalies into a trackable resolution queue',
      body: 'The module ranks high-energy, high-cost, and recurring anomalies so facility, equipment, and finance teams know what to handle first.',
      metrics: ['31% alert noise reduction', '38% faster response', '19 recurring alerts closed'],
      bullets: ['Priority, area, and device filtering', 'Automatic anomaly cost pool', 'Suggested action on every alert'],
      outcomes: ['Reduce alert noise', 'Shorten response time', 'Keep proof of operational action'],
      cta: 'View alert queue'
    },
    {
      key: 'insights',
      tab: 'Insights',
      eyebrow: 'Performance insights',
      title: 'Find real saving opportunities inside energy curves',
      body: 'The platform analyzes device ranking, area comparison, peak changes, and next-week forecasts so teams see where waste happens and what to do next.',
      metrics: ['Top 5 load devices', '7-day forecast', '11.6% lower peak'],
      bullets: ['Device and area ranking', 'Energy and cost forecasting', 'Night standby and abnormal peak detection'],
      outcomes: ['Make recommendations actionable', 'Turn data into priorities', 'Support weekly and monthly reviews'],
      cta: 'Explore insights'
    },
    {
      key: 'reports',
      tab: 'Reports',
      eyebrow: 'Executive reports',
      title: 'Package savings into material buyers can report',
      body: 'Reports turn cost trends, saving estimates, closed anomaly records, and payback into management-ready evidence.',
      metrics: ['2 reporting days saved', '$3,720 monthly saving model', '6-day payback model'],
      bullets: ['Export operating snapshots and saving models', 'Summaries by site, device, and cost structure', 'Useful for sales, facility reviews, and finance'],
      outcomes: ['Prove ROI more easily', 'Lower internal reporting cost', 'Increase purchase confidence'],
      cta: 'Generate sample report'
    },
    {
      key: 'integrations',
      tab: 'Integrations',
      eyebrow: 'System integration',
      title: 'Start low-friction, then connect hardware and business systems',
      body: 'Teams can prove value with CSV, Excel, bills, or solar panel data first, then connect smart meters, BMS, IoT gateways, and finance systems.',
      metrics: ['CSV / Excel', 'Smart Meter', 'BMS / IoT'],
      bullets: ['Smart field recognition for uploads', 'Meter, BMS, and third-party platform intake', 'Sync status, device registry, and alert chain unified'],
      outcomes: ['Lower deployment friction', 'Scale from pilot to production', 'Avoid hardware-first sales blockers'],
      cta: 'View integrations'
    },
    {
      key: 'api',
      tab: 'API',
      eyebrow: 'Open API',
      title: 'Let external systems push readings into Energy Orbit',
      body: 'The backend exposes API demo flows for smart meters, BMS, IoT gateways, and third-party platforms, feeding the same analytics chain.',
      metrics: ['POST /meter-readings', 'Sync Status', 'JSON Spec'],
      bullets: ['Batch reading ingestion', 'Automatic device, alert, and analytics generation', 'Downloadable API spec for technical buyers'],
      outcomes: ['Signal enterprise expandability', 'Connect customer systems', 'Move from upload to automated sync'],
      cta: 'View API demo'
    }
  ]
}

export const ProductPage = () => {
  const { language } = useLanguage()
  const text = copy[language]
  const modules = productModuleCopy[language]
  const [activeModuleKey, setActiveModuleKey] = useState(modules[0].key)
  const activeModule = modules.find((item) => item.key === activeModuleKey) || modules[0]

  return (
    <PageShell active="/product" title={text.productTitle} lead={text.productLead}>
      <section className="product-showcase">
        <div className="product-tabs">
          {modules.map((module) => (
            <button
              key={module.key}
              type="button"
              className={module.key === activeModule.key ? 'active' : ''}
              onClick={() => setActiveModuleKey(module.key)}
            >
              {module.tab}
            </button>
          ))}
        </div>
        <div className="product-feature-row interactive">
          <div>
            <FeatureIcon />
            <span className="product-module-eyebrow">{activeModule.eyebrow}</span>
            <h2>{activeModule.title}</h2>
            <p>{activeModule.body}</p>
            <div className="product-module-actions">
              <Link to="/signin">{activeModule.cta}</Link>
              <Link to={activeModule.key === 'integrations' ? '/integrations' : activeModule.key === 'reports' ? '/stories' : '/faq'}>
                {language === 'zh' ? '了解采购问题' : 'Buyer questions'}
              </Link>
            </div>
            <div className="product-evidence-chips" aria-label={language === 'zh' ? '成交证据' : 'Buying proof'}>
              {activeModule.outcomes.map((item) => <span key={item}>{item}</span>)}
            </div>
          </div>
          <BrowserMockup module={activeModule} language={language} />
        </div>
        {activeModule.key === 'monitor' && (
          <div className="product-module-proof">
            <div>
              <h3>{language === 'zh' ? '为什么客户会买' : 'Why buyers care'}</h3>
              <ul>{activeModule.outcomes.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
            <div>
              <h3>{language === 'zh' ? '交付后能看到什么' : 'What they get'}</h3>
              <ul>{activeModule.bullets.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          </div>
        )}
        {activeModule.key === 'monitor' && (
          <div className="product-capability-grid compact-focus">
            {activeModule.bullets.map((body, index) => (
              <article key={body}>
                <span />
                <h3>{language === 'zh' ? ['接入', '判断', '行动'][index] : ['Intake', 'Decision', 'Action'][index]}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </PageShell>
  )
}

export const IntegrationsPage = () => {
  const { language } = useLanguage()
  const text = copy[language]
  const implementation = pageData[language].implementation

  return (
    <PageShell active="/integrations" title={text.integrationTitle} lead={text.integrationLead}>
      <section className="integration-section subpage-section">
        <div className="integration-grid detailed">
          {text.integrations.map(([title, body]) => (
            <article key={title}>
              <strong>{title}</strong>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="commercial-section merged-implementation-section">
        <div className="merged-implementation-head">
          <span>{language === 'zh' ? '交付流程' : 'Delivery workflow'}</span>
          <h2>{implementation.title}</h2>
          <p>{implementation.lead}</p>
        </div>
        <div className="merged-implementation-grid">
          {implementation.cards.map(([title, body, points], index) => (
            <article key={title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <strong>{title}</strong>
              <p>{body}</p>
              <ul>{points.slice(0, 2).map((point) => <li key={point}>{point}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>
    </PageShell>
  )
}

export const StoriesPage = () => {
  const { language } = useLanguage()
  const text = copy[language]
  const details = storyDetails[language]
  const solutions = pageData[language].solutions

  return (
    <PageShell active="/stories" title={text.storiesTitle} lead={text.storiesLead}>
      <section className="commercial-section merged-solution-strip">
        <div>
          <span>{language === 'zh' ? '适用行业' : 'Industries'}</span>
          <h2>{solutions.title}</h2>
          <p>{solutions.lead}</p>
        </div>
        <div className="merged-solution-grid">
          {solutions.cards.map(([title, body, points]) => (
            <article key={title}>
              <strong>{title}</strong>
              <p>{body}</p>
              <ul>{points.slice(0, 2).map((point) => <li key={point}>{point}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>
      <section className="story-section subpage-section">
        <div className="story-card-grid">
          {text.cases.map(([type, location, result, detail, metrics], index) => (
            <article key={type}>
              <div className="story-card-header">
                <small>{details[index].industry}</small>
                <strong>{type}</strong>
                <span>{location}</span>
              </div>
              <h3>{result}</h3>
              <p>{detail}</p>
              <div className="story-before-after">
                <div>
                  <b>{language === 'zh' ? '使用前' : 'Before'}</b>
                  <p>{details[index].before}</p>
                </div>
                <div>
                  <b>{language === 'zh' ? '使用后' : 'After'}</b>
                  <p>{details[index].after}</p>
                </div>
              </div>
              <blockquote>
                “{details[index].quote}”
                <cite>{details[index].person}</cite>
              </blockquote>
              <ul>{[...metrics, ...details[index].proof].map((metric, metricIndex) => <li key={`${type}-${metricIndex}-${metric}`}>{metric}</li>)}</ul>
              <Link className="story-card-action" to="/case-study">
                {language === 'zh' ? '查看案例详情' : 'View case detail'}
              </Link>
            </article>
          ))}
        </div>
      </section>
    </PageShell>
  )
}

export const FAQPage = () => {
  const { language } = useLanguage()
  const text = copy[language]
  const intakeText = language === 'zh'
    ? {
        eyebrow: '数据接入方式',
        title: '客户的数据可以通过三种方式进入 Energy Orbit',
        lead: '先用文件跑通演示，再用 API 或线下设备接入真实数据。每一种方式都会进入同一套监测、告警、预测和报表流程。',
        methods: [
          {
            name: '方式一：CSV / Excel 文件导入',
            tag: '最快试点',
            description: '适合历史电费账单、人工抄表记录、太阳能板导出文件和早期演示数据。',
            steps: ['进入数据管理页面', '上传 CSV / Excel 或粘贴原始数据', '确认字段映射和预览表格', '导入后自动生成仪表盘、报表和预测'],
            sample: 'timestamp,area,device_name,energy_kwh,cost,remark'
          },
          {
            name: '方式二：API 自动接入',
            tag: '正式网关',
            description: '适合智能电表、BMS、PLC、IoT 网关或第三方能源平台持续上传。',
            steps: ['生成 API Key', '注册设备连接器和校准参数', '调用 POST /api/meter-readings 上传读数', '系统自动去重、校验、评分并入库'],
            sample: '{"connector_id":1,"area":"Factory A","device_name":"Meter 01","energy_kwh":12.4}'
          },
          {
            name: '方式三：线下设备直连',
            tag: '现场采集',
            description: '适合 USB 串口电表、采集盒、本地网关和现场电脑直连设备。',
            steps: ['使用 Chrome 或 Edge 打开系统', '在数据管理页点击连接设备', '选择 USB / 串口网关', '设备按 JSON 或 CSV 一行一条输出，系统实时上传'],
            sample: '2026-05-01T09:00:00,Factory A,Meter 01,12.4,8.06,normal'
          }
        ],
        assuranceTitle: '接入后系统会自动做什么',
        assurances: ['时间格式校验，拒绝未来时间和无效读数', '重复数据拦截，避免同一条电表数据被算两次', 'Wh / W / kWh 单位换算和设备校准', '质量评分、异常标记、预测回测和告警联动'],
        cta: '进入后台试用接入'
      }
    : {
        eyebrow: 'Data intake options',
        title: 'Customer data can enter Energy Orbit in three ways',
        lead: 'Start with files for pilots, then move to APIs or on-site devices. Every path feeds the same monitoring, alerting, forecasting, and reporting workflow.',
        methods: [
          {
            name: 'Option 1: CSV / Excel import',
            tag: 'Fast pilot',
            description: 'Best for historical utility bills, manual meter logs, solar exports, and early demos.',
            steps: ['Open Data Management', 'Upload CSV / Excel or paste raw data', 'Confirm field mapping and preview', 'Dashboards, reports, and forecasts update automatically'],
            sample: 'timestamp,area,device_name,energy_kwh,cost,remark'
          },
          {
            name: 'Option 2: API integration',
            tag: 'Production gateway',
            description: 'Best for smart meters, BMS, PLC, IoT gateways, and third-party energy platforms.',
            steps: ['Generate an API key', 'Register connector and calibration settings', 'POST readings to /api/meter-readings', 'The system validates, deduplicates, scores, and stores readings'],
            sample: '{"connector_id":1,"area":"Factory A","device_name":"Meter 01","energy_kwh":12.4}'
          },
          {
            name: 'Option 3: On-site device connection',
            tag: 'Field collection',
            description: 'Best for USB serial meters, collector boxes, local gateways, and on-site computers.',
            steps: ['Open with Chrome or Edge', 'Click connect device in Data Management', 'Select USB / serial gateway', 'Output one JSON or CSV line per reading for realtime upload'],
            sample: '2026-05-01T09:00:00,Factory A,Meter 01,12.4,8.06,normal'
          }
        ],
        assuranceTitle: 'What happens after intake',
        assurances: ['Timestamp validation and invalid reading rejection', 'Duplicate protection so readings are not counted twice', 'Wh / W / kWh conversion and connector calibration', 'Quality score, anomaly flags, forecast backtesting, and alert linkage'],
        cta: 'Try data intake'
      }

  return (
    <PageShell active="/faq" title={text.faqTitle} lead={text.faqLead}>
      <section className="clean-faq-section subpage-section">
        <div>
          {text.faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="data-intake-section subpage-section">
        <div className="data-intake-head">
          <span>{intakeText.eyebrow}</span>
          <h2>{intakeText.title}</h2>
          <p>{intakeText.lead}</p>
        </div>
        <div className="data-intake-grid">
          {intakeText.methods.map((method, index) => (
            <article key={method.name} className="data-intake-card">
              <div className="data-intake-card-head">
                <span>{String(index + 1).padStart(2, '0')}</span>
                <em>{method.tag}</em>
              </div>
              <h3>{method.name}</h3>
              <p>{method.description}</p>
              <ol>
                {method.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <code>{method.sample}</code>
            </article>
          ))}
        </div>
        <div className="data-intake-assurance">
          <div>
            <h3>{intakeText.assuranceTitle}</h3>
            <ul>
              {intakeText.assurances.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <Link to="/signin">{intakeText.cta}</Link>
        </div>
      </section>
    </PageShell>
  )
}

const pageData = {
  zh: {
    pricing: {
      title: '定价',
      lead: '从演示试点到企业正式部署，按数据接入深度、站点规模和服务支持逐步升级。',
      cards: [
        ['Demo 试点版', '适合内部演示和小范围验证', ['CSV / Excel 导入', '基础仪表盘与告警', '演示报表中心'], '联系销售确认'],
        ['运营专业版', '适合园区、工厂和商业楼宇正式使用', ['多项目管理', 'API Key 与接入日志', '任务 / 工单流程'], '推荐方案'],
        ['企业私有化版', '适合对数据边界和权限要求更高的客户', ['企业内网 / 私有化部署', '权限与审计扩展', '真实设备和数据库接入'], '定制报价']
      ]
    },
    solutions: {
      title: '行业方案',
      lead: '围绕园区、学校、工厂和商业综合体的真实运营场景设计，不只是展示能耗曲线。',
      cards: [
        ['园区能源管理', '统一查看多栋楼、公共区域和设备负载，把异常变成物业跟进任务。', ['多楼宇视图', '公共照明与空调策略', '月度节省复盘']],
        ['学校校园后勤', '拆分教学楼、实验室、宿舍的用电规律，识别非教学时段浪费。', ['楼栋巡检清单', '实验室待机识别', '预算预测']],
        ['工厂产线能耗', '定位空压机、冷却泵和产线峰值，把节能建议转成可执行工单。', ['设备排行', '峰值控制', '运维责任闭环']],
        ['商业综合体', '减少低价值告警噪音，优先处理高费用和高风险区域。', ['租户 / 公区拆分', '告警降噪', '管理层报表']]
      ]
    },
    why: {
      title: '为什么选择我们',
      lead: 'Energy Orbit 的重点不是多做几张图，而是把能耗数据变成行动、责任和 ROI 证据。',
      cards: [
        ['从数据到行动', '导入后自动进入监测、告警、洞察、任务和报表流程。'],
        ['先低门槛验证', '先用 CSV / Excel 跑通价值，再升级 API、设备和数据库。'],
        ['适合销售演示', '页面、后台和案例都围绕客户采购决策设计。'],
        ['可扩展企业能力', '权限、安全、项目、工单、日志和私有化部署都已具备演示基础。']
      ]
    },
    security: {
      title: '权限与安全说明',
      lead: '面向企业客户说明数据边界、角色权限、部署方式和后续安全扩展能力。',
      cards: [
        ['数据使用边界', '导入数据仅用于本地 / 平台能耗分析、异常识别、报表和演示，不用于无关用途。'],
        ['角色权限', '管理员、运维、财务、查看者拥有不同操作权限，查看者不能修改数据。'],
        ['部署方式', '支持云端部署、企业内网部署和私有化部署，后续可接入真实数据库。'],
        ['后续安全扩展', '可扩展登录审计、操作日志、API Key 管理、数据备份和访问控制策略。']
      ]
    },
    implementation: {
      title: '实施与交付流程',
      lead: '把系统从演示工具推进到可上线项目，客户最关心的是怎么部署、谁负责、多久看到结果。',
      cards: [
        ['第 1 阶段：数据试点', '1 周内导入历史账单、CSV / Excel 或样例电表数据，确认字段、基线和异常阈值。', ['导入模板确认', '字段映射与质量检查', '生成首版仪表盘']],
        ['第 2 阶段：运营配置', '2-4 周完成站点、区域、设备、告警规则、角色权限和报表口径配置。', ['多项目结构', '告警优先级', '管理层报表口径']],
        ['第 3 阶段：系统部署', '根据客户要求选择云端、企业内网或私有化部署，后续接入真实数据库与设备。', ['云端部署', '内网部署', '私有化部署']],
        ['第 4 阶段：培训与验收', '面向管理层、运维和财务分别演示使用流程，并交付月度复盘模板。', ['操作培训', '导入指导', '验收清单']]
      ]
    },
    caseStudy: {
      title: '客户案例详情',
      lead: '用更完整的业务背景、实施过程和结果说明，让案例看起来像正式销售材料，而不是简单截图。',
      summary: ['办公园区能源管理试点', '6 栋楼，23 台重点设备', '30 天演示周期'],
      blocks: [
        ['客户背景', '某城市办公园区由多栋写字楼、共享会议中心和地下车库组成，物业团队每月需要合并电表、账单和巡检记录，人工复盘耗时较长。'],
        ['主要问题', '夜间空调、公共照明和车库通风设备存在待机负载，但传统账单只能看到总费用，无法快速定位责任区域。'],
        ['实施动作', '先导入 3 个月历史 CSV / Excel 数据，建立楼栋、区域、设备维度，再配置高能耗阈值、夜间负载规则和周度复盘报表。'],
        ['交付结果', '试点期识别 9 个重复异常，形成 6 条巡检任务，预计月度节省 26,800 元，并将月度复盘准备时间减少约 42 小时。']
      ],
      metrics: ['18.4% 月度电费优化空间', '12.7 MWh 异常耗电被识别', '1.5 天平均异常处理周期', '42 小时人工整理时间节省']
    },
    resources: {
      title: '安全与资料',
      lead: '把企业客户最关心的数据边界、权限部署和资料下载放在一起，减少顶部导航数量，也更像正式销售入口。',
      cards: [
        ['能源运营白皮书', '说明能源监控、异常处理、节省复盘和 ROI 证明路径。', '下载白皮书', '/resources/energy-orbit-whitepaper.md'],
        ['园区案例研究', '展示办公园区如何识别夜间负载并节省月度电费。', '下载案例', '/resources/industrial-park-case-study.md'],
        ['工厂节能清单', '帮助客户评估空压机、冷却泵和产线高峰能耗。', '下载清单', '/resources/factory-energy-saving-checklist.md']
      ]
    },
    demo: {
      title: '在线预约演示',
      lead: '提交公司、联系人和需求场景后，可用于演示完整的销售线索收集流程。',
      sent: '已提交演示需求，请联系 506080712@qq.com 跟进。'
    }
  },
  en: {
    pricing: {
      title: 'Pricing',
      lead: 'Upgrade from demo pilots to enterprise deployment by intake depth, site scale, and support level.',
      cards: [
        ['Demo Pilot', 'For internal demos and small validation projects', ['CSV / Excel intake', 'Basic dashboards and alerts', 'Demo report center'], 'Contact sales'],
        ['Operations Pro', 'For parks, factories, and commercial buildings', ['Multi-project management', 'API keys and sync logs', 'Task workflow'], 'Recommended'],
        ['Enterprise Private', 'For stricter data and permission requirements', ['Private deployment', 'Permissions and audit extension', 'Real devices and database'], 'Custom quote']
      ]
    },
    solutions: {
      title: 'Solutions',
      lead: 'Designed around parks, schools, factories, and commercial buildings, not just energy charts.',
      cards: [
        ['Industrial parks', 'Unify buildings, public areas, and equipment loads into follow-up tasks.', ['Multi-building view', 'Lighting and HVAC strategy', 'Monthly savings review']],
        ['Education campuses', 'Separate classrooms, labs, and dormitory patterns to find off-hour waste.', ['Building inspection lists', 'Lab standby detection', 'Budget forecasting']],
        ['Factories', 'Prioritize compressors, cooling pumps, and peak line loads as work orders.', ['Device ranking', 'Peak control', 'Maintenance ownership']],
        ['Commercial complexes', 'Reduce alert noise and focus on costly, high-risk areas.', ['Tenant / common-area split', 'Alert reduction', 'Executive reports']]
      ]
    },
    why: {
      title: 'Why Us',
      lead: 'Energy Orbit turns energy data into action, ownership, and ROI evidence.',
      cards: [
        ['Data to action', 'Imports flow into monitoring, alerts, insights, tasks, and reports.'],
        ['Low-friction validation', 'Start with CSV / Excel, then add APIs, devices, and databases.'],
        ['Sales-demo ready', 'Pages, backend, and cases are designed around buyer decisions.'],
        ['Enterprise-ready path', 'Permissions, security, projects, tickets, logs, and private deployment are demo-ready.']
      ]
    },
    security: {
      title: 'Permissions & Security',
      lead: 'Explain data boundaries, roles, deployment options, and security extension paths for enterprise buyers.',
      cards: [
        ['Data boundary', 'Imported data is used only for analysis, anomaly detection, reporting, and demos.'],
        ['Role permissions', 'Admins, operators, finance, and viewers have different permissions; viewers cannot modify data.'],
        ['Deployment', 'Supports cloud, intranet, and private deployment with future database connections.'],
        ['Security extension', 'Can extend login audit, operation logs, API keys, backup, and access control.']
      ]
    },
    implementation: {
      title: 'Implementation & Delivery',
      lead: 'Move from demo to launch with a clear plan for deployment, ownership, timeline, and measurable outcomes.',
      cards: [
        ['Phase 1: Data pilot', 'Import historical bills, CSV / Excel, or sample meter readings within one week to confirm fields, baselines, and thresholds.', ['Import template', 'Field mapping', 'First dashboard']],
        ['Phase 2: Operations setup', 'Configure sites, areas, devices, alert rules, roles, and reporting logic in two to four weeks.', ['Project structure', 'Alert priority', 'Executive report logic']],
        ['Phase 3: Deployment', 'Choose cloud, intranet, or private deployment, then connect real databases and devices later.', ['Cloud deployment', 'Intranet deployment', 'Private deployment']],
        ['Phase 4: Training & acceptance', 'Train management, operations, and finance teams, then deliver a monthly review template.', ['User training', 'Import guidance', 'Acceptance checklist']]
      ]
    },
    caseStudy: {
      title: 'Case Study Detail',
      lead: 'A fuller story with background, implementation steps, and measurable outcomes for formal sales conversations.',
      summary: ['Office portfolio energy pilot', '6 buildings, 23 priority devices', '30-day demo cycle'],
      blocks: [
        ['Customer background', 'A business park with office buildings, shared meeting areas, and underground parking needed to merge meter exports, bills, and inspection notes every month.'],
        ['Main challenge', 'Night HVAC, public lighting, and parking ventilation created standby load, while utility bills only showed total cost.'],
        ['Implementation', 'Three months of CSV / Excel data were imported, then building, area, device, night-load, and weekly review rules were configured.'],
        ['Outcome', 'The pilot identified 9 recurring anomalies, generated 6 inspection tasks, estimated monthly savings of 26,800 RMB, and removed about 42 hours of reporting work.']
      ],
      metrics: ['18.4% monthly cost opportunity', '12.7 MWh anomaly load identified', '1.5-day average resolution cycle', '42 reporting hours saved']
    },
    resources: {
      title: 'Security & Resources',
      lead: 'Keep data boundaries, permissions, deployment notes, and downloads together as one enterprise sales entry.',
      cards: [
        ['Energy operations whitepaper', 'Explains monitoring, alert resolution, savings review, and ROI proof.', 'Download whitepaper', '/resources/energy-orbit-whitepaper.md'],
        ['Park case study', 'Shows how office portfolios detect night loads and reduce monthly electricity cost.', 'Download case', '/resources/industrial-park-case-study.md'],
        ['Factory saving checklist', 'Helps evaluate compressors, cooling pumps, and production peak loads.', 'Download checklist', '/resources/factory-energy-saving-checklist.md']
      ]
    },
    demo: {
      title: 'Book a Demo',
      lead: 'Submit company, contact, and scenario needs to demonstrate a complete sales lead flow.',
      sent: 'Demo request submitted. Please follow up via 506080712@qq.com.'
    }
  }
}

export const ContactSalesPage = () => {
  const { language } = useLanguage()
  const email = '506080712@qq.com'
  const [form, setForm] = useState({
    company: '',
    contact: '',
    phone: '',
    scenario: '',
    dataSource: '',
    requirement: ''
  })

  const text = language === 'zh'
    ? {
        title: '联系销售 / 预约演示',
        lead: '填写下面的联系模板后，可以直接打开邮箱发送给销售，也可以复制内容自己发。',
        emailLabel: '销售联系邮箱',
        send: '打开邮箱发送信息',
        copy: '复制联系模板',
        copied: '联系模板已复制',
        tipsTitle: '联系销售模板',
        labels: {
          company: '公司名称 / 行业',
          contact: '联系人',
          phone: '电话 / 邮箱',
          scenario: '演示场景',
          dataSource: '当前数据来源',
          requirement: '需求说明'
        },
        placeholders: {
          company: '例如：某某产业园 / 制造工厂 / 学校后勤',
          contact: '例如：张经理',
          phone: '例如：手机号或企业邮箱',
          scenario: '例如：园区、工厂、学校、商业综合体',
          dataSource: '例如：CSV、Excel、电表、BMS、IoT 网关',
          requirement: '例如：希望演示数据导入、告警、预测、报表导出和私有化部署'
        }
      }
    : {
        title: 'Contact sales / Book a demo',
        lead: 'Fill in the template below, then open your email client or copy the message.',
        emailLabel: 'Sales email',
        send: 'Open email client',
        copy: 'Copy contact template',
        copied: 'Contact template copied',
        tipsTitle: 'Sales contact template',
        labels: {
          company: 'Company / industry',
          contact: 'Contact person',
          phone: 'Phone / email',
          scenario: 'Demo scenario',
          dataSource: 'Current data source',
          requirement: 'Requirements'
        },
        placeholders: {
          company: 'Example: industrial park / factory / campus',
          contact: 'Example: Operations manager',
          phone: 'Example: phone or business email',
          scenario: 'Example: park, factory, school, commercial complex',
          dataSource: 'Example: CSV, Excel, meters, BMS, IoT gateway',
          requirement: 'Example: data import, alerts, forecasts, reports, private deployment'
        }
      }

  const updateForm = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const template = language === 'zh'
    ? `公司名称 / 行业：${form.company || '请填写'}\n联系人：${form.contact || '请填写'}\n电话 / 邮箱：${form.phone || '请填写'}\n演示场景：${form.scenario || '请填写'}\n当前数据来源：${form.dataSource || '请填写'}\n需求说明：${form.requirement || '请填写'}\n\n我希望了解 Energy Orbit 的产品演示、部署方式和企业版本。`
    : `Company / industry: ${form.company || 'Please fill in'}\nContact person: ${form.contact || 'Please fill in'}\nPhone / email: ${form.phone || 'Please fill in'}\nDemo scenario: ${form.scenario || 'Please fill in'}\nCurrent data source: ${form.dataSource || 'Please fill in'}\nRequirements: ${form.requirement || 'Please fill in'}\n\nI would like to learn about Energy Orbit demos, deployment options, and enterprise edition.`

  const subject = encodeURIComponent(language === 'zh' ? 'Energy Orbit 演示咨询' : 'Energy Orbit demo inquiry')
  const body = encodeURIComponent(template)

  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(template)
      window.alert(text.copied)
    } catch {
      window.alert(template)
    }
  }

  return (
    <PageShell active="" title={text.title} lead={text.lead}>
      <section className="contact-sales-section subpage-section">
        <article className="contact-sales-card">
          <span>{text.emailLabel}</span>
          <strong>{email}</strong>
          <p className="contact-sales-note">{language === 'zh' ? '填写右侧模板后，点击下面按钮会自动带入邮件正文。' : 'Fill in the template, then use the button below to generate the email body.'}</p>
          <div>
            <a href={`mailto:${email}?subject=${subject}&body=${body}`}>{text.send}</a>
            <button type="button" onClick={copyTemplate}>{text.copy}</button>
          </div>
          <pre className="contact-template-preview">{template}</pre>
        </article>
        <article className="contact-sales-card secondary contact-template-form">
          <h2>{text.tipsTitle}</h2>
          <label>{text.labels.company}<input name="company" value={form.company} onChange={updateForm} placeholder={text.placeholders.company} /></label>
          <label>{text.labels.contact}<input name="contact" value={form.contact} onChange={updateForm} placeholder={text.placeholders.contact} /></label>
          <label>{text.labels.phone}<input name="phone" value={form.phone} onChange={updateForm} placeholder={text.placeholders.phone} /></label>
          <label>{text.labels.scenario}<input name="scenario" value={form.scenario} onChange={updateForm} placeholder={text.placeholders.scenario} /></label>
          <label>{text.labels.dataSource}<input name="dataSource" value={form.dataSource} onChange={updateForm} placeholder={text.placeholders.dataSource} /></label>
          <label>{text.labels.requirement}<textarea name="requirement" value={form.requirement} onChange={updateForm} placeholder={text.placeholders.requirement} rows={5} /></label>
        </article>
      </section>
    </PageShell>
  )
}

export const PricingPage = () => {
  const { language } = useLanguage()
  const data = pageData[language].pricing
  return (
    <PageShell active="/pricing" title={data.title} lead={data.lead}>
      <section className="commercial-section pricing-grid">
        {data.cards.map(([title, body, features, badge]) => (
          <article key={title} className="commercial-card">
            <span>{badge}</span>
            <h2>{title}</h2>
            <p>{body}</p>
            <ul>{features.map((item) => <li key={item}>{item}</li>)}</ul>
            <Link to="/contact-sales">{language === 'zh' ? '联系销售' : 'Contact sales'}</Link>
          </article>
        ))}
      </section>
    </PageShell>
  )
}

export const SolutionsPage = () => {
  const { language } = useLanguage()
  const data = pageData[language].solutions
  return (
    <PageShell active="/solutions" title={data.title} lead={data.lead}>
      <section className="commercial-section solution-grid">
        {data.cards.map(([title, body, points]) => (
          <article key={title} className="commercial-card">
            <h2>{title}</h2>
            <p>{body}</p>
            <ul>{points.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        ))}
      </section>
    </PageShell>
  )
}

export const WhyUsPage = () => {
  const { language } = useLanguage()
  const data = pageData[language].why
  return (
    <PageShell active="/why-us" title={data.title} lead={data.lead}>
      <section className="commercial-section why-grid">
        {data.cards.map(([title, body], index) => (
          <article key={title} className="commercial-card numbered">
            <span>{String(index + 1).padStart(2, '0')}</span>
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
    </PageShell>
  )
}

export const SecurityPage = () => {
  const { language } = useLanguage()
  const data = pageData[language].security
  return (
    <PageShell active="/security" title={data.title} lead={data.lead}>
      <section className="commercial-section security-grid">
        {data.cards.map(([title, body]) => (
          <article key={title} className="commercial-card">
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
    </PageShell>
  )
}

export const ImplementationPage = () => {
  const { language } = useLanguage()
  const data = pageData[language].implementation
  return (
    <PageShell active="/implementation" title={data.title} lead={data.lead}>
      <section className="commercial-section implementation-grid">
        {data.cards.map(([title, body, points], index) => (
          <article key={title} className="commercial-card implementation-card">
            <span>{String(index + 1).padStart(2, '0')}</span>
            <h2>{title}</h2>
            <p>{body}</p>
            <ul>{points.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        ))}
      </section>
      <section className="commercial-section implementation-delivery">
        <div>
          <span>{language === 'zh' ? '交付承诺' : 'Delivery promise'}</span>
          <h2>{language === 'zh' ? '先跑通价值，再扩展真实设备' : 'Prove value first, then connect real equipment'}</h2>
          <p>
            {language === 'zh'
              ? '客户可以先用现有数据完成演示、验收和 ROI 判断，后续再逐步接入电表、BMS、IoT 网关和企业数据库，降低采购和实施风险。'
              : 'Customers can validate value with existing data first, then add smart meters, BMS, IoT gateways, and enterprise databases to reduce rollout risk.'}
          </p>
        </div>
        <Link to="/book-demo">{language === 'zh' ? '预约实施演示' : 'Book implementation demo'}</Link>
      </section>
    </PageShell>
  )
}

export const CaseStudyDetailPage = () => {
  const { language } = useLanguage()
  const data = pageData[language].caseStudy
  return (
    <PageShell active="/stories" title={data.title} lead={data.lead}>
      <section className="commercial-section case-detail-hero">
        <div>
          <span>{language === 'zh' ? '案例概览' : 'Case overview'}</span>
          <h2>{data.summary[0]}</h2>
          <p>{language === 'zh' ? '以下为产品演示用案例结构，可在正式销售时替换成真实客户授权数据。' : 'This demo case structure can be replaced with verified customer data for formal sales use.'}</p>
        </div>
        <div className="case-detail-metrics">
          {data.summary.map((item) => <strong key={item}>{item}</strong>)}
        </div>
      </section>
      <section className="commercial-section case-detail-grid">
        {data.blocks.map(([title, body]) => (
          <article key={title} className="commercial-card">
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
      <section className="commercial-section case-detail-results">
        {data.metrics.map((metric) => <article key={metric}>{metric}</article>)}
      </section>
    </PageShell>
  )
}

export const ResourcesPage = () => {
  const { language } = useLanguage()
  const data = pageData[language].resources
  const security = pageData[language].security
  const [activeResource, setActiveResource] = useState(null)
  const downloadResource = async (title, href) => {
    const response = await fetch(href)
    const content = await response.text()
    setActiveResource({ title, href, content })
    const blob = new Blob([`\ufeff${content}`], { type: 'text/markdown;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = href.split('/').pop()
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <PageShell active="/resources" title={data.title} lead={data.lead}>
      <section className="commercial-section merged-security-grid">
        {security.cards.map(([title, body]) => (
          <article key={title} className="commercial-card">
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
      <section className="commercial-section resource-grid">
        {data.cards.map(([title, body, action, href]) => (
          <article key={title} className="commercial-card">
            <h2>{title}</h2>
            <p>{body}</p>
            <button type="button" onClick={() => downloadResource(title, href)}>{action}</button>
            <a className="resource-open-link" href={href} target="_blank" rel="noreferrer">
              {language === 'zh' ? '如果下载无反应，点这里打开原文件' : 'Open file if download is blocked'}
            </a>
          </article>
        ))}
      </section>
      {activeResource && (
        <section className="commercial-section resource-reader">
          <div>
            <span>{language === 'zh' ? '资料预览' : 'Resource preview'}</span>
            <h2>{activeResource.title}</h2>
            <a href={activeResource.href} target="_blank" rel="noreferrer">{language === 'zh' ? '打开原文件' : 'Open original file'}</a>
          </div>
          <pre>{activeResource.content}</pre>
        </section>
      )}
    </PageShell>
  )
}

export const DemoBookingPage = () => {
  const { language } = useLanguage()
  const data = pageData[language].demo
  const [sent, setSent] = useState(false)
  return (
    <PageShell active="/book-demo" title={data.title} lead={data.lead}>
      <section className="commercial-section demo-booking-panel">
        <form onSubmit={(event) => { event.preventDefault(); setSent(true) }}>
          <input required placeholder={language === 'zh' ? '公司名称' : 'Company'} />
          <input required placeholder={language === 'zh' ? '联系人' : 'Contact person'} />
          <input required placeholder={language === 'zh' ? '电话 / 邮箱' : 'Phone / email'} />
          <select defaultValue="">
            <option value="" disabled>{language === 'zh' ? '选择演示场景' : 'Select demo scenario'}</option>
            <option>{language === 'zh' ? '园区' : 'Industrial park'}</option>
            <option>{language === 'zh' ? '学校' : 'School'}</option>
            <option>{language === 'zh' ? '工厂' : 'Factory'}</option>
            <option>{language === 'zh' ? '商业综合体' : 'Commercial complex'}</option>
          </select>
          <textarea rows={5} placeholder={language === 'zh' ? '需求说明' : 'Requirements'} />
          <button type="submit">{language === 'zh' ? '提交预约' : 'Submit request'}</button>
          {sent && <strong>{data.sent}</strong>}
        </form>
      </section>
    </PageShell>
  )
}

export const ROICalculatorPage = () => {
  const { language } = useLanguage()
  const [monthlyCost, setMonthlyCost] = useState(120000)
  const [savingRate, setSavingRate] = useState(12)
  const [implementation, setImplementation] = useState(36800)
  const monthlySaving = monthlyCost * (savingRate / 100)
  const annualSaving = monthlySaving * 12
  const paybackMonths = monthlySaving > 0 ? implementation / monthlySaving : 0
  return (
    <PageShell active="/roi-calculator" title={language === 'zh' ? 'ROI 计算器' : 'ROI Calculator'} lead={language === 'zh' ? '用简单模型估算节省金额、年度收益和回本周期，帮助客户理解采购价值。' : 'Estimate savings, annual value, and payback period with a simple buyer-facing model.'}>
      <section className="commercial-section roi-panel">
        <div className="roi-inputs">
          <label>{language === 'zh' ? '月度电费' : 'Monthly energy cost'}<input type="number" value={monthlyCost} onChange={(event) => setMonthlyCost(Number(event.target.value))} /></label>
          <label>{language === 'zh' ? '预计节省比例 (%)' : 'Expected saving rate (%)'}<input type="number" value={savingRate} onChange={(event) => setSavingRate(Number(event.target.value))} /></label>
          <label>{language === 'zh' ? '项目投入' : 'Implementation budget'}<input type="number" value={implementation} onChange={(event) => setImplementation(Number(event.target.value))} /></label>
        </div>
        <div className="roi-results">
          <article><span>{language === 'zh' ? '预计月节省' : 'Monthly saving'}</span><strong>{language === 'zh' ? `¥${monthlySaving.toFixed(0)}` : `$${(monthlySaving / 7.2).toFixed(0)}`}</strong></article>
          <article><span>{language === 'zh' ? '预计年节省' : 'Annual saving'}</span><strong>{language === 'zh' ? `¥${annualSaving.toFixed(0)}` : `$${(annualSaving / 7.2).toFixed(0)}`}</strong></article>
          <article><span>{language === 'zh' ? '回本周期' : 'Payback period'}</span><strong>{paybackMonths.toFixed(1)} {language === 'zh' ? '个月' : 'months'}</strong></article>
        </div>
      </section>
    </PageShell>
  )
}

export const FeatureIcon = () => (
  <span className="feature-icon" aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
)

const mockupRows = {
  zh: {
    monitor: ['Building A 夜间负载', 'Factory Line 2 峰值', 'Office Tower 健康度'],
    alerts: ['高费用异常', '重复夜间负载', '冷却泵持续高载'],
    insights: ['压缩机能耗排行', '公共照明异常', '下周费用预测'],
    reports: ['节省金额摘要', '异常关闭记录', '回本周期模型'],
    integrations: ['智能电表同步', 'BMS 空调负载', 'IoT 网关在线'],
    api: ['POST /meter-readings', 'GET /sync-status', '下载 JSON 规范']
  },
  en: {
    monitor: ['Building A night load', 'Factory Line 2 peak', 'Office Tower health'],
    alerts: ['High-cost anomaly', 'Recurring night load', 'Cooling pump overload'],
    insights: ['Compressor ranking', 'Lighting anomaly', 'Next-week forecast'],
    reports: ['Saving summary', 'Closed anomaly log', 'Payback model'],
    integrations: ['Smart meter sync', 'BMS HVAC load', 'IoT gateway online'],
    api: ['POST /meter-readings', 'GET /sync-status', 'Download JSON spec']
  }
}

const mockupHeights = {
  monitor: [58, 72, 46, 88, 64, 79, 52],
  alerts: [34, 88, 52, 76, 44, 91, 63],
  insights: [79, 48, 66, 93, 57, 72, 41],
  reports: [44, 54, 62, 73, 82, 90, 96],
  integrations: [88, 88, 74, 92, 68, 80, 96],
  api: [32, 45, 65, 52, 79, 86, 71]
}

const mockupPanels = {
  zh: {
    alerts: ['P1', '待处理', '建议：检查空调时段'],
    insights: ['Top 1', '压缩机 A', '节省机会 ¥8,400'],
    reports: ['PDF', '月度复盘', '可交付给管理层'],
    integrations: ['在线', '6 个连接器', '最近同步 2 分钟前'],
    api: ['200 OK', '24 条读数', '自动入库完成']
  },
  en: {
    alerts: ['P1', 'Open', 'Action: check HVAC schedule'],
    insights: ['Top 1', 'Compressor A', '$1,180 saving opportunity'],
    reports: ['PDF', 'Monthly review', 'Ready for executives'],
    integrations: ['Online', '6 connectors', 'Last sync 2 min ago'],
    api: ['200 OK', '24 readings', 'Saved automatically']
  }
}

export const BrowserMockup = ({ module, language = 'zh' }) => {
  const key = module?.key || 'monitor'
  const rows = mockupRows[language][key] || mockupRows[language].monitor
  const heights = mockupHeights[key] || mockupHeights.monitor
  const panel = mockupPanels[language][key]

  return (
    <div className={`browser-mockup ${key}`} aria-label="Energy Orbit product preview">
      <div className="browser-bar"><span /><span /><span /><i /></div>
      <div className="mockup-content">
        <aside><b>{module?.tab || 'Portfolio'}</b><span /><span /><span /></aside>
        <main>
          <div className="mockup-stat-row">
            {(module?.metrics || ['92', '18.4%', '6']).slice(0, 3).map((metric) => <strong key={metric}>{metric}</strong>)}
          </div>
          <div className="mockup-chart">
            {heights.map((height, index) => <span key={`${height}-${index}`} style={{ height: `${height}%` }} />)}
          </div>
          {panel && (
            <div className="mockup-focus-panel">
              {panel.map((item) => <strong key={item}>{item}</strong>)}
            </div>
          )}
          <div className="mockup-table">
            {rows.map((row, index) => (
              <div key={row}><b>{row}</b><i style={{ width: `${76 - index * 14}%` }} /></div>
            ))}
          </div>
        </main>
      </div>
    </div>
  )
}
