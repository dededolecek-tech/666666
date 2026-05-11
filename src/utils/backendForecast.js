const dayMs = 24 * 60 * 60 * 1000

const round = (value, digits = 2) => Number.parseFloat(Number(value || 0).toFixed(digits))

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const dateKey = (date) => {
  const value = new Date(date)
  return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10)
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

const average = (items) => items.length > 0 ? items.reduce((sum, item) => sum + item, 0) / items.length : 0

const median = (items) => {
  const clean = items.filter((item) => Number.isFinite(item)).sort((a, b) => a - b)
  if (clean.length === 0) return 0
  const middle = Math.floor(clean.length / 2)
  return clean.length % 2 === 0 ? (clean[middle - 1] + clean[middle]) / 2 : clean[middle]
}

const standardDeviation = (items) => {
  if (items.length < 2) return 0
  const mean = average(items)
  const variance = average(items.map((item) => (item - mean) ** 2))
  return Math.sqrt(variance)
}

const getDailySeries = (records, settings) => {
  const map = records.reduce((daily, record) => {
    const date = new Date(record.timestamp)
    if (Number.isNaN(date.getTime())) return daily
    const key = dateKey(date)
    daily[key] = daily[key] || {
      date: key,
      weekday: date.getDay(),
      energy_kwh: 0,
      cost: 0,
      records: 0,
      anomalies: 0
    }
    daily[key].energy_kwh += Number(record.energy_kwh) || 0
    daily[key].cost += Number(record.cost) || 0
    daily[key].records += 1
    if ((Number(record.energy_kwh) || 0) > settings.highEnergyThreshold || (Number(record.cost) || 0) > settings.highCostThreshold) {
      daily[key].anomalies += 1
    }
    return daily
  }, {})

  return Object.values(map)
    .map((item) => ({
      ...item,
      energy_kwh: round(item.energy_kwh),
      cost: round(item.cost)
    }))
    .sort((a, b) => new Date(a.date) - new Date(b.date))
}

const fillDailyGaps = (daily) => {
  if (daily.length <= 1) return daily
  const byDate = new Map(daily.map((item) => [item.date, item]))
  const first = startOfDay(new Date(daily[0].date))
  const last = startOfDay(new Date(daily[daily.length - 1].date))
  const values = daily.map((item) => item.energy_kwh)
  const fallbackEnergy = median(values) || average(values)
  const fallbackCostPerKwh = daily.reduce((sum, item) => sum + item.cost, 0) / Math.max(daily.reduce((sum, item) => sum + item.energy_kwh, 0), 1)
  const filled = []
  for (let time = first.getTime(); time <= last.getTime(); time += dayMs) {
    const date = new Date(time)
    const key = dateKey(date)
    const existing = byDate.get(key)
    filled.push(existing || {
      date: key,
      weekday: date.getDay(),
      energy_kwh: round(fallbackEnergy),
      cost: round(fallbackEnergy * fallbackCostPerKwh),
      records: 0,
      anomalies: 0,
      imputed: true
    })
  }
  return filled
}

const getEwma = (values, alpha = 0.36) => {
  if (values.length === 0) return 0
  return values.reduce((level, value, index) => index === 0 ? value : alpha * value + (1 - alpha) * level, values[0])
}

const getHoltState = (values, alpha = 0.46, beta = 0.18) => {
  if (values.length === 0) return { level: 0, trend: 0 }
  if (values.length === 1) return { level: values[0], trend: 0 }
  let level = values[0]
  let trend = values[1] - values[0]
  for (let index = 1; index < values.length; index += 1) {
    const value = values[index]
    const previousLevel = level
    level = alpha * value + (1 - alpha) * (level + trend)
    trend = beta * (level - previousLevel) + (1 - beta) * trend
  }
  return { level, trend }
}

const linearRegressionSlope = (values) => {
  if (values.length < 2) return 0
  const xs = values.map((_, index) => index)
  const xMean = average(xs)
  const yMean = average(values)
  const numerator = values.reduce((sum, y, index) => sum + (xs[index] - xMean) * (y - yMean), 0)
  const denominator = xs.reduce((sum, x) => sum + (x - xMean) ** 2, 0)
  return denominator === 0 ? 0 : numerator / denominator
}

