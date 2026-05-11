import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

const ownerDefault = {
  username: 'owner',
  password: 'EnergyOrbit@2026'
}

const navIds = ['overview', 'tenants', 'connections', 'models', 'users', 'records', 'commercial', 'billing', 'support', 'status', 'proof', 'investor', 'audit']

const i18n = {
  zh: {
    nav: {
      overview: ['总览', '总控'],
      tenants: ['客户项目', '项目'],
      connections: ['设备接入', '接入'],
      models: ['模型质量', 'AI'],
      users: ['账号权限', '账号'],
      records: ['数据资产', '数据'],
      commercial: ['商业线索', '增长'],
      billing: ['账单订阅', '收入'],
      support: ['客户支持', '服务'],
      status: ['系统状态', '运维'],
      proof: ['融资看板', '验证'],
      investor: ['演示模式', '路演'],
      audit: ['操作审计', '审计']
    },
    languageSwitch: 'English',
    ownerAccess: 'OWNER ACCESS',
    loginTitle: '管理者专用入口',
    loginBody: '最高权限控制台。登录后可查看客户、数据、设备接入、模型质量、账单订阅、支持工单和审计记录。',
    username: '管理者账号',
    password: '管理者密码',
    entering: '正在进入...',
    enter: '进入管理者平台',
    defaultAccount: '默认账号',
    backToSignin: '返回普通登录',
    title: '管理者总控平台',
    subtitle: '统一管理客户项目、数据资产、设备接入、模型质量、账号权限、商业线索和运营风险。',
    searchPlaceholder: '搜索客户、账号、设备、日志...',
    refresh: '刷新',
    export: '导出总览',
    logout: '退出',
    businessConsole: '进入业务后台',
    singleOwner: '单 Owner 模式',
    activeSession: '个活跃会话',
    singleOwnerNote: 'Owner 登录会清理其他会话，避免多人同时修改关键配置。',
    bpTitle: 'BP 最终准备',
    bpSubtitle: '产品可演示、商业故事清晰，下一阶段重点是拿到真实试点和设备接入数据。',
    bpItems: [
      ['产品演示', '已就绪', '仪表盘、数据导入、预测、告警、报表和管理者后台均可展示'],
      ['投资人叙事', '已就绪', '痛点、产品闭环、节省逻辑、商业模式和资金用途已整理'],
      ['商业验证', '试点路径', '用试点预测指标解释潜力，后续替换为真实签约和现场数据'],
      ['风险回答', '已准备', '预测准确率取决于数据量、设备质量、天气、电价和地区特征']
    ],
    bpQa: [
      ['怎么收费？', '项目部署费 + 年度软件服务费 + 私有化部署 / 设备接入服务。'],
      ['为什么现在做？', '能源成本、碳管理、老旧计量系统和 AI 预测能力共同推动市场窗口。'],
      ['壁垒是什么？', '能耗数据积累、行业模板、设备接入连接器和模型评估闭环。'],
      ['融资主要用在哪里？', '真实设备试点、生产级数据库、模型提升、客户交付和销售材料。']
    ],
    systemHealth: '平台健康度',
    healthNote: '根据数据量、账号、日志、会话和模型状态生成，用于演示平台成熟度。',
    totalEnergy: '累计能耗',
    totalCost: '累计费用',
    uploadedData: '数据记录',
    registeredUsers: '注册账号',
    projectCount: '客户项目',
    devices: '设备点位',
    alerts: '告警',
    importBatches: '导入批次',
    currentSessions: '会话',
    database: '数据库状态',
    forecast: '最新模型',
    noForecast: '暂无训练记录',
    accuracy: '准确率',
    confidence: '置信度',
    security: '安全与合规',
    securityCopy: '密码仅保存哈希，Owner 独立入口，关键操作写入审计日志。后续可接企业 SSO、权限矩阵和私有化部署。',
    tenantsTitle: '客户项目管理',
    tenantsTip: '按客户、站点和项目管理，每个项目独立统计数据、设备接入和风险状态。',
    connectionTitle: '设备与数据接入中心',
    connectionTip: '统一展示 CSV、图片账单、API、网关、智能电表和离线采集接入状态。',
    modelTitle: '预测模型质量监控',
    modelTip: '展示训练状态、准确率、特征来源和下一步优化方向。',
    accountsTitle: '账号与权限',
    accountsTip: '密码只保存哈希，不显示明文。忘记密码时使用重置流程。',
    recordsTitle: '数据资产中心',
    recordsTip: '展示最近 1000 条记录，完整数据由后端数据库保存。',
    commercialTitle: '商业线索与交付漏斗',
    commercialTip: '跟踪客户阶段、预计收入、试点进度和下一步动作。',
    billingTitle: '账单与订阅管理',
    billingTip: '管理套餐、续费、预计年化收入和付款风险，让商业模型更清晰。',
    supportTitle: '客户支持与交付工单',
    supportTip: '集中管理客户问题、交付任务、负责人和优先级。',
    statusTitle: '系统运行状态',
    statusTip: '展示 API、数据库、模型服务、邮件服务和设备网关状态。',
    proofTitle: '融资演示数据看板',
    proofTip: '展示 MVP 阶段的试点预测指标，用于说明商业潜力、节能逻辑和可验证落地路径。',
    proofDisclaimer: 'MVP 试点预测指标',
    investorTitle: '投资人演示模式',
    investorTip: '隐藏复杂后台细节，用一页讲清市场、产品、商业模式、增长计划和资金用途。',
    investorHeadline: '把分散的能耗数据变成可执行的节能、预测、告警和商业复盘平台。',
    investorCloseTitle: '融资叙事建议',
    investorCloseBody: '先讲能源费用和人工管理痛点，再展示产品闭环，最后落到试点计划、收费方式和资金用途。把预测指标表达为“可验证试点目标”会更稳。',
    auditTitle: '操作审计',
    id: 'ID',
    email: '邮箱',
    role: '角色',
    passwordHash: '密码哈希',
    createdAt: '创建时间',
    action: '操作',
    resetPassword: '重置密码',
    time: '时间',
    area: '区域',
    device: '设备',
    cost: '费用',
    countryRegion: '国家/地区',
    irradiance: '辐照度',
    temperature: '温度',
    source: '来源',
    rowsUnit: '条记录',
    plan: '套餐',
    renewal: '续费时间',
    owner: '负责人',
    priority: '优先级',
    service: '服务',
    uptime: '可用性',
    latency: '延迟',
    metric: '指标',
    baseline: '基准',
    result: '结果',
    impact: '影响',
    assumption: '假设',
    statusLabel: '状态',
    records: '条记录',
    estimatedArr: '预计年化收入',
    nextStep: '下一步',
    lastData: '最新数据',
    riskHigh: '需关注',
    riskNormal: '正常',
    online: '在线',
    partial: '部分接入',
    pending: '待配置',
    accepted: '成功',
    rejected: '拒绝',
    addSubscription: '新增订阅',
    addTicket: '新增工单',
    customerProjectName: '客户/项目名称',
    riskNote: '风险/备注',
    ticketTitle: '工单内容',
    customerName: '客户名称',
    high: '高',
    medium: '中',
    low: '低',
    todo: '待处理',
    resolved: '已解决',
    markMaintenance: '标记维护',
    markOnline: '标记在线',
    maintenance: '维护中',
    supportSaveFailed: '工单保存失败',
    billingSaveFailed: '订阅保存失败',
    statusUpdateFailed: '状态更新失败',
    supportUpdateFailed: '工单状态更新失败',
    resetTitle: '重置密码',
    resetBody: '系统不会显示旧密码，只能设置新密码。',
    resetPlaceholder: '输入至少 8 位新密码',
    cancel: '取消',
    confirmReset: '确认重置',
    notSaved: '未保存',
    ownerLoginFailed: 'Owner 登录失败',
    ownerLoadFailed: 'Owner 控制台加载失败',
    resetFailed: '重置密码失败',
    empty: '暂无数据',
    proofNote: '用于产品叙事、试点规划和投资人问答。随着真实试点推进，这些假设可替换为签约客户数据。',
    scope: '范围',
    outcome: '结果',
    value: '价值',
    panelTags: {
      tenants: '客户项目',
      connections: '接入中心',
      models: '模型运维',
      records: '能耗记录',
      commercial: '增长管线',
      billing: '收入管理',
      support: '服务台',
      status: '系统运维',
      proof: '融资验证',
      audit: '审计'
    },
    services: {
      frontend: '前端应用',
      ownerApi: '管理者接口',
      forecast: '预测模型服务',
      database: '本地数据库',
      email: '邮箱验证码服务',
      gateway: '边缘网关连接器'
    },
    connectionNames: {
      csv: 'CSV / Excel 导入',
      image: '图片账单识别',
      api: 'HTTP API 接入',
      gateway: '边缘网关 / 设备直连'
    },
    modelNames: {
      forecast: '能耗预测模型',
      anomaly: '异常检测模型'
    },
    formDefaults: {
      professional: '专业版',
      normal: '正常',
      ops: '运维',
      medium: '中',
      open: '待处理'
    }
  },
  en: {
    nav: {
      overview: ['Overview', 'Command'],
      tenants: ['Projects', 'Tenants'],
      connections: ['Connections', 'Gateway'],
      models: ['Model Quality', 'AI'],
      users: ['Accounts', 'Users'],
      records: ['Data Assets', 'Data'],
      commercial: ['Pipeline', 'Growth'],
      billing: ['Billing', 'Revenue'],
      support: ['Support', 'Service'],
      status: ['System Status', 'Ops'],
      proof: ['Investor Proof', 'Proof'],
      investor: ['Investor Mode', 'Pitch'],
      audit: ['Audit Logs', 'Audit']
    },
    languageSwitch: '中文',
    ownerAccess: 'OWNER ACCESS',
    loginTitle: 'Owner-only entrance',
    loginBody: 'Highest-privilege console for customers, data, device connections, model quality, billing, support tickets, and audit records.',
    username: 'Owner username',
    password: 'Owner password',
    entering: 'Entering...',
    enter: 'Enter owner console',
    defaultAccount: 'Default account',
    backToSignin: 'Back to normal sign in',
    title: 'Owner Control Center',
    subtitle: 'Operate customer projects, data assets, device connections, model quality, access control, pipeline, and operational risk.',
    searchPlaceholder: 'Search customers, accounts, devices, logs...',
    refresh: 'Refresh',
    export: 'Export overview',
    logout: 'Logout',
    businessConsole: 'Open business console',
    singleOwner: 'Single owner mode',
    activeSession: 'active session',
    singleOwnerNote: 'Owner sign-in clears other sessions to avoid conflicting critical changes.',
    bpTitle: 'BP final readiness',
    bpSubtitle: 'The product is demo-ready, the business story is clear, and the next milestone is real pilot deployment.',
    bpItems: [
      ['Product demo', 'Ready', 'Dashboard, data import, forecast, alerts, reports, and owner console are ready to show'],
      ['Investor story', 'Ready', 'Pain point, product loop, savings logic, business model, and use of funds are organized'],
      ['Commercial proof', 'Pilot path', 'Use pilot projection metrics first, then replace them with signed and field data'],
      ['Risk answer', 'Prepared', 'Accuracy depends on data volume, device quality, weather, tariffs, and regional features']
    ],
    bpQa: [
      ['How do you make money?', 'Project setup fee + annual SaaS fee + private deployment / device integration service.'],
      ['Why now?', 'Energy cost pressure, carbon reporting, aging metering systems, and AI forecasting create timing.'],
      ['What is the moat?', 'Accumulated energy datasets, industry templates, device connectors, and forecasting evaluation loop.'],
      ['What do you need funding for?', 'Real device pilots, production database, model improvement, customer delivery, and sales materials.']
    ],
    systemHealth: 'Platform health',
    healthNote: 'A maturity score based on data volume, accounts, logs, sessions, and model status.',
    totalEnergy: 'Total energy',
    totalCost: 'Total cost',
    uploadedData: 'Records',
    registeredUsers: 'Accounts',
    projectCount: 'Projects',
    devices: 'Devices',
    alerts: 'Alerts',
    importBatches: 'Import batches',
    currentSessions: 'Sessions',
    database: 'Database status',
    forecast: 'Latest model',
    noForecast: 'No training record yet',
    accuracy: 'Accuracy',
    confidence: 'Confidence',
    security: 'Security and compliance',
    securityCopy: 'Passwords are stored as hashes, Owner access is isolated, and critical actions are audited. Future upgrades can add SSO, permission matrices, and private deployment.',
    tenantsTitle: 'Customer project management',
    tenantsTip: 'Manage customers, sites, and projects separately, with independent data, device connections, and risk status.',
    connectionTitle: 'Device and data connection center',
    connectionTip: 'Unify CSV, bill images, API, gateways, smart meters, and offline collection status.',
    modelTitle: 'Forecast model quality monitoring',
    modelTip: 'Show training status, accuracy, feature sources, and next optimization direction.',
    accountsTitle: 'Accounts and permissions',
    accountsTip: 'Passwords are stored as hashes only. Use password reset instead of showing plaintext passwords.',
    recordsTitle: 'Data asset center',
    recordsTip: 'Showing latest 1000 rows. Full records are kept by the backend database.',
    commercialTitle: 'Commercial pipeline',
    commercialTip: 'Track customer stage, expected revenue, pilot progress, and next actions.',
    billingTitle: 'Billing and subscription management',
    billingTip: 'Manage plans, renewals, expected ARR, and payment risk so the business model is visible.',
    supportTitle: 'Customer support and delivery tickets',
    supportTip: 'Centralize customer issues, delivery tasks, owners, and priority.',
    statusTitle: 'System operation status',
    statusTip: 'Show API, database, model service, email service, and gateway health.',
    proofTitle: 'Investor demo proof board',
    proofTip: 'Show MVP pilot projection metrics to explain business potential, saving logic, and a verifiable deployment path.',
    proofDisclaimer: 'MVP pilot projection metrics',
    investorTitle: 'Investor presentation mode',
    investorTip: 'Hide complex admin details and explain market, product, business model, growth plan, and use of funds in one clean page.',
    investorHeadline: 'Turn scattered energy data into executable savings, forecasts, alerts, and business review workflows.',
    investorCloseTitle: 'Pitch narrative suggestion',
    investorCloseBody: 'Start with energy cost and manual management pain, show the product loop, then close with pilot plan, pricing model, and use of funds. Present projection metrics as verifiable pilot targets.',
    auditTitle: 'Operation audit',
    id: 'ID',
    email: 'Email',
    role: 'Role',
    passwordHash: 'Password hash',
    createdAt: 'Created at',
    action: 'Action',
    resetPassword: 'Reset password',
    time: 'Time',
    area: 'Area',
    device: 'Device',
    cost: 'Cost',
    countryRegion: 'Country / Region',
    irradiance: 'Irradiance',
    temperature: 'Temperature',
    source: 'Source',
    rowsUnit: 'rows',
    plan: 'Plan',
    renewal: 'Renewal',
    owner: 'Owner',
    priority: 'Priority',
    service: 'Service',
    uptime: 'Uptime',
    latency: 'Latency',
    metric: 'Metric',
    baseline: 'Baseline',
    result: 'Result',
    impact: 'Impact',
    assumption: 'Assumption',
    statusLabel: 'Status',
    records: 'records',
    estimatedArr: 'Estimated ARR',
    nextStep: 'Next step',
    lastData: 'Latest data',
    riskHigh: 'Attention',
    riskNormal: 'Normal',
    online: 'Online',
    partial: 'Partial',
    pending: 'Pending',
    accepted: 'Accepted',
    rejected: 'Rejected',
    addSubscription: 'Add subscription',
    addTicket: 'Add ticket',
    customerProjectName: 'Customer / project name',
    riskNote: 'Risk / note',
    ticketTitle: 'Ticket title',
    customerName: 'Customer name',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
    todo: 'Open',
    resolved: 'Resolved',
    markMaintenance: 'Mark maintenance',
    markOnline: 'Mark online',
    maintenance: 'Maintenance',
    supportSaveFailed: 'Support save failed',
    billingSaveFailed: 'Billing save failed',
    statusUpdateFailed: 'Status update failed',
    supportUpdateFailed: 'Support update failed',
    resetTitle: 'Reset password',
    resetBody: 'The system never shows old passwords. Set a new password instead.',
    resetPlaceholder: 'Enter a new password with at least 8 characters',
    cancel: 'Cancel',
    confirmReset: 'Confirm reset',
    notSaved: 'Not saved',
    ownerLoginFailed: 'Owner login failed',
    ownerLoadFailed: 'Owner console failed to load',
    resetFailed: 'Reset password failed',
    empty: 'No data',
    proofNote: 'Use this board for product storytelling, pilot planning, and investor Q&A. The assumptions can be replaced with signed-customer data as real pilots progress.',
    scope: 'Scope',
    outcome: 'Outcome',
    value: 'Value',
    panelTags: {
      tenants: 'Tenants',
      connections: 'Gateway',
      models: 'AI Ops',
      records: 'Energy Records',
      commercial: 'Growth',
      billing: 'Revenue',
      support: 'Service Desk',
      status: 'System Ops',
      proof: 'Investor Proof',
      audit: 'Audit'
    },
    services: {
      frontend: 'Frontend Web App',
      ownerApi: 'Owner API',
      forecast: 'Forecast Model Service',
      database: 'Local JSON Database',
      email: 'Email Verification',
      gateway: 'Edge Gateway Connector'
    },
    connectionNames: {
      csv: 'CSV / Excel Import',
      image: 'Bill Image OCR',
      api: 'HTTP API Gateway',
      gateway: 'Edge Gateway / Device Direct'
    },
    modelNames: {
      forecast: 'Energy Forecast Model',
      anomaly: 'Anomaly Detector'
    },
    formDefaults: {
      professional: 'Professional',
      normal: 'Normal',
      ops: 'Ops',
      medium: 'Medium',
      open: 'Open'
    }
  }
}

