const dayMs = 24 * 60 * 60 * 1000

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

const dateKey = (date) => {
  const value = new Date(date)
  return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10)
}

const sum = (items, key) => items.reduce((total, item) => total + (Number(item[key]) || 0), 0)

const groupByName = (records, key, anomalies) => Object.values(records.reduce((map, item) => {
  const name = item[key] || '-'
  map[name] = map[name] || { name, energy: 0, cost: 0, records: 0, anomalies: 0 }
  map[name].energy += Number(item.energy_kwh) || 0
  map[name].cost += Number(item.cost) || 0
  map[name].records += 1
  return map
}, {})).map((group) => ({
  ...group,
  anomalies: anomalies.filter((item) => item[key] === group.name).length
})).sort((a, b) => (b.energy + b.anomalies * 8) - (a.energy + a.anomalies * 8))

export const analyzeNextWeek = (records = [], options = {}) => {
  const highEnergyThreshold = Number(options.highEnergyThreshold) || 15
  const highCostThreshold = Number(options.highCostThreshold) || 10
  const validRecords = records
    .map((item) => ({ ...item, date: new Date(item.timestamp) }))
    .filter((item) => !Number.isNaN(item.date.getTime()))
    .sort((a, b) => a.date - b.date)

  if (validRecords.length === 0) {
    return {
      hasData: false,
      forecast: [],
      projectedEnergy: 0,
      projectedCost: 0,
      projectedSaving: 0,
      peakDay: null,
      riskLevel: 'low',
      confidence: 'low',
      topDevice: null,
      topArea: null,
      anomalyRatio: 0,
      trendPercent: 0
    }
  }

  const latestDate = startOfDay(validRecords[validRecords.length - 1].date)
  const dailyMap = validRecords.reduce((map, item) => {
    const key = dateKey(item.date)
    map[key] = map[key] || { date: key, energy: 0, cost: 0, records: 0, anomalies: 0 }
    map[key].energy += Number(item.energy_kwh) || 0
    map[key].cost += Number(item.cost) || 0
    map[key].records += 1
    if ((Number(item.energy_kwh) || 0) > highEnergyThreshold || (Number(item.cost) || 0) > highCostThreshold) {
      map[key].anomalies += 1
    }
    return map
  }, {})
  const daily = Object.values(dailyMap).sort((a, b) => new Date(a.date) - new Date(b.date))
  const anomalies = validRecords.filter((item) => (Number(item.energy_kwh) || 0) > highEnergyThreshold || (Number(item.cost) || 0) > highCostThreshold)

  const getWindow = (daysBackStart, daysBackEnd) => {
    const end = new Date(latestDate.getTime() - daysBackEnd * dayMs)
    const start = new Date(latestDate.getTime() - daysBackStart * dayMs)
    return daily.filter((item) => {
      const date = new Date(item.date)
      return date >= start && date <= end
    })
  }

  const recent7 = getWindow(6, 0)
  const previous7 = getWindow(13, 7)
  const recent14 = getWindow(13, 0)
  const recent7Energy = sum(recent7, 'energy')
  const previous7Energy = sum(previous7, 'energy')
  const recent7Avg = recent7Energy / 7
  const previous7Avg = previous7Energy / 7
  const trendPercent = previous7Energy > 0 ? ((recent7Energy - previous7Energy) / previous7Energy) * 100 : recent7Energy > 0 ? 100 : 0
  const trendDaily = (recent7Avg - previous7Avg) / 7
  const totalEnergy = sum(validRecords, 'energy_kwh')
  const totalCost = sum(validRecords, 'cost')
  const costPerKwh = totalEnergy > 0 ? totalCost / totalEnergy : 0.7
  const recent14Avg = recent14.length > 0 ? sum(recent14, 'energy') / 14 : totalEnergy / Math.max(daily.length, 1)
  const fallbackDailyEnergy = Math.max(recent14Avg, totalEnergy / Math.max(daily.length, 1), 0)

  const dowMap = daily.reduce((map, item) => {
    const dow = new Date(item.date).getDay()
    map[dow] = map[dow] || { energy: 0, cost: 0, count: 0, anomalies: 0 }
    map[dow].energy += item.energy
    map[dow].cost += item.cost
    map[dow].count += 1
    map[dow].anomalies += item.anomalies
    return map
  }, {})

  const forecast = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(latestDate.getTime() + (index + 1) * dayMs)
    const dow = date.getDay()
    const dowAverage = dowMap[dow]?.count > 0 ? dowMap[dow].energy / dowMap[dow].count : fallbackDailyEnergy
    const trendAdjusted = Math.max(0, dowAverage * 0.68 + fallbackDailyEnergy * 0.32 + trendDaily * (index + 1))
    const cost = trendAdjusted * costPerKwh
    const historicalRisk = dowMap[dow]?.anomalies > 0
    const energyRisk = trendAdjusted > fallbackDailyEnergy * 1.15 || trendAdjusted > highEnergyThreshold * Math.max(1, (dowMap[dow]?.count || 1) * 0.7)
    return {
      date: dateKey(date),
      energy: trendAdjusted,
      cost,
      risk: energyRisk || historicalRisk ? 'high' : trendAdjusted > fallbackDailyEnergy * 1.05 ? 'medium' : 'low'
    }
  })

  const projectedEnergy = sum(forecast, 'energy')
  const projectedCost = sum(forecast, 'cost')
  const highRiskDays = forecast.filter((item) => item.risk === 'high').length
  const mediumRiskDays = forecast.filter((item) => item.risk === 'medium').length
  const anomalyRatio = anomalies.length / validRecords.length
  const savingRate = highRiskDays >= 2 || anomalyRatio > 0.16 ? 0.16 : mediumRiskDays >= 2 || anomalyRatio > 0.08 ? 0.11 : 0.07
  const peakDay = [...forecast].sort((a, b) => b.energy - a.energy)[0] || null
  const topDevice = groupByName(validRecords, 'device_name', anomalies)[0] || null
  const topArea = groupByName(validRecords, 'area', anomalies)[0] || null
  const riskLevel = highRiskDays >= 2 || trendPercent > 18 || anomalyRatio > 0.16 ? 'high' : mediumRiskDays >= 2 || trendPercent > 8 || anomalyRatio > 0.08 ? 'medium' : 'low'
  const confidence = validRecords.length >= 28 && daily.length >= 14 ? 'high' : validRecords.length >= 10 && daily.length >= 5 ? 'medium' : 'low'

  return {
    hasData: true,
    forecast,
    projectedEnergy,
    projectedCost,
    projectedSaving: projectedCost * savingRate,
    peakDay,
    riskLevel,
    confidence,
    topDevice,
    topArea,
    anomalyRatio,
    trendPercent
  }
}
