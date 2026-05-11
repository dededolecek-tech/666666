import { useMemo, useState } from 'react'
import AppShell from './AppShell.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { badgeStyles, buttonStyles, cardStyle, inputStyle } from '../styles/GlobalStyles.js'

const roleConfig = {
  admin: {
    zh: { name: '管理员', desc: '可管理项目、数据、告警、任务和报表。' },
    en: { name: 'Admin', desc: 'Can manage projects, data, alerts, tasks, and reports.' },
    canEditData: true,
    canCreateProject: true,
    canManageAlerts: true,
    canManageTasks: true,
    canExportReports: true
  },
  operator: {
    zh: { name: '运维人员', desc: '可处理告警、创建任务和查看运行数据。' },
    en: { name: 'Operator', desc: 'Can resolve alerts, create tasks, and view operating data.' },
    canEditData: false,
    canCreateProject: false,
    canManageAlerts: true,
    canManageTasks: true,
    canExportReports: false
  },
  finance: {
    zh: { name: '财务', desc: '关注费用、节省金额和报表导出。' },
    en: { name: 'Finance', desc: 'Focuses on cost, savings, and report exports.' },
    canEditData: false,
    canCreateProject: false,
    canManageAlerts: false,
    canManageTasks: false,
    canExportReports: true
  },
  viewer: {
    zh: { name: '查看者', desc: '只能查看数据，不能修改或处理记录。' },
    en: { name: 'Viewer', desc: 'Read-only access without modification rights.' },
    canEditData: false,
    canCreateProject: false,
    canManageAlerts: false,
    canManageTasks: false,
    canExportReports: false
  }
}

const initialProjects = {
  factoryA: {
    id: 'factoryA',
    zhName: '工厂A 节能项目',
    enName: 'Factory A Energy Project',
    records: [
      { id: 1, time: '2026-04-27 09:00', area: '压缩机房', device: '空压机 A', energy: 186.4, cost: 149.1 },
      { id: 2, time: '2026-04-27 12:00', area: '冷却站', device: '冷却泵 2', energy: 132.8, cost: 106.2 },
      { id: 3, time: '2026-04-27 18:00', area: '产线二', device: '主电表', energy: 92.5, cost: 74.0 }
    ],
    tasks: [
      { id: 1, title: '检查空压机 A 夜间负载', assignee: 'operator', status: 'todo' },
      { id: 2, title: '核对冷却泵 2 运行时段', assignee: 'operator', status: 'doing' }
    ]
  },
  parkB: {
    id: 'parkB',
    zhName: '园区B 综合能源项目',
    enName: 'Park B Portfolio',
    records: [
      { id: 1, time: '2026-04-27 08:30', area: '办公楼一', device: 'HVAC 主机', energy: 118.6, cost: 94.9 },
      { id: 2, time: '2026-04-27 13:00', area: '公共照明', device: '照明回路 3', energy: 58.2, cost: 46.6 },
      { id: 3, time: '2026-04-27 22:00', area: '地下车库', device: '排风系统', energy: 77.4, cost: 61.9 }
    ],
    tasks: [
      { id: 1, title: '确认地下车库排风夜间策略', assignee: 'operator', status: 'todo' }
    ]
  }
}

const statusCopy = {
  zh: {
    alert: { open: '未处理', doing: '处理中', resolved: '已解决' },
    task: { todo: '待处理', doing: '处理中', done: '已完成' }
  },
  en: {
    alert: { open: 'Open', doing: 'In progress', resolved: 'Resolved' },
    task: { todo: 'To do', doing: 'In progress', done: 'Done' }
  }
}