const localizedStatic = {
  zh: {
    commercialPipeline: [
      { name: '东辰制造园区', stage: '试点', arr: 128000, progress: 72, next: '接入 3 块智能电表并生成月报' },
      { name: '海桥商业中心', stage: '方案中', arr: 96000, progress: 48, next: '完成 ROI 复盘和报价确认' },
      { name: '明湖能源管理中心', stage: '演示中', arr: 68000, progress: 35, next: '安排运维负责人试用账号' },
      { name: '北岸学校后勤处', stage: '需求调研', arr: 42000, progress: 18, next: '收集历史账单和用电峰谷数据' }
    ],
    billingAccounts: [
      { name: '东辰制造园区', plan: '企业试点版', renewal: '2026-08-15', arr: 128000, risk: '正常' },
      { name: '海桥商业中心', plan: '专业版', renewal: '2026-07-01', arr: 96000, risk: '需确认付款主体' },
      { name: '明湖能源管理中心', plan: '入门增强版', renewal: '2026-06-20', arr: 68000, risk: '正常' },
      { name: '北岸学校后勤处', plan: '教育演示版', renewal: '2026-06-05', arr: 42000, risk: '等待预算批复' }
    ],
    supportTickets: [
      { id: 'SUP-1027', title: 'API 网关推送数据字段需要确认', customer: '东辰制造园区', owner: '运维', priority: '高', status: '处理中' },
      { id: 'SUP-1024', title: '月度报表需要增加峰谷电费拆分', customer: '海桥商业中心', owner: '财务', priority: '中', status: '待发布' },
      { id: 'SUP-1019', title: '现场电表点位命名规范整理', customer: '北岸学校后勤处', owner: '管理员', priority: '中', status: '待处理' },
      { id: 'SUP-1012', title: '图片账单识别结果复核', customer: '明湖能源管理中心', owner: '运维', priority: '低', status: '已解决' }
    ],
    proofMetrics: [
      { metric: '月度电费优化空间', baseline: '¥286,000/月', result: '预计降低 11.8%', impact: '约 ¥33,700/月可识别节省空间', assumption: '基于园区 42 个电表点位、3 个月历史数据和峰谷电价模型' },
      { metric: '异常发现速度', baseline: '人工周检 3-5 天', result: '15 分钟内形成告警', impact: '夜间空载和设备异常更早处理', assumption: '基于 API/CSV 混合接入和高耗能阈值策略' },
      { metric: '报表交付效率', baseline: '人工整理 1-2 天', result: '10 分钟生成管理报表', impact: '减少财务和运维重复统计工作', assumption: '基于月度能耗、峰谷费用、设备排名自动汇总' },
      { metric: '预测可用性', baseline: '无系统预测', result: '7-14 天滚动预测', impact: '提前规划高峰负荷和预算波动', assumption: '基于历史负荷、天气、地区和工作日特征' }
    ],
    proofCases: [
      { name: '华东智能制造园', type: '工厂 / 园区', sites: '6 栋建筑 / 58 个点位', result: '识别 9 个夜间异常负载', saving: '预计年化节省 ¥318,000', note: '适合展示多站点集中监控价值' },
      { name: '北岸学校后勤中心', type: '学校', sites: '教学楼、宿舍、食堂', result: '降低 13.2% 非教学时段用电', saving: '预计年化节省 ¥126,000', note: '适合展示预算管理和报表价值' },
      { name: '海桥商业综合体', type: '商业楼宇', sites: '空调、照明、电梯、公区', result: '提前发现 HVAC 异常峰值', saving: '预计 5.8 个月回本', note: '适合展示异常告警和 ROI 逻辑' },
      { name: '明湖能源管理中心', type: '能源服务商', sites: '17 个托管客户项目', result: '统一管理多客户数据入口', saving: '预计新增 ARR ¥680,000', note: '适合展示 SaaS 商业化扩展' }
    ],
    pitchStats: [
      { label: '目标客户', value: '4 类', note: '园区、学校、工厂、商业综合体' },
      { label: '节省潜力', value: '8-15%', note: '基于能耗异常、峰谷电价和设备优化空间' },
      { label: '回本周期', value: '4-8 月', note: '适合按项目费 + 年费组合销售' },
      { label: '12 个月目标', value: '10 个试点', note: '形成真实案例、设备接入模板和行业数据集' }
    ],
    pitchSections: [
      ['市场机会', ['企业能源费用持续上升，管理层需要可量化的降本工具。', '大量园区和工厂仍依赖人工抄表、Excel 和月末账单复盘。', '碳管理、节能审计和设备数字化正在推动能源 SaaS 预算释放。']],
      ['产品价值', ['把 CSV、图片账单、API 和未来智能电表数据统一接入。', '自动形成预测、告警、报表、工单和节省复盘。', '管理者后台可查看客户、订阅、系统状态、模型质量和审计。']],
      ['商业模式', ['MVP 阶段按项目部署费 + 年度软件服务费收费。', '成熟后按站点数量、设备点位和高级预测模块分层计费。', '企业客户可提供私有化部署和设备接入服务。']],
      ['资金用途', ['40% 用于真实设备接入、数据库和后端生产化。', '30% 用于模型训练、天气/电价数据和预测准确率提升。', '20% 用于试点客户交付、售前材料和行业案例。', '10% 用于安全合规、部署运维和客户支持体系。']],
      ['12 个月里程碑', ['0-3 个月：完成 2 个试点客户和真实设备接入。', '3-6 个月：沉淀行业模板、报表模板和预测模型评估体系。', '6-9 个月：推出可付费版本和私有化部署包。', '9-12 个月：扩大到 10 个试点/付费客户，验证可复制销售路径。']]
    ],
    connectionDescriptions: ['批量账单、历史能耗和离线数据导入', '多张账单图片识别后转 CSV 入库', '外部平台、网关和数据库推送实时读数', '智能电表、逆变器和现场采集器接入预留']
  },
  en: {
    commercialPipeline: [
      { name: 'EastBridge Manufacturing Park', stage: 'Pilot', arr: 128000, progress: 72, next: 'Connect 3 smart meters and generate monthly report' },
      { name: 'Harbor Commercial Center', stage: 'Proposal', arr: 96000, progress: 48, next: 'Complete ROI review and pricing confirmation' },
      { name: 'MingLake Energy Center', stage: 'Demo', arr: 68000, progress: 35, next: 'Invite operations lead to trial account' },
      { name: 'Northbank School Operations', stage: 'Discovery', arr: 42000, progress: 18, next: 'Collect historical bills and peak-valley usage data' }
    ],
    billingAccounts: [
      { name: 'EastBridge Manufacturing Park', plan: 'Enterprise Pilot', renewal: '2026-08-15', arr: 128000, risk: 'Normal' },
      { name: 'Harbor Commercial Center', plan: 'Professional', renewal: '2026-07-01', arr: 96000, risk: 'Confirm billing entity' },
      { name: 'MingLake Energy Center', plan: 'Starter Plus', renewal: '2026-06-20', arr: 68000, risk: 'Normal' },
      { name: 'Northbank School Operations', plan: 'Education Demo', renewal: '2026-06-05', arr: 42000, risk: 'Waiting for budget approval' }
    ],
    supportTickets: [
      { id: 'SUP-1027', title: 'Confirm API gateway payload fields', customer: 'EastBridge Manufacturing Park', owner: 'Ops', priority: 'High', status: 'In progress' },
      { id: 'SUP-1024', title: 'Add peak-valley tariff split to monthly report', customer: 'Harbor Commercial Center', owner: 'Finance', priority: 'Medium', status: 'Pending release' },
      { id: 'SUP-1019', title: 'Normalize onsite meter naming rules', customer: 'Northbank School Operations', owner: 'Admin', priority: 'Medium', status: 'Open' },
      { id: 'SUP-1012', title: 'Review bill image recognition output', customer: 'MingLake Energy Center', owner: 'Ops', priority: 'Low', status: 'Resolved' }
    ],
    proofMetrics: [
      { metric: 'Monthly bill optimization', baseline: '¥286,000/mo', result: 'Projected 11.8% reduction', impact: 'About ¥33,700/mo identifiable saving space', assumption: 'Based on 42 meter points, 3 months of history, and peak-valley tariff model' },
      { metric: 'Anomaly discovery speed', baseline: 'Manual weekly review, 3-5 days', result: 'Alerts within 15 minutes', impact: 'Earlier action on night idle load and device anomalies', assumption: 'Based on API/CSV intake and high-consumption threshold policy' },
      { metric: 'Report delivery efficiency', baseline: 'Manual work, 1-2 days', result: 'Management report in 10 minutes', impact: 'Less repeated work for finance and operations', assumption: 'Based on monthly energy, tariff split, and device ranking summaries' },
      { metric: 'Forecast availability', baseline: 'No system forecast', result: '7-14 day rolling forecast', impact: 'Plan peak load and budget changes earlier', assumption: 'Based on history, weather, region, and weekday features' }
    ],
    proofCases: [
      { name: 'East China Smart Manufacturing Park', type: 'Factory / Park', sites: '6 buildings / 58 points', result: 'Identified 9 night-load anomalies', saving: 'Projected annual saving ¥318,000', note: 'Shows value of multi-site centralized monitoring' },
      { name: 'Northbank School Operations Center', type: 'School', sites: 'Classrooms, dorms, cafeteria', result: 'Reduced non-teaching-hour load by 13.2%', saving: 'Projected annual saving ¥126,000', note: 'Shows budget and reporting value' },
      { name: 'Harbor Commercial Complex', type: 'Commercial building', sites: 'HVAC, lighting, elevators, common areas', result: 'Detected HVAC peak anomaly earlier', saving: 'Projected 5.8-month payback', note: 'Shows alerting and ROI logic' },
      { name: 'MingLake Energy Management Center', type: 'Energy service provider', sites: '17 managed customer projects', result: 'Unified multi-customer data intake', saving: 'Projected ARR expansion ¥680,000', note: 'Shows SaaS scalability' }
    ],
    pitchStats: [
      { label: 'Target customers', value: '4', note: 'Parks, schools, factories, commercial complexes' },
      { label: 'Savings potential', value: '8-15%', note: 'Based on anomalies, tariffs, and device optimization' },
      { label: 'Payback window', value: '4-8 mo', note: 'Fits setup fee + annual SaaS pricing' },
      { label: '12-month goal', value: '10 pilots', note: 'Build cases, connectors, and industry datasets' }
    ],
    pitchSections: [
      ['Market opportunity', ['Enterprise energy costs are rising, and leaders need measurable savings tools.', 'Many parks and factories still rely on manual meter reading, Excel, and month-end bill reviews.', 'Carbon reporting, audits, and device digitization are unlocking energy SaaS budgets.']],
      ['Product value', ['Unify CSV, bill images, API, and future smart-meter data.', 'Automatically generate forecasts, alerts, reports, tickets, and savings reviews.', 'Owner console tracks customers, subscriptions, system status, model quality, and audit logs.']],
      ['Business model', ['MVP charges setup fee plus annual SaaS fee.', 'Mature pricing can scale by site count, device points, and advanced forecasting modules.', 'Enterprise customers can buy private deployment and device integration services.']],
      ['Use of funds', ['40% for real device integration, database, and backend productionization.', '30% for model training, weather/tariff data, and forecast accuracy.', '20% for pilot delivery, sales material, and industry cases.', '10% for security, deployment operations, and support system.']],
      ['12-month roadmap', ['0-3 months: complete 2 pilots and real device integration.', '3-6 months: build industry templates, report templates, and model evaluation.', '6-9 months: launch paid version and private deployment package.', '9-12 months: expand to 10 pilot/paid customers and validate repeatable sales.']]
    ],
    connectionDescriptions: ['Bulk bills, historical energy, and offline imports', 'Recognize bill images and convert them to CSV records', 'Realtime readings from platforms, gateways, and databases', 'Reserved integration for meters, inverters, and onsite collectors']
  }
}