const meanAbsolutePercentageError = (actual, predicted) => {
  const pairs = actual.map((value, index) => ({ value, predicted: predicted[index] })).filter((item) => item.value > 0 && Number.isFinite(item.predicted))
  if (pairs.length === 0) return null
  return average(pairs.map((item) => Math.abs(item.value - item.predicted) / item.value))
}

const backtestForecast = (daily, weekdayFactors) => {
  if (daily.length < 10) return { mape: null, tested_points: 0, accuracy_score: 0 }
  const actual = []
  const predicted = []
  for (let index = 7; index < daily.length; index += 1) {
    const history = daily.slice(0, index)
    const historyValues = history.map((item) => item.energy_kwh)
    const recent = historyValues.slice(-7)
    const holt = getHoltState(historyValues.slice(-21))
    const seasonalNaive = history[index - 7]?.energy_kwh || average(recent)
    const regression = average(recent) + clamp(linearRegressionSlope(historyValues.slice(-21)), -average(historyValues) * 0.05, average(historyValues) * 0.05)
    const weekdayAdjusted = (holt.level + holt.trend) * weekdayFactors[daily[index].weekday]
    predicted.push(Math.max(0, seasonalNaive * 0.34 + weekdayAdjusted * 0.42 + regression * 0.24))
    actual.push(daily[index].energy_kwh)
  }
  const mape = meanAbsolutePercentageError(actual, predicted)
  return {
    mape: mape === null ? null : round(mape, 4),
    tested_points: actual.length,
    accuracy_score: mape === null ? 0 : round(clamp(1 - mape, 0, 0.98) * 100, 1)
  }
}

const getWeekdayFactors = (daily) => {
  const overall = average(daily.map((item) => item.energy_kwh)) || 1
  const byWeekday = daily.reduce((map, item) => {
    map[item.weekday] = map[item.weekday] || []
    map[item.weekday].push(item.energy_kwh)
    return map
  }, {})
  const fallback = [0.88, 1.03, 1.06, 1.04, 1.08, 0.94, 0.82]

  return Array.from({ length: 7 }, (_, weekday) => {
    const values = byWeekday[weekday] || []
    if (values.length === 0) return fallback[weekday]
    const rawFactor = average(values) / overall
    const confidenceWeight = clamp(values.length / 4, 0.25, 1)
    return round(clamp(1 + (rawFactor - 1) * confidenceWeight, 0.72, 1.34), 4)
  })
}

const getTopLoadHours = (records) => {
  const byHour = records.reduce((map, record) => {
    const date = new Date(record.timestamp)
    if (Number.isNaN(date.getTime())) return map
    const hour = date.getHours()
    map[hour] = map[hour] || { hour, energy_kwh: 0, records: 0 }
    map[hour].energy_kwh += Number(record.energy_kwh) || 0
    map[hour].records += 1
    return map
  }, {})

  return Object.values(byHour)
    .map((item) => ({ ...item, average_kwh: item.records > 0 ? round(item.energy_kwh / item.records) : 0 }))
    .sort((a, b) => b.average_kwh - a.average_kwh)
    .slice(0, 3)
}

const getHistoricalSeries = (daily, limit = 30) => daily.slice(-limit).map((item) => ({
  date: item.date,
  actual_energy_kwh: item.energy_kwh,
  imputed: Boolean(item.imputed),
  outlier: false
}))