const copy = {
  zh: {
    title: '企业管理中心',
    subtitle: '用前端模拟企业级权限、项目、告警、工单、日志和报表能力，适合演示管理平台成熟度。',
    currentRole: '当前角色',
    project: '当前项目',
    createProject: '创建项目',
    newProjectPlaceholder: '例如：医院C 能源项目',
    permissionTitle: '用户角色与权限',
    projectTitle: '多站点 / 多项目管理',
    alertTitle: '告警管理系统',
    taskTitle: '任务 / 工单系统',
    logTitle: '操作日志',
    reportTitle: '报表中心',
    addTask: '创建任务',
    taskPlaceholder: '例如：检查设备运行时段',
    markDoing: '标记处理中',
    markResolved: '标记已解决',
    markDone: '标记完成',
    noPermission: '当前角色无权限',
    reportEnergy: '能耗统计报表',
    reportTrend: '月度趋势报表',
    exportReport: '模拟导出',
    totalEnergy: '项目总能耗',
    totalCost: '项目总费用',
    alertCount: '异常告警',
    taskCount: '工单数量',
    dataView: '项目独立数据',
    restricted: '查看者不能修改数据；财务只能导出报表；运维可处理告警和任务；管理员拥有全部权限。'
  },
  en: {
    title: 'Enterprise Management',
    subtitle: 'Frontend-simulated enterprise permissions, projects, alerts, tickets, logs, and reports for platform maturity demos.',
    currentRole: 'Current role',
    project: 'Current project',
    createProject: 'Create project',
    newProjectPlaceholder: 'Example: Hospital C Energy Project',
    permissionTitle: 'Roles and permissions',
    projectTitle: 'Multi-site / project management',
    alertTitle: 'Alert management',
    taskTitle: 'Tasks / tickets',
    logTitle: 'Operation log',
    reportTitle: 'Report center',
    addTask: 'Create task',
    taskPlaceholder: 'Example: Check equipment schedule',
    markDoing: 'Mark in progress',
    markResolved: 'Mark resolved',
    markDone: 'Mark done',
    noPermission: 'No permission',
    reportEnergy: 'Energy statistics report',
    reportTrend: 'Monthly trend report',
    exportReport: 'Mock export',
    totalEnergy: 'Project energy',
    totalCost: 'Project cost',
    alertCount: 'Alerts',
    taskCount: 'Tickets',
    dataView: 'Independent project data',
    restricted: 'Viewers cannot modify data; finance can export reports; operators handle alerts and tasks; admins have full access.'
  }
}

const makeAlerts = (records) => records
  .filter((record) => record.energy > 90 || record.cost > 70)
  .map((record, index) => ({
    id: record.id,
    title: `${record.device} ${record.energy > 130 ? '高能耗' : '费用异常'}`,
    area: record.area,
    severity: index === 0 ? 'high' : 'medium',
    status: index === 0 ? 'open' : 'doing'
  }))

const currency = (value, language) => language === 'zh' ? `¥${value.toFixed(1)}` : `$${(value / 7.2).toFixed(1)}`

