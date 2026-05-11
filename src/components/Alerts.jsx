import { useState } from 'react'
import AppShell from './AppShell.jsx'
import EmptyState from './EmptyState.jsx'
import { useData } from '../contexts/DataContext.jsx'
import { useLanguage } from '../contexts/LanguageContext.jsx'
import { buttonStyles, cardStyle, headingStyles, tableStyle, tableHeaderStyle, tableCellStyle, badgeStyles } from '../styles/GlobalStyles.js'

const Alerts = () => {
  const { getAnomalies, settings } = useData()
  const { language, t } = useLanguage()
  const anomalies = getAnomalies().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  const [tickets, setTickets] = useState([])
  const [selectedTicket, setSelectedTicket] = useState(null)
  const formatEnergy = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('kwhChinese')}` : `${value.toFixed(2)} kWh`
  const formatCost = (value) => language === 'zh' ? `${value.toFixed(2)} ${t('yuan')}` : `$${value.toFixed(2)}`
  const formatDateTime = (value) => new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: language === 'en'
  }).format(new Date(value))

  const getReason = (item) => {
    const highEnergy = item.energy_kwh > settings.highEnergyThreshold
    const highCost = item.cost > settings.highCostThreshold
    if (highEnergy && highCost) return `${t('energyKwh')} / ${t('cost')}`
    return highEnergy ? t('energyKwh') : t('cost')
  }
  const highSeverity = anomalies.filter((item) => item.energy_kwh > settings.highEnergyThreshold * 1.4 || item.cost > settings.highCostThreshold * 1.4).length
  const affectedAreas = new Set(anomalies.map((item) => item.area)).size
  const affectedDevices = new Set(anomalies.map((item) => item.device_name)).size
  const anomalyCost = anomalies.reduce((sum, item) => sum + item.cost, 0)
  const getSeverity = (item) => {
    const high = item.energy_kwh > settings.highEnergyThreshold * 1.4 || item.cost > settings.highCostThreshold * 1.4
    return high ? (language === 'zh' ? '高优先级' : 'High priority') : (language === 'zh' ? '中优先级' : 'Medium priority')
  }
  const createTicket = (item) => {
    const existing = tickets.find((ticket) => ticket.alertId === item.id)
    if (existing) {
      setSelectedTicket(existing)
      return
    }
    const ticket = {
      id: `WO-${Date.now().toString().slice(-6)}`,
      alertId: item.id,
      title: `${item.area} / ${item.device_name}`,
      owner: language === 'zh' ? '运维人员' : 'Operator',
      status: language === 'zh' ? '待处理' : 'Open',
      priority: getSeverity(item),
      createdAt: new Date().toLocaleString(),
      action: language === 'zh' ? '检查运行时段、待机负载和设备维护状态，并在处理后更新工单状态。' : 'Check schedule, standby load, and maintenance status, then update the work order.'
    }
    setTickets((current) => [ticket, ...current])
    setSelectedTicket(ticket)
  }
  const updateTicketStatus = (id, status) => {
    setTickets((current) => current.map((ticket) => ticket.id === id ? { ...ticket, status } : ticket))
    setSelectedTicket((current) => current?.id === id ? { ...current, status } : current)
  }

  return (
    <AppShell title={t('alerts')} subtitle={t('anomalyRecords')}>
      <section className="alert-command-grid">
        <AlertSummary label={language === 'zh' ? '未处理异常' : 'Open anomalies'} value={anomalies.length} />
        <AlertSummary label={language === 'zh' ? '高优先级' : 'High priority'} value={highSeverity} danger={highSeverity > 0} />
        <AlertSummary label={language === 'zh' ? '影响区域' : 'Affected areas'} value={affectedAreas} />
        <AlertSummary label={language === 'zh' ? '异常费用池' : 'Anomaly cost pool'} value={formatCost(anomalyCost)} danger={anomalyCost > 0} />
      </section>
      <section style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '14px', alignItems: 'flex-start', marginBottom: '16px', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ ...headingStyles.h2, marginBottom: '4px' }}>{language === 'zh' ? '告警处理队列' : 'Alert Resolution Queue'}</h2>
            <p style={{ margin: 0, color: '#8aa6af', lineHeight: 1.6 }}>
              {language === 'zh' ? `共影响 ${affectedDevices} 台设备，建议先处理高优先级和费用最高的异常。` : `${affectedDevices} devices are affected. Start with high-priority and highest-cost anomalies.`}
            </p>
          </div>
          <span style={highSeverity > 0 ? badgeStyles.error : badgeStyles.success}>
            {highSeverity > 0 ? (language === 'zh' ? '需要处理' : 'Action needed') : (language === 'zh' ? '状态稳定' : 'Stable')}
          </span>
        </div>
        {anomalies.length > 0 ? (
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={tableHeaderStyle}>{t('timestamp')}</th>
                <th style={tableHeaderStyle}>{t('area')}</th>
                <th style={tableHeaderStyle}>{t('deviceName')}</th>
                <th style={tableHeaderStyle}>{t('energyKwh')}</th>
                <th style={tableHeaderStyle}>{t('cost')}</th>
                <th style={tableHeaderStyle}>{t('status')}</th>
                <th style={tableHeaderStyle}>{language === 'zh' ? '建议动作' : 'Suggested action'}</th>
                <th style={tableHeaderStyle}>{language === 'zh' ? '工单' : 'Work order'}</th>
              </tr>
            </thead>
            <tbody>
              {anomalies.map((item) => (
                <tr key={item.id}>
                  <td style={tableCellStyle}>{formatDateTime(item.timestamp)}</td>
                  <td style={tableCellStyle}>{item.area}</td>
                  <td style={tableCellStyle}>{item.device_name}</td>
                  <td style={tableCellStyle}>{formatEnergy(item.energy_kwh)}</td>
                  <td style={tableCellStyle}>{formatCost(item.cost)}</td>
                  <td style={tableCellStyle}><span style={badgeStyles.error}>{getReason(item)}</span></td>
                  <td style={tableCellStyle}>
                    <div style={{ display: 'grid', gap: '6px' }}>
                      <span style={getSeverity(item).startsWith('高') || getSeverity(item).startsWith('High') ? badgeStyles.error : badgeStyles.warning}>{getSeverity(item)}</span>
                      <span style={{ color: '#8aa6af', fontSize: '12px' }}>
                        {language === 'zh' ? '检查运行时段、待机负载和设备维护状态' : 'Check schedule, standby load, and maintenance status'}
                      </span>
                    </div>
                  </td>
                  <td style={tableCellStyle}>
                    <button type="button" style={buttonStyles.secondary} onClick={() => createTicket(item)}>
                      {tickets.some((ticket) => ticket.alertId === item.id)
                        ? (language === 'zh' ? '查看工单' : 'View ticket')
                        : (language === 'zh' ? '转工单' : 'Create ticket')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState title={t('noData')} description={t('normal')} />
        )}
      </section>
      <section className="alert-ticket-grid">
        <article style={cardStyle}>
          <h2 style={headingStyles.h2}>{language === 'zh' ? '工单跟进' : 'Work Orders'}</h2>
          {tickets.length > 0 ? (
            <div className="ticket-list">
              {tickets.map((ticket) => (
                <button key={ticket.id} type="button" onClick={() => setSelectedTicket(ticket)}>
                  <span>{ticket.id}</span>
                  <strong>{ticket.title}</strong>
                  <em>{ticket.status}</em>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState title={language === 'zh' ? '暂无工单' : 'No work orders'} description={language === 'zh' ? '点击告警行的“转工单”，即可把异常变成可跟进任务。' : 'Create a ticket from any alert to turn it into a follow-up task.'} />
          )}
        </article>
        <article style={cardStyle}>
          <h2 style={headingStyles.h2}>{language === 'zh' ? '工单详情' : 'Ticket Detail'}</h2>
          {selectedTicket ? (
            <div className="ticket-detail">
              <span>{selectedTicket.id}</span>
              <strong>{selectedTicket.title}</strong>
              <p>{selectedTicket.action}</p>
              <dl>
                <div><dt>{language === 'zh' ? '负责人' : 'Owner'}</dt><dd>{selectedTicket.owner}</dd></div>
                <div><dt>{language === 'zh' ? '优先级' : 'Priority'}</dt><dd>{selectedTicket.priority}</dd></div>
                <div><dt>{language === 'zh' ? '创建时间' : 'Created'}</dt><dd>{selectedTicket.createdAt}</dd></div>
              </dl>
              <div>
                {[language === 'zh' ? '待处理' : 'Open', language === 'zh' ? '处理中' : 'In progress', language === 'zh' ? '已完成' : 'Done'].map((status) => (
                  <button key={status} type="button" style={selectedTicket.status === status ? buttonStyles.primary : buttonStyles.outline} onClick={() => updateTicketStatus(selectedTicket.id, status)}>
                    {status}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState title={language === 'zh' ? '选择一个工单' : 'Select a ticket'} description={language === 'zh' ? '这里会展示处理建议、负责人和状态流转。' : 'Detail, owner, action, and status changes appear here.'} />
          )}
        </article>
      </section>
    </AppShell>
  )
}

const AlertSummary = ({ label, value, danger = false }) => (
  <div className="alert-summary-card">
    <span>{label}</span>
    <strong className={danger ? 'danger' : ''}>{value}</strong>
  </div>
)

export default Alerts