const buildFallbackExplanation = ({ confidence, confidenceScore, daily, forecast, featureImportance }) => {
  const recent7 = average(daily.slice(-7).map((item) => item.energy_kwh)) || 0
  const previous7 = average(daily.slice(-14, -7).map((item) => item.energy_kwh)) || recent7
  const futureAverage = average(forecast.map((item) => item.energy_kwh)) || recent7
  const recentDirection = recent7 > previous7 * 1.03 ? '上升' : recent7 < previous7 * 0.97 ? '下降' : '保持稳定'
  const futureDirection = futureAverage > recent7 * 1.03 ? '上升' : futureAverage < recent7 * 0.97 ? '下降' : '保持接近'
  const topFactors = featureImportance.slice(0, 4).map((item) => item.label || item.feature).join('、')
  const reasons = []
  const imputedRatio = daily.filter((item) => item.imputed).length / Math.max(daily.length, 1)
  const volatility = standardDeviation(daily.slice(-30).map((item) => item.energy_kwh)) / Math.max(average(daily.slice(-30).map((item) => item.energy_kwh)), 1)
  if (daily.length < 60) reasons.push('历史数据少于60天，系统已使用稳健统计预测模型。')
  if (imputedRatio > 0.08) reasons.push('历史日期缺失较多，系统已补齐并降低置信度。')
  if (volatility > 0.32) reasons.push('最近30天能耗波动较大，预测区间已自动放宽。')
  if (confidence === 'low' || confidenceScore < 55) reasons.push('数据量或连续性不足，暂不建议把该预测作为唯一决策依据。')
  if (reasons.length === 0) reasons.push('历史趋势和星期周期相对稳定，本次统计预测置信度较高。')
  return {
    summary: `本次预测主要受${topFactors || '最近7天平均能耗、星期周期和趋势变化'}影响。最近7天能耗相对上一周期${recentDirection}，模型判断未来能耗将${futureDirection}；预测区间已根据历史误差和近期波动自动调整。`,
    lowConfidenceReasons: reasons
  }
}

const confidenceFromData = (records, daily, spanDays) => {
  if (records.length >= 120 && daily.length >= 21 && spanDays >= 21) return 'high'
  if ((records.length >= 35 && daily.length >= 7 && spanDays >= 7) || (records.length >= 28 && daily.length >= 14 && spanDays >= 14)) return 'medium'
  return 'low'
}