const EnterpriseManagement = () => {
  const { language } = useLanguage()
  const text = copy[language]
  const [role, setRole] = useState('admin')
  const [projects, setProjects] = useState(initialProjects)
  const [projectId, setProjectId] = useState('factoryA')
  const [newProjectName, setNewProjectName] = useState('')
  const [taskTitle, setTaskTitle] = useState('')
  const [alertOverrides, setAlertOverrides] = useState({})
  const [logs, setLogs] = useState([
    { id: 1, time: new Date().toLocaleString(), action: language === 'zh' ? '系统进入企业管理演示模式' : 'Enterprise management demo opened' }
  ])

  const permission = roleConfig[role]
  const project = projects[projectId]
  const projectName = language === 'zh' ? project.zhName : project.enName
  const roleLabel = roleConfig[role][language].name

  const addLog = (action) => {
    setLogs((current) => [{ id: Date.now(), time: new Date().toLocaleString(), action }, ...current].slice(0, 8))
  }

  const alerts = useMemo(() => makeAlerts(project.records).map((alert) => ({
    ...alert,
    status: alertOverrides[`${projectId}-${alert.id}`] || alert.status
  })), [alertOverrides, project.records, projectId])

  const totals = {
    energy: project.records.reduce((sum, item) => sum + item.energy, 0),
    cost: project.records.reduce((sum, item) => sum + item.cost, 0),
    alerts: alerts.filter((alert) => alert.status !== 'resolved').length,
    tasks: project.tasks.filter((task) => task.status !== 'done').length
  }

  const createProject = () => {
    if (!permission.canCreateProject || !newProjectName.trim()) return
    const id = `project-${Date.now()}`
    setProjects((current) => ({
      ...current,
      [id]: {
        id,
        zhName: newProjectName.trim(),
        enName: newProjectName.trim(),
        records: [],
        tasks: []
      }
    }))
    setProjectId(id)
    setNewProjectName('')
    addLog(`${roleLabel} ${language === 'zh' ? '创建项目' : 'created project'}: ${newProjectName.trim()}`)
  }

  const updateAlertStatus = (alert, status) => {
    if (!permission.canManageAlerts) return
    setAlertOverrides((current) => ({ ...current, [`${projectId}-${alert.id}`]: status }))
    addLog(`${roleLabel} ${language === 'zh' ? '更新告警状态' : 'updated alert'}: ${alert.title}`)
  }

  const createTask = () => {
    if (!permission.canManageTasks || !taskTitle.trim()) return
    const newTask = { id: Date.now(), title: taskTitle.trim(), assignee: role, status: 'todo' }
    setProjects((current) => ({
      ...current,
      [projectId]: {
        ...current[projectId],
        tasks: [newTask, ...current[projectId].tasks]
      }
    }))
    setTaskTitle('')
    addLog(`${roleLabel} ${language === 'zh' ? '创建工单' : 'created ticket'}: ${newTask.title}`)
  }

  const updateTaskStatus = (task, status) => {
    if (!permission.canManageTasks) return
    setProjects((current) => ({
      ...current,
      [projectId]: {
        ...current[projectId],
        tasks: current[projectId].tasks.map((item) => item.id === task.id ? { ...item, status } : item)
      }
    }))
    addLog(`${roleLabel} ${language === 'zh' ? '更新工单状态' : 'updated ticket'}: ${task.title}`)
  }

  const exportReport = (name) => {
    if (!permission.canExportReports) return
    addLog(`${roleLabel} ${language === 'zh' ? '模拟导出报表' : 'mock exported report'}: ${name}`)
  }

  const actions = (
    <select value={role} onChange={(event) => { setRole(event.target.value); addLog(`${language === 'zh' ? '切换角色为' : 'Switched role to'} ${roleConfig[event.target.value][language].name}`) }} style={{ ...inputStyle, width: '180px' }}>
      {Object.entries(roleConfig).map(([key, value]) => (
        <option key={key} value={key}>{value[language].name}</option>
      ))}
    </select>
  )

  return (
    <AppShell title={text.title} subtitle={text.subtitle} actions={actions}>
      <section className="enterprise-hero-card">
        <div>
          <span className="eyebrow-pill">{text.currentRole}: {roleLabel}</span>
          <h2>{projectName}</h2>
          <p>{roleConfig[role][language].desc} {text.restricted}</p>
        </div>
        <div className="enterprise-project-switcher">
          <label>{text.project}</label>
          <select value={projectId} onChange={(event) => { setProjectId(event.target.value); addLog(`${language === 'zh' ? '切换项目' : 'Switched project'}: ${event.target.value}`) }} style={inputStyle}>
            {Object.values(projects).map((item) => (
              <option key={item.id} value={item.id}>{language === 'zh' ? item.zhName : item.enName}</option>
            ))}
          </select>
        </div>
      </section>

      <section className="enterprise-stat-grid">
        <Stat label={text.totalEnergy} value={`${totals.energy.toFixed(1)} kWh`} />
        <Stat label={text.totalCost} value={currency(totals.cost, language)} />
        <Stat label={text.alertCount} value={totals.alerts} danger={totals.alerts > 0} />
        <Stat label={text.taskCount} value={totals.tasks} />
      </section>

      <section className="enterprise-grid two">
        <Panel title={text.permissionTitle}>
          <div className="role-grid">
            {Object.entries(roleConfig).map(([key, value]) => (
              <button key={key} type="button" className={role === key ? 'role-card active' : 'role-card'} onClick={() => setRole(key)}>
                <strong>{value[language].name}</strong>
                <span>{value[language].desc}</span>
              </button>
            ))}
          </div>
        </Panel>

        <Panel title={text.projectTitle}>
          <div className="project-create-row">
            <input value={newProjectName} onChange={(event) => setNewProjectName(event.target.value)} placeholder={text.newProjectPlaceholder} style={inputStyle} disabled={!permission.canCreateProject} />
            <button type="button" style={permission.canCreateProject ? buttonStyles.primary : buttonStyles.outline} onClick={createProject} disabled={!permission.canCreateProject}>
              {permission.canCreateProject ? text.createProject : text.noPermission}
            </button>
          </div>
          <DataTable title={text.dataView} records={project.records} language={language} canEdit={permission.canEditData} />
        </Panel>
      </section>

      <section className="enterprise-grid two">
        <Panel title={text.alertTitle}>
          <div className="enterprise-list">
            {alerts.map((alert) => (
              <article key={alert.id}>
                <div>
                  <strong>{alert.title}</strong>
                  <span>{alert.area}</span>
                </div>
                <span style={alert.status === 'resolved' ? badgeStyles.success : alert.severity === 'high' ? badgeStyles.error : badgeStyles.warning}>
                  {statusCopy[language].alert[alert.status]}
                </span>
                <div>
                  <button type="button" onClick={() => updateAlertStatus(alert, 'doing')} disabled={!permission.canManageAlerts}>{text.markDoing}</button>
                  <button type="button" onClick={() => updateAlertStatus(alert, 'resolved')} disabled={!permission.canManageAlerts}>{text.markResolved}</button>
                </div>
              </article>
            ))}
          </div>
        </Panel>

        <Panel title={text.taskTitle}>
          <div className="project-create-row">
            <input value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder={text.taskPlaceholder} style={inputStyle} disabled={!permission.canManageTasks} />
            <button type="button" style={permission.canManageTasks ? buttonStyles.primary : buttonStyles.outline} onClick={createTask} disabled={!permission.canManageTasks}>
              {permission.canManageTasks ? text.addTask : text.noPermission}
            </button>
          </div>
          <div className="enterprise-list">
            {project.tasks.map((task) => (
              <article key={task.id}>
                <div>
                  <strong>{task.title}</strong>
                  <span>{roleConfig[task.assignee]?.[language]?.name || task.assignee}</span>
                </div>
                <span style={task.status === 'done' ? badgeStyles.success : task.status === 'doing' ? badgeStyles.warning : badgeStyles.info}>
                  {statusCopy[language].task[task.status]}
                </span>
                <div>
                  <button type="button" onClick={() => updateTaskStatus(task, 'doing')} disabled={!permission.canManageTasks}>{text.markDoing}</button>
                  <button type="button" onClick={() => updateTaskStatus(task, 'done')} disabled={!permission.canManageTasks}>{text.markDone}</button>
                </div>
              </article>
            ))}
          </div>
        </Panel>
      </section>

      <section className="enterprise-grid two">
        <Panel title={text.logTitle}>
          <div className="log-list">
            {logs.map((log) => (
              <article key={log.id}>
                <time>{log.time}</time>
                <span>{log.action}</span>
              </article>
            ))}
          </div>
        </Panel>

        <Panel title={text.reportTitle}>
          <div className="report-center-grid">
            {[text.reportEnergy, text.reportTrend].map((report) => (
              <article key={report}>
                <strong>{report}</strong>
                <p>{language === 'zh' ? '包含项目能耗、费用、异常和处理结果摘要。' : 'Includes energy, cost, alerts, and resolution summary.'}</p>
                <button type="button" onClick={() => exportReport(report)} disabled={!permission.canExportReports}>
                  {permission.canExportReports ? text.exportReport : text.noPermission}
                </button>
              </article>
            ))}
          </div>
        </Panel>
      </section>
    </AppShell>
  )
}

const Panel = ({ title, children }) => (
  <section style={cardStyle} className="enterprise-panel">
    <h2>{title}</h2>
    {children}
  </section>
)

const Stat = ({ label, value, danger = false }) => (
  <article className={danger ? 'enterprise-stat danger' : 'enterprise-stat'}>
    <span>{label}</span>
    <strong>{value}</strong>
  </article>
)

const DataTable = ({ title, records, language, canEdit }) => (
  <div className="enterprise-data-box">
    <h3>{title}</h3>
    {records.length === 0 ? (
      <p>{language === 'zh' ? '该项目暂无独立数据。' : 'No independent data in this project yet.'}</p>
    ) : records.map((record) => (
      <div key={record.id}>
        <span>{record.time}</span>
        <strong>{record.area} / {record.device}</strong>
        <em>{record.energy.toFixed(1)} kWh · {currency(record.cost, language)}</em>
        <button type="button" disabled={!canEdit}>{canEdit ? (language === 'zh' ? '编辑' : 'Edit') : (language === 'zh' ? '只读' : 'Read only')}</button>
      </div>
    ))}
  </div>
)

export default EnterpriseManagement