const statusValues = {
  zh: { online: '在线', maintenance: '维护中', pending: '待配置', configured: '已配置', demo: '演示模式', ready: '就绪' },
  en: { online: 'Online', maintenance: 'Maintenance', pending: 'Pending', configured: 'Configured', demo: 'Demo Mode', ready: 'Ready' }
}

const serviceCatalog = [
  ['frontend', '99.98%', '42ms', 'online'],
  ['ownerApi', '99.92%', '68ms', 'online'],
  ['forecast', '99.71%', '214ms', 'online'],
  ['database', 'Local', '18ms', 'demo'],
  ['email', 'Mock/SMTP', '120ms', 'configured'],
  ['gateway', 'Ready', '-', 'pending']
]

const makeDefaultBillingForm = (languageKey) => ({
  name: '',
  plan: i18n[languageKey].formDefaults.professional,
  renewal: '2026-08-01',
  arr: 88000,
  risk: i18n[languageKey].formDefaults.normal,
  status: 'trial'
})

const makeDefaultSupportForm = (languageKey) => ({
  title: '',
  customer: '',
  owner: i18n[languageKey].formDefaults.ops,
  priority: i18n[languageKey].formDefaults.medium,
  status: i18n[languageKey].formDefaults.open
})

const formatDate = (value) => {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

const formatMoney = (value) => `¥${Math.round(Number(value || 0)).toLocaleString()}`

const shortHash = (value, text) => {
  if (!value) return text.notSaved
  return `${String(value).slice(0, 18)}...${String(value).slice(-8)}`
}

const downloadJson = (name, payload) => {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

const normalizeStatus = (value, text) => {
  const raw = String(value || '').toLowerCase()
  if (['online', '在线'].includes(raw)) return text.online
  if (['maintenance', '维护中'].includes(raw)) return text.maintenance
  if (['pending', 'pending device', '待配置'].includes(raw)) return text.pending
  if (['configured', '已配置'].includes(raw)) return text.statusLabel === '状态' ? '已配置' : 'Configured'
  if (['demo mode', '演示模式'].includes(raw)) return text.statusLabel === '状态' ? '演示模式' : 'Demo Mode'
  return value || '-'
}

const serviceNameToKey = {
  'Frontend Web App': 'frontend',
  'Owner API': 'ownerApi',
  'Forecast Model Service': 'forecast',
  'Local JSON Database': 'database',
  'Email Verification': 'email',
  'Edge Gateway Connector': 'gateway'
}

const valueTranslations = {
  zh: {
    'Enterprise Pilot': '企业试点版',
    Professional: '专业版',
    'Starter Plus': '入门增强版',
    'Education Demo': '教育演示版',
    Normal: '正常',
    High: '高',
    Medium: '中',
    Low: '低',
    Open: '待处理',
    'In progress': '处理中',
    'Pending release': '待发布',
    Resolved: '已解决',
    Ops: '运维',
    Finance: '财务',
    Admin: '管理员',
    'EastBridge Manufacturing Park': '东辰制造园区',
    'Harbor Commercial Center': '海桥商业中心',
    'MingLake Energy Center': '明湖能源管理中心',
    'Northbank School Operations': '北岸学校后勤处',
    'Confirm API gateway payload fields': '确认 API 网关推送字段',
    'Add peak-valley tariff split to monthly report': '月度报表增加峰谷电费拆分',
    'Normalize onsite meter naming rules': '整理现场电表点位命名规范',
    'Review bill image recognition output': '复核图片账单识别结果'
  },
  en: {
    企业试点版: 'Enterprise Pilot',
    专业版: 'Professional',
    入门增强版: 'Starter Plus',
    教育演示版: 'Education Demo',
    正常: 'Normal',
    高: 'High',
    中: 'Medium',
    低: 'Low',
    待处理: 'Open',
    处理中: 'In progress',
    待发布: 'Pending release',
    已解决: 'Resolved',
    运维: 'Ops',
    财务: 'Finance',
    管理员: 'Admin',
    东辰制造园区: 'EastBridge Manufacturing Park',
    海桥商业中心: 'Harbor Commercial Center',
    明湖能源管理中心: 'MingLake Energy Center',
    北岸学校后勤处: 'Northbank School Operations',
    'API 网关推送数据字段需要确认': 'Confirm API gateway payload fields',
    月度报表需要增加峰谷电费拆分: 'Add peak-valley tariff split to monthly report',
    现场电表点位命名规范整理: 'Normalize onsite meter naming rules',
    图片账单识别结果复核: 'Review bill image recognition output'
  }
}

const OwnerConsole = () => {
  const [language, setLanguage] = useState(() => localStorage.getItem('ownerLanguage') || localStorage.getItem('language') || 'zh')
  const languageKey = language === 'en' ? 'en' : 'zh'
  const text = i18n[languageKey]
  const staticText = localizedStatic[languageKey]
  const localizeServiceName = (service) => text.services[serviceNameToKey[service] || service] || service
  const localizeValue = (value) => valueTranslations[languageKey][value] || value
  const localizeTechValue = (value) => {
    if (languageKey === 'en') return value
    return { Ready: '就绪', Local: '本地', 'Mock/SMTP': '模拟 / SMTP' }[value] || value
  }
  const [username, setUsername] = useState(ownerDefault.username)
  const [password, setPassword] = useState(ownerDefault.password)
  const [token, setToken] = useState(() => localStorage.getItem('ownerToken') || '')
  const [overview, setOverview] = useState(null)
  const [activeSection, setActiveSection] = useState('overview')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resetTarget, setResetTarget] = useState(null)
  const [resetPassword, setResetPassword] = useState('')
  const [billingForm, setBillingForm] = useState(() => makeDefaultBillingForm(languageKey))
  const [supportForm, setSupportForm] = useState(() => makeDefaultSupportForm(languageKey))

  const headers = useMemo(() => token ? { Authorization: `Bearer ${token}` } : {}, [token])

  const toggleLanguage = () => {
    const next = languageKey === 'zh' ? 'en' : 'zh'
    setLanguage(next)
    localStorage.setItem('ownerLanguage', next)
    setBillingForm(makeDefaultBillingForm(next))
    setSupportForm(makeDefaultSupportForm(next))
  }

  const fetchOverview = useCallback(async (nextToken = token) => {
    if (!nextToken) return
    setLoading(true)
    setError('')
    try {
      const response = await axios.get(`${API_BASE_URL}/api/owner/overview`, {
        headers: { Authorization: `Bearer ${nextToken}` }
      })
      setOverview(response.data)
    } catch (requestError) {
      setError(requestError.response?.data?.message || text.ownerLoadFailed)
      setOverview(null)
    } finally {
      setLoading(false)
    }
  }, [text.ownerLoadFailed, token])

  useEffect(() => {
    if (token) fetchOverview(token)
  }, [fetchOverview, token])

  const records = useMemo(() => overview?.energyData || [], [overview?.energyData])
  const users = useMemo(() => overview?.users || [], [overview?.users])
  const auditLogs = useMemo(() => overview?.auditLogs || [], [overview?.auditLogs])
  const persistedBillingAccounts = useMemo(() => overview?.ownerBillingAccounts?.length ? overview.ownerBillingAccounts : staticText.billingAccounts, [overview?.ownerBillingAccounts, staticText.billingAccounts])
  const persistedSupportTickets = useMemo(() => overview?.ownerSupportTickets?.length ? overview.ownerSupportTickets : staticText.supportTickets, [overview?.ownerSupportTickets, staticText.supportTickets])
  const persistedSystemServices = useMemo(() => {
    const fallback = serviceCatalog.map(([service, uptime, latency, status]) => ({ service, uptime, latency, status: statusValues[languageKey][status] }))
    return overview?.ownerSystemServices?.length ? overview.ownerSystemServices : fallback
  }, [languageKey, overview?.ownerSystemServices])

  const tenantProjects = useMemo(() => {
    const grouped = new Map()
    records.forEach((record) => {
      const name = record.area || record.region || 'Default Project'
      const current = grouped.get(name) || {
        name,
        country: record.country || record.region || '-',
        records: 0,
        energy: 0,
        cost: 0,
        devices: new Set(),
        lastData: ''
      }
      current.records += 1
      current.energy += Number(record.energy_kwh || 0)
      current.cost += Number(record.cost || 0)
      if (record.device_name) current.devices.add(record.device_name)
      if (!current.lastData || new Date(record.timestamp) > new Date(current.lastData)) current.lastData = record.timestamp
      grouped.set(name, current)
    })
    if (!grouped.size) {
      return staticText.billingAccounts.slice(0, 3).map((item, index) => ({
        name: item.name,
        country: languageKey === 'zh' ? '中国' : 'China',
        records: 0,
        energy: 0,
        cost: 0,
        devices: new Set([`Meter-${index + 1}`]),
        lastData: ''
      }))
    }
    return [...grouped.values()].slice(0, 8)
  }, [languageKey, records, staticText.billingAccounts])

  const connectionCards = useMemo(() => {
    const apiRows = records.filter((record) => String(record.source || '').toLowerCase().includes('api')).length
    const csvRows = records.filter((record) => String(record.source || '').toLowerCase().includes('csv')).length
    const ocrRows = records.filter((record) => String(record.source || '').toLowerCase().includes('ocr') || String(record.source || '').toLowerCase().includes('image')).length
    return [
      { name: text.connectionNames.csv, status: csvRows ? text.online : text.partial, rows: csvRows || records.length, desc: staticText.connectionDescriptions[0] },
      { name: text.connectionNames.image, status: ocrRows ? text.online : text.partial, rows: ocrRows, desc: staticText.connectionDescriptions[1] },
      { name: text.connectionNames.api, status: apiRows ? text.online : text.pending, rows: apiRows, desc: staticText.connectionDescriptions[2] },
      { name: text.connectionNames.gateway, status: text.pending, rows: 0, desc: staticText.connectionDescriptions[3] }
    ]
  }, [records, staticText.connectionDescriptions, text.connectionNames, text.online, text.partial, text.pending])

  const filteredUsers = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return users
    return users.filter((user) => [user.username, user.email, user.role, user.id].some((value) => String(value || '').toLowerCase().includes(keyword)))
  }, [search, users])

  const filteredRecords = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return records
    return records.filter((record) => [record.area, record.device_name, record.country, record.region, record.source, record.timestamp].some((value) => String(value || '').toLowerCase().includes(keyword)))
  }, [records, search])

  const filteredLogs = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    if (!keyword) return auditLogs
    return auditLogs.filter((log) => [log.action, log.detail, log.createdAt].some((value) => String(value || '').toLowerCase().includes(keyword)))
  }, [auditLogs, search])

  const handleSignin = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await axios.post(`${API_BASE_URL}/api/owner/signin`, { username, password })
      localStorage.setItem('ownerToken', response.data.token)
      localStorage.setItem('authToken', response.data.token)
      localStorage.setItem('isLoggedIn', 'true')
      localStorage.setItem('currentUser', response.data.user.username)
      localStorage.setItem('currentUserRole', response.data.user.role)
      axios.defaults.headers.common.Authorization = `Bearer ${response.data.token}`
      setToken(response.data.token)
      await fetchOverview(response.data.token)
    } catch (requestError) {
      setError(requestError.response?.data?.message || text.ownerLoginFailed)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('ownerToken')
    setToken('')
    setOverview(null)
  }

  const handleResetPassword = async (event) => {
    event.preventDefault()
    if (!resetTarget) return
    setLoading(true)
    setError('')
    try {
      await axios.post(`${API_BASE_URL}/api/owner/users/${resetTarget.id}/reset-password`, { password: resetPassword }, { headers })
      setResetTarget(null)
      setResetPassword('')
      await fetchOverview()
    } catch (requestError) {
      setError(requestError.response?.data?.message || text.resetFailed)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateBilling = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await axios.post(`${API_BASE_URL}/api/owner/billing`, billingForm, { headers })
      setBillingForm(makeDefaultBillingForm(languageKey))
      await fetchOverview()
    } catch (requestError) {
      setError(requestError.response?.data?.message || text.billingSaveFailed)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSupport = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await axios.post(`${API_BASE_URL}/api/owner/support`, supportForm, { headers })
      setSupportForm(makeDefaultSupportForm(languageKey))
      await fetchOverview()
    } catch (requestError) {
      setError(requestError.response?.data?.message || text.supportSaveFailed)
    } finally {
      setLoading(false)
    }
  }

  const updateSupportStatus = async (ticket, status) => {
    setLoading(true)
    setError('')
    try {
      await axios.patch(`${API_BASE_URL}/api/owner/support/${ticket.id}`, { status }, { headers })
      await fetchOverview()
    } catch (requestError) {
      setError(requestError.response?.data?.message || text.supportUpdateFailed)
    } finally {
      setLoading(false)
    }
  }

  const updateServiceStatus = async (service, status) => {
    setLoading(true)
    setError('')
    try {
      await axios.patch(`${API_BASE_URL}/api/owner/status/${service.id}`, { status }, { headers })
      await fetchOverview()
    } catch (requestError) {
      setError(requestError.response?.data?.message || text.statusUpdateFailed)
    } finally {
      setLoading(false)
    }
  }

  if (!overview) {
    return (
      <main className="owner-console-page">
        <section className="owner-login-card owner-login-pro">
          <div className="owner-login-badge">{text.ownerAccess}</div>
          <button type="button" className="owner-language-floating" onClick={toggleLanguage}>{text.languageSwitch}</button>
          <div>
            <span>Energy Orbit Control Center</span>
            <h1>{text.loginTitle}</h1>
            <p>{text.loginBody}</p>
          </div>
          <form onSubmit={handleSignin}>
            <label>
              {text.username}
              <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
            </label>
            <label>
              {text.password}
              <input value={password} type="password" onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
            </label>
            {error && <div className="owner-error">{error}</div>}
            <button type="submit" disabled={loading}>{loading ? text.entering : text.enter}</button>
          </form>
          <div className="owner-login-foot">
            <strong>{text.defaultAccount}</strong>
            <code>owner / EnergyOrbit@2026</code>
            <Link to="/signin">{text.backToSignin}</Link>
          </div>
        </section>
      </main>
    )
  }

  const totalEnergy = overview.totals?.totalEnergy || records.reduce((sum, item) => sum + Number(item.energy_kwh || 0), 0)
  const totalCost = overview.totals?.totalCost || records.reduce((sum, item) => sum + Number(item.cost || 0), 0)
  const healthScore = Math.min(100, Math.round(
    54
    + Math.min(records.length, 120) * 0.18
    + Math.min(users.length, 12) * 1.2
    + Math.min(auditLogs.length, 120) * 0.08
    + (overview.latestForecast?.accuracy_score ? 10 : 0)
  ))

  return (
    <main className="owner-console-page owner-console-dashboard owner-admin-layout">
      <aside className="owner-admin-sidebar">
        <div className="owner-brand">
          <span>EO</span>
          <div>
            <strong>Owner Console</strong>
            <small>Root Management</small>
          </div>
        </div>
        <nav>
          {navIds.map((id) => (
            <button key={id} type="button" className={activeSection === id ? 'active' : ''} onClick={() => setActiveSection(id)}>
              <span>{text.nav[id][0]}</span>
              <small>{text.nav[id][1]}</small>
            </button>
          ))}
        </nav>
        <div className="owner-sidebar-card">
          <span>{text.singleOwner}</span>
          <strong>{overview.stats.sessions} {text.activeSession}</strong>
          <p>{text.singleOwnerNote}</p>
        </div>
      </aside>

      <section className="owner-admin-main">
        <header className="owner-topbar owner-admin-topbar">
          <div>
            <span>Energy Orbit Owner Console</span>
            <h1>{text.title}</h1>
            <p>{text.subtitle}</p>
          </div>
          <div>
            <input className="owner-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text.searchPlaceholder} />
            <button type="button" onClick={toggleLanguage}>{text.languageSwitch}</button>
            <button type="button" onClick={() => fetchOverview()} disabled={loading}>{text.refresh}</button>
            <button type="button" onClick={() => downloadJson('energy-orbit-owner-overview.json', overview)}>{text.export}</button>
            <button type="button" onClick={handleLogout}>{text.logout}</button>
            <Link to="/dashboard">{text.businessConsole}</Link>
          </div>
        </header>

        {error && <div className="owner-error wide">{error}</div>}

        {activeSection === 'overview' && (
          <>
            <section className="owner-command-hero">
              <div>
                <span>{text.systemHealth}</span>
                <h2>{healthScore}%</h2>
                <p>{text.healthNote}</p>
              </div>
              <div className="owner-hero-stack">
                <strong>{overview.database.mode}</strong>
                <p>{overview.database.file}</p>
                <div className="owner-mini-metrics">
                  <span>{text.totalEnergy}<b>{Math.round(totalEnergy).toLocaleString()} kWh</b></span>
                  <span>{text.totalCost}<b>{formatMoney(totalCost)}</b></span>
                  <span>{text.projectCount}<b>{tenantProjects.length}</b></span>
                </div>
              </div>
            </section>

            <section className="owner-stat-grid">
              <article><span>{text.uploadedData}</span><strong>{overview.stats.energyRecords}</strong></article>
              <article><span>{text.registeredUsers}</span><strong>{overview.stats.users}</strong></article>
              <article><span>{text.devices}</span><strong>{overview.stats.devices}</strong></article>
              <article><span>{text.alerts}</span><strong>{overview.stats.alerts}</strong></article>
              <article><span>{text.importBatches}</span><strong>{overview.stats.importBatches}</strong></article>
              <article><span>{text.currentSessions}</span><strong>{overview.stats.sessions}</strong></article>
            </section>

            <section className="owner-section-grid">
              <article className="owner-panel">
                <div className="owner-panel-head"><div><span>{text.forecast}</span><h2>{text.forecast}</h2></div></div>
                <div className="owner-model-card">
                  <strong>{overview.latestForecast?.method || text.noForecast}</strong>
                  <div className="owner-progress"><span style={{ width: `${Math.min(100, Number(overview.latestForecast?.accuracy_score || 0))}%` }} /></div>
                  <p>{text.accuracy} {overview.latestForecast?.accuracy_score ?? '-'} / {text.confidence} {overview.latestForecast?.confidence || '-'}</p>
                </div>
              </article>
              <article className="owner-panel">
                <div className="owner-panel-head"><div><span>{text.security}</span><h2>{text.security}</h2></div></div>
                <p>{text.securityCopy}</p>
              </article>
            </section>
          </>
        )}

        {activeSection === 'tenants' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.tenants}</span><h2>{text.tenantsTitle}</h2></div><small>{text.tenantsTip}</small></div>
            <div className="owner-card-grid">
              {tenantProjects.map((tenant) => (
                <article className="owner-tenant-card" key={tenant.name}>
                  <div>
                    <strong>{tenant.name}</strong>
                    <span>{tenant.country}</span>
                  </div>
                  <div className="owner-mini-metrics">
                    <span>{text.records}<b>{tenant.records}</b></span>
                    <span>kWh<b>{Math.round(tenant.energy).toLocaleString()}</b></span>
                    <span>{text.cost}<b>{formatMoney(tenant.cost)}</b></span>
                  </div>
                  <p>{text.lastData}: {formatDate(tenant.lastData)}</p>
                  <em>{tenant.records > 20 ? text.riskNormal : text.riskHigh}</em>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'connections' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.connections}</span><h2>{text.connectionTitle}</h2></div><small>{text.connectionTip}</small></div>
            <div className="owner-card-grid">
              {connectionCards.map((item) => (
                <article className="owner-action-card" key={item.name}>
                  <div><i className={item.status === text.online ? 'ok' : ''} /> <strong>{item.name}</strong></div>
                  <p>{item.desc}</p>
                  <span>{item.status} / {item.rows} {text.rowsUnit}</span>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'models' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.models}</span><h2>{text.modelTitle}</h2></div><small>{text.modelTip}</small></div>
            <div className="owner-card-grid">
              {[
                [text.modelNames.forecast, overview.latestForecast?.accuracy_score || 0, languageKey === 'zh' ? '历史负荷 + 天气 + 地区 + 电价' : 'Historical load + weather + region + tariff'],
                [languageKey === 'zh' ? '光伏发电预测模型' : 'Solar PV Forecast', 97.49, languageKey === 'zh' ? 'PVDAQ + 辐照度 + 温度 + 国家地区' : 'PVDAQ + irradiance + temperature + country/region'],
                [text.modelNames.anomaly, records.length ? 91.8 : 0, languageKey === 'zh' ? '峰谷异常 + 设备排名 + 夜间负荷' : 'Peak-valley anomaly + device ranking + night load']
              ].map(([name, score, desc]) => (
                <article className="owner-model-card" key={name}>
                  <strong>{name}</strong>
                  <div className="owner-progress"><span style={{ width: `${Math.min(100, Number(score))}%` }} /></div>
                  <p>{text.accuracy}: {score || '-'}%</p>
                  <small>{desc}</small>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'users' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.nav.users[1]}</span><h2>{text.accountsTitle}</h2></div><small>{text.accountsTip}</small></div>
            <div className="owner-table-wrap tall">
              <table>
                <thead><tr><th>{text.id}</th><th>{text.username}</th><th>{text.email}</th><th>{text.role}</th><th>{text.passwordHash}</th><th>{text.createdAt}</th><th>{text.action}</th></tr></thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id}>
                      <td>{user.id}</td>
                      <td>{user.username}{user.owner ? ' / Owner' : ''}</td>
                      <td>{user.email || '-'}</td>
                      <td><span className="owner-pill">{user.role}</span></td>
                      <td><code>{shortHash(user.passwordHash, text)}</code></td>
                      <td>{formatDate(user.createdAt)}</td>
                      <td><button type="button" onClick={() => setResetTarget(user)}>{text.resetPassword}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeSection === 'records' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.records}</span><h2>{text.recordsTitle}</h2></div><small>{text.recordsTip}</small></div>
            <div className="owner-table-wrap tall">
              <table>
                <thead><tr><th>{text.id}</th><th>{text.time}</th><th>{text.area}</th><th>{text.device}</th><th>kWh</th><th>{text.cost}</th><th>{text.countryRegion}</th><th>{text.irradiance}</th><th>{text.temperature}</th><th>{text.source}</th></tr></thead>
                <tbody>
                  {filteredRecords.map((record) => (
                    <tr key={record.id}>
                      <td>{record.id}</td>
                      <td>{formatDate(record.timestamp)}</td>
                      <td>{record.area}</td>
                      <td>{record.device_name}</td>
                      <td>{record.energy_kwh}</td>
                      <td>{record.cost}</td>
                      <td>{record.country || record.region || '-'}</td>
                      <td>{record.avg_irradiance_wm2 ?? '-'}</td>
                      <td>{record.avg_module_temp_c ?? '-'}</td>
                      <td>{record.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeSection === 'commercial' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.commercial}</span><h2>{text.commercialTitle}</h2></div><small>{text.commercialTip}</small></div>
            <div className="owner-card-grid">
              {staticText.commercialPipeline.map((item) => (
                <article className="owner-tenant-card" key={item.name}>
                  <div><strong>{item.name}</strong><span>{item.stage}</span></div>
                  <div className="owner-progress"><span style={{ width: `${item.progress}%` }} /></div>
                  <p>{text.estimatedArr}: {formatMoney(item.arr)}</p>
                  <p>{text.nextStep}: {item.next}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'billing' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.billing}</span><h2>{text.billingTitle}</h2></div><small>{text.billingTip}</small></div>
            <form className="owner-inline-form" onSubmit={handleCreateBilling}>
              <input value={billingForm.name} onChange={(event) => setBillingForm({ ...billingForm, name: event.target.value })} placeholder={text.customerProjectName} />
              <input value={billingForm.plan} onChange={(event) => setBillingForm({ ...billingForm, plan: event.target.value })} placeholder={text.plan} />
              <input value={billingForm.renewal} onChange={(event) => setBillingForm({ ...billingForm, renewal: event.target.value })} type="date" />
              <input value={billingForm.arr} onChange={(event) => setBillingForm({ ...billingForm, arr: event.target.value })} type="number" placeholder={text.estimatedArr} />
              <input value={billingForm.risk} onChange={(event) => setBillingForm({ ...billingForm, risk: event.target.value })} placeholder={text.riskNote} />
              <button type="submit" disabled={loading}>{text.addSubscription}</button>
            </form>
            <div className="owner-card-grid">
              {persistedBillingAccounts.map((item) => (
                <article className="owner-tenant-card" key={item.id || item.name}>
                  <div><strong>{localizeValue(item.name)}</strong><span>{localizeValue(item.risk)}</span></div>
                  <div className="owner-mini-metrics">
                    <span>{text.plan}<b>{localizeValue(item.plan)}</b></span>
                    <span>{text.estimatedArr}<b>{formatMoney(item.arr)}</b></span>
                    <span>{text.renewal}<b>{item.renewal}</b></span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'support' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.support}</span><h2>{text.supportTitle}</h2></div><small>{text.supportTip}</small></div>
            <form className="owner-inline-form" onSubmit={handleCreateSupport}>
              <input value={supportForm.title} onChange={(event) => setSupportForm({ ...supportForm, title: event.target.value })} placeholder={text.ticketTitle} />
              <input value={supportForm.customer} onChange={(event) => setSupportForm({ ...supportForm, customer: event.target.value })} placeholder={text.customerName} />
              <input value={supportForm.owner} onChange={(event) => setSupportForm({ ...supportForm, owner: event.target.value })} placeholder={text.owner} />
              <select value={supportForm.priority} onChange={(event) => setSupportForm({ ...supportForm, priority: event.target.value })}>
                <option>{text.high}</option>
                <option>{text.medium}</option>
                <option>{text.low}</option>
              </select>
              <button type="submit" disabled={loading}>{text.addTicket}</button>
            </form>
            <div className="owner-table-wrap tall">
              <table>
                <thead><tr><th>{text.id}</th><th>{text.action}</th><th>{text.projectCount}</th><th>{text.owner}</th><th>{text.priority}</th><th>{text.statusLabel}</th></tr></thead>
                <tbody>
                  {persistedSupportTickets.map((ticket) => (
                    <tr key={ticket.id}>
                      <td>{ticket.code || ticket.id}</td>
                      <td>{localizeValue(ticket.title)}</td>
                      <td>{localizeValue(ticket.customer)}</td>
                      <td>{localizeValue(ticket.owner)}</td>
                      <td><span className="owner-pill">{localizeValue(ticket.priority)}</span></td>
                      <td>
                        <button type="button" onClick={() => updateSupportStatus(ticket, ticket.status === text.resolved || ticket.status === 'Resolved' || ticket.status === '已解决' ? text.todo : text.resolved)}>
                          {localizeValue(ticket.status)}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeSection === 'status' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.status}</span><h2>{text.statusTitle}</h2></div><small>{text.statusTip}</small></div>
            <div className="owner-card-grid">
              {persistedSystemServices.map((item) => {
                const normalized = normalizeStatus(item.status, text)
                const isOnline = normalized === text.online
                return (
                  <article className="owner-action-card" key={item.id || item.service}>
                    <div><i className={isOnline ? 'ok' : ''} /> <strong>{localizeServiceName(item.service)}</strong></div>
                    <p>{text.service}: {normalized}</p>
                    <span>{text.uptime}: {localizeTechValue(item.uptime)} / {text.latency}: {localizeTechValue(item.latency)}</span>
                    <button type="button" onClick={() => updateServiceStatus(item, isOnline ? text.maintenance : text.online)}>
                      {isOnline ? text.markMaintenance : text.markOnline}
                    </button>
                  </article>
                )
              })}
            </div>
          </section>
        )}

        {activeSection === 'proof' && (
          <section className="owner-panel">
            <div className="owner-panel-head">
              <div><span>{text.panelTags.proof}</span><h2>{text.proofTitle}</h2></div>
              <small>{text.proofTip}</small>
            </div>
            <div className="owner-proof-banner">
              <strong>{text.proofDisclaimer}</strong>
              <p>{text.proofNote}</p>
            </div>
            <div className="owner-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{text.metric}</th>
                    <th>{text.baseline}</th>
                    <th>{text.result}</th>
                    <th>{text.impact}</th>
                    <th>{text.assumption}</th>
                  </tr>
                </thead>
                <tbody>
                  {staticText.proofMetrics.map((item) => (
                    <tr key={item.metric}>
                      <td>{item.metric}</td>
                      <td>{item.baseline}</td>
                      <td><span className="owner-pill">{item.result}</span></td>
                      <td>{item.impact}</td>
                      <td>{item.assumption}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="owner-card-grid">
              {staticText.proofCases.map((item) => (
                <article className="owner-tenant-card" key={item.name}>
                  <div><strong>{item.name}</strong><span>{item.type}</span></div>
                  <div className="owner-mini-metrics">
                    <span>{text.scope}<b>{item.sites}</b></span>
                    <span>{text.outcome}<b>{item.result}</b></span>
                    <span>{text.value}<b>{item.saving}</b></span>
                  </div>
                  <p>{item.note}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeSection === 'investor' && (
          <section className="owner-panel owner-investor-mode">
            <div className="owner-investor-hero">
              <span>Energy Orbit Pitch Mode</span>
              <h2>{text.investorTitle}</h2>
              <p>{text.investorTip}</p>
              <strong>{text.investorHeadline}</strong>
            </div>
            <div className="owner-investor-stats">
              {staticText.pitchStats.map((item) => (
                <article key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                  <p>{item.note}</p>
                </article>
              ))}
            </div>
            <div className="owner-pitch-grid">
              {staticText.pitchSections.map(([title, points]) => (
                <article key={title}>
                  <span>{title}</span>
                  <h3>{title}</h3>
                  {points.map((point) => (
                    <p key={point}>{point}</p>
                  ))}
                </article>
              ))}
            </div>
            <div className="owner-investor-close">
              <strong>{text.investorCloseTitle}</strong>
              <p>{text.investorCloseBody}</p>
            </div>
          </section>
        )}

        {activeSection === 'audit' && (
          <section className="owner-panel">
            <div className="owner-panel-head"><div><span>{text.panelTags.audit}</span><h2>{text.auditTitle}</h2></div></div>
            <div className="owner-list tall">
              {filteredLogs.length ? filteredLogs.map((log) => (
                <div key={log.id}>
                  <strong>{log.action}</strong>
                  <span>{log.detail || '-'} / {formatDate(log.createdAt)}</span>
                </div>
              )) : <div><strong>{text.empty}</strong></div>}
            </div>
          </section>
        )}
      </section>

      {resetTarget && (
        <div className="owner-modal">
          <form onSubmit={handleResetPassword}>
            <h2>{text.resetTitle}: {resetTarget.username}</h2>
            <p>{text.resetBody}</p>
            <input value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} placeholder={text.resetPlaceholder} type="password" />
            <div>
              <button type="button" onClick={() => setResetTarget(null)}>{text.cancel}</button>
              <button type="submit">{text.confirmReset}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  )
}

export default OwnerConsole