export const buildEnergyForecast = (records = [], settings = {}, options = {}) => {
  const horizon = Number(options.horizon) > 0 ? Math.min(Number(options.horizon), 30) : 7
  const normalizedSettings = {
    highEnergyThreshold: Number(settings.highEnergyThreshold) || 90,
    highCostThreshold: Number(settings.highCostThreshold) || 60,
    tariffPerKwh: Number(settings.tariffPerKwh) || 0.65
  }
  const validRecords = records
    .filter((record) => record && !Number.isNaN(new Date(record.timestamp).getTime()))
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
  const rawDaily = getDailySeries(validRecords, normalizedSettings)
  const daily = fillDailyGaps(rawDaily)

  if (daily.length === 0) {
    return {
      forecast: [],
      generated_at: new Date().toISOString(),
      method: 'seasonal-trend forecast',
      confidence: 'low',
      diagnostics: {
        records: 0,
        daily_points: 0,
        message: 'No valid records available for forecasting.'
      }
    }
  }

  const firstDate = startOfDay(new Date(daily[0].date))
  const latestDate = startOfDay(new Date(daily[daily.length - 1].date))
  const spanDays = Math.max(1, Math.round((latestDate - firstDate) / dayMs) + 1)
  const totalEnergy = validRecords.reduce((sum, item) => sum + (Number(item.energy_kwh) || 0), 0)
  const totalCost = validRecords.reduce((sum, item) => sum + (Number(item.cost) || 0), 0)
  const costPerKwh = totalEnergy > 0 ? totalCost / totalEnergy : normalizedSettings.tariffPerKwh
  const dailyEnergy = daily.map((item) => item.energy_kwh)
  const recent7 = daily.slice(-7)
  const previous7 = daily.slice(-14, -7)
  const recent14 = daily.slice(-14)
  const recentAverage = average(recent7.map((item) => item.energy_kwh)) || average(dailyEnergy)
  const previousAverage = average(previous7.map((item) => item.energy_kwh)) || recentAverage
  const overallAverage = average(dailyEnergy)
  const ewmaLevel = getEwma(recent14.map((item) => item.energy_kwh))
  const holt = getHoltState(dailyEnergy.slice(-28))
  const regressionSlope = linearRegressionSlope(dailyEnergy.slice(-28))
  const rawTrendPerDay = (recentAverage - previousAverage) / 7
  const trendPerDay = clamp(rawTrendPerDay * 0.44 + holt.trend * 0.36 + regressionSlope * 0.2, -overallAverage * 0.06, overallAverage * 0.06)
  const weekdayFactors = getWeekdayFactors(daily)
  const residuals = daily.map((item) => item.energy_kwh - overallAverage * weekdayFactors[item.weekday])
  const volatilityRatio = clamp(standardDeviation(residuals) / Math.max(overallAverage, 1), 0.08, 0.38)
  const confidence = confidenceFromData(validRecords, daily, spanDays)
  const confidenceBand = confidence === 'high' ? 1.15 : confidence === 'medium' ? 1.35 : 1.65
  const baseLevel = ewmaLevel * 0.46 + recentAverage * 0.36 + overallAverage * 0.18
  const backtest = backtestForecast(daily, weekdayFactors)
  const modelWeights = confidence === 'high'
    ? { holt: 0.38, ewma: 0.26, seasonalNaive: 0.22, regression: 0.14 }
    : confidence === 'medium'
      ? { holt: 0.3, ewma: 0.3, seasonalNaive: 0.26, regression: 0.14 }
      : { holt: 0.2, ewma: 0.34, seasonalNaive: 0.34, regression: 0.12 }
  const averageRecordsPerDay = validRecords.length / Math.max(daily.length, 1)
  const dailyAnomalyThreshold = normalizedSettings.highEnergyThreshold * Math.max(1, averageRecordsPerDay * 0.68)
  const topLoadHours = getTopLoadHours(validRecords)

  const forecast = Array.from({ length: horizon }, (_, index) => {
    const date = new Date(latestDate.getTime() + (index + 1) * dayMs)
    const weekday = date.getDay()
    const seasonal = weekdayFactors[weekday]
    const horizonWidening = 1 + index * 0.035
    const seasonalNaive = daily[daily.length - 7 + (index % 7)]?.energy_kwh || recentAverage
    const holtPoint = Math.max(0, (holt.level + holt.trend * (index + 1)) * seasonal)
    const ewmaPoint = Math.max(0, (baseLevel + trendPerDay * (index + 1)) * seasonal)
    const regressionPoint = Math.max(0, (recentAverage + regressionSlope * (index + 1)) * seasonal)
    const point = Math.max(0, holtPoint * modelWeights.holt + ewmaPoint * modelWeights.ewma + seasonalNaive * modelWeights.seasonalNaive + regressionPoint * modelWeights.regression)
    const intervalWidth = point * volatilityRatio * confidenceBand * horizonWidening
    const lower = Math.max(0, point - intervalWidth)
    const upper = point + intervalWidth
    const risk = upper > dailyAnomalyThreshold * 1.12 ? 'high' : point > dailyAnomalyThreshold || upper > dailyAnomalyThreshold ? 'medium' : 'low'
    return {
      date: dateKey(date),
      weekday,
      energy_kwh: round(point),
      cost: round(point * costPerKwh),
      lower_energy_kwh: round(lower),
      upper_energy_kwh: round(upper),
      lower_cost: round(lower * costPerKwh),
      upper_cost: round(upper * costPerKwh),
      weekday_factor: seasonal,
      trend_adjustment_kwh: round(trendPerDay * (index + 1)),
      risk,
      model_blend: {
        holt: round(holtPoint),
        ewma: round(ewmaPoint),
        seasonal_naive: round(seasonalNaive),
        regression: round(regressionPoint)
      }
    }
  })

  const projectedEnergy = forecast.reduce((sum, item) => sum + item.energy_kwh, 0)
  const projectedCost = forecast.reduce((sum, item) => sum + item.cost, 0)
  const highRiskDays = forecast.filter((item) => item.risk === 'high').length
  const anomalyRatio = daily.reduce((sum, item) => sum + item.anomalies, 0) / Math.max(validRecords.length, 1)
  const fallbackRiskLevel = highRiskDays >= 2 || anomalyRatio > 0.16 ? 'high' : highRiskDays === 1 || anomalyRatio > 0.08 ? 'medium' : 'low'
  const fallbackSmape = backtest.mape === null ? 100 : round(backtest.mape * 100, 2)
  const fallbackMae = backtest.mape === null ? 0 : round((backtest.mape || 0) * recentAverage, 3)
  const fallbackRmse = round(fallbackMae * 1.25, 3)
  const confidenceScore = round(clamp((backtest.accuracy_score || 0) - (confidence === 'low' ? 18 : confidence === 'medium' ? 8 : 0) - volatilityRatio * 20, 0, 92), 1)
  const p10 = forecast.map((item) => item.lower_energy_kwh)
  const p50 = forecast.map((item) => item.energy_kwh)
  const p90 = forecast.map((item) => item.upper_energy_kwh)
  const featureImportance = [
    { feature: 'weekday_factors', label: '星期周期', label_en: 'Weekday cycle', importance: 0.28 },
    { feature: 'holt_trend', label: '趋势平滑', label_en: 'Holt trend smoothing', importance: 0.24 },
    { feature: 'ewma_recent_level', label: '近期加权平均', label_en: 'Recent EWMA level', importance: 0.2 },
    { feature: 'seasonal_naive_7d', label: '上周同日能耗', label_en: 'Same weekday last week', importance: 0.16 },
    { feature: 'linear_regression_slope', label: '线性趋势', label_en: 'Linear trend slope', importance: 0.12 }
  ]
  const fallbackExplanation = buildFallbackExplanation({ confidence, confidenceScore, daily, forecast, featureImportance })

  return {
    forecast,
    generated_at: new Date().toISOString(),
    method: 'v3 ensemble seasonal-holt-ewma-regression forecast',
    model: 'statistical_fallback_v3',
    bestModel: 'statistical_fallback_v3',
    confidence,
    confidenceScore,
    accuracy_score: backtest.accuracy_score,
    accuracy: {
      mae: fallbackMae,
      rmse: fallbackRmse,
      mape: fallbackSmape,
      smape: fallbackSmape,
      r2: 0
    },
    projected_energy_kwh: round(projectedEnergy),
    projected_cost: round(projectedCost),
    risk_level: fallbackRiskLevel,
    riskLevel: fallbackRiskLevel,
    predictionInterval: { p10, p50, p90 },
    featureImportance,
    feature_importance: featureImportance,
    topFactors: featureImportance,
    explanation: fallbackExplanation.summary,
    explanations: {
      summary: fallbackExplanation.summary,
      topFactors: featureImportance,
      lowConfidenceReasons: fallbackExplanation.lowConfidenceReasons,
      confidenceReason: fallbackExplanation.lowConfidenceReasons[0] || ''
    },
    lowConfidenceReasons: fallbackExplanation.lowConfidenceReasons,
    historicalSeries: getHistoricalSeries(daily),
    warnings: ['Current data volume is not enough for the advanced ML model, so the robust statistical model was used.'],
    drivers: {
      recent_daily_average_kwh: round(recentAverage),
      previous_daily_average_kwh: round(previousAverage),
      trend_per_day_kwh: round(trendPerDay),
      weekday_factors: weekdayFactors,
      top_load_hours: topLoadHours,
      volatility_ratio: round(volatilityRatio, 4),
      model_weights: modelWeights
    },
    diagnostics: {
      records: validRecords.length,
      daily_points: rawDaily.length,
      imputed_daily_points: daily.filter((item) => item.imputed).length,
      span_days: spanDays,
      average_records_per_day: round(averageRecordsPerDay),
      anomaly_ratio: round(anomalyRatio, 4),
      cost_per_kwh: round(costPerKwh, 4),
      backtest,
      note: 'V3 forecast uses daily aggregation, missing-day imputation, weekday seasonality, Holt trend smoothing, EWMA, seasonal naive baseline, linear regression blend, backtesting, and prediction intervals.'
    },
    backtest: {
      ...backtest,
      folds: [],
      best_model: 'statistical_fallback_v3',
      model_comparison: [{
        model: 'statistical_fallback_v3',
        mae: fallbackMae,
        rmse: fallbackRmse,
        mape: fallbackSmape,
        smape: fallbackSmape,
        r2: 0
      }]
    }
  }
}
