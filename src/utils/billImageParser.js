const numberPattern = /-?\d+(?:,\d{3})*(?:\.\d+)?/g

const cleanNumber = (value) => {
  const parsed = Number.parseFloat(String(value ?? '').replace(/,/g, ''))
  return Number.isFinite(parsed) ? parsed : null
}

const round = (value, digits = 2) => Number.parseFloat(Number(value || 0).toFixed(digits))

const lastDayOfMonth = (year, month) => {
  const date = new Date(Date.UTC(year, month, 0, 23, 59, 0))
  return date.toISOString().slice(0, 16)
}

const normalizeOcrText = (text) => String(text || '')
  .replace(/[，]/g, ',')
  .replace(/[。]/g, '.')
  .replace(/[：]/g, ':')
  .replace(/[－—]/g, '-')
  .replace(/\s+/g, ' ')
  .trim()

const getAllNumbers = (text) => Array.from(String(text || '').matchAll(numberPattern))
  .map((match) => ({ value: cleanNumber(match[0]), raw: match[0], index: match.index ?? 0 }))
  .filter((item) => item.value !== null)

const findMonth = (text, fileName = '') => {
  const combined = `${text} ${fileName}`
  const explicit = combined.match(/(20\d{2})\D{0,5}(0?[1-9]|1[0-2])\D{0,5}(?:0?1|01)\D{0,8}(?:20\d{2})?\D{0,5}(0?[1-9]|1[0-2])\D{0,5}(?:2[8-9]|30|31)/)
  if (explicit) return { year: Number(explicit[1]), month: Number(explicit[2]) }

  const simple = combined.match(/(20\d{2})\D{0,4}(0?[1-9]|1[0-2])\D{0,3}(?:月|\/|-|\.)/)
  if (simple) return { year: Number(simple[1]), month: Number(simple[2]) }

  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

const findAfterKeyword = (text, keywords, predicate = () => true) => {
  const normalized = normalizeOcrText(text)
  const positions = keywords
    .map((keyword) => normalized.indexOf(keyword))
    .filter((index) => index >= 0)
  if (positions.length === 0) return null

  const start = Math.min(...positions)
  const segment = normalized.slice(start, start + 160)
  return getAllNumbers(segment).find((item) => predicate(item.value))?.value ?? null
}

const findCostByTariff = (text, tariff) => {
  const normalized = normalizeOcrText(text)
  const tariffEscaped = String(tariff).replace('.', '\\.')
  const match = normalized.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${tariffEscaped}\\s*(\\d+(?:\\.\\d+)?)`))
  if (!match) return null
  return {
    energy: cleanNumber(match[1]),
    cost: cleanNumber(match[2])
  }
}

const findTierSurcharge = (text) => {
  const normalized = normalizeOcrText(text)
  const surchargeRows = Array.from(normalized.matchAll(/(\d+(?:\.\d+)?)\s*(?:0\.05|0\.3|0\.30)\s*(\d+(?:\.\d+)?)/g))
  const cost = surchargeRows.reduce((sum, match) => sum + (cleanNumber(match[2]) || 0), 0)
  return cost > 0 ? round(cost, 2) : 0
}

const findExplicitBillValue = (text, kind) => {
  const normalized = normalizeOcrText(text)
  const patterns = kind === 'energy'
    ? [
        /本期\s*(?:电量|用电)[^\d]{0,24}(\d+(?:\.\d+)?)/,
        /本月\s*(?:电量|用电)[^\d]{0,24}(\d+(?:\.\d+)?)/,
        /total\s*(?:energy|usage|kwh)[^\d]{0,24}(\d+(?:\.\d+)?)/i
      ]
    : [
        /本期\s*(?:电费|费用|金额)[^\d]{0,24}(\d+(?:\.\d+)?)/,
        /本月\s*(?:电费|费用|金额)[^\d]{0,24}(\d+(?:\.\d+)?)/,
        /total\s*(?:bill|fee|cost|amount)[^\d]{0,24}(\d+(?:\.\d+)?)/i
      ]
  return patterns
    .map((pattern) => cleanNumber(normalized.match(pattern)?.[1]))
    .find((value) => value !== null) ?? null
}

const fallbackEnergySplit = (totalEnergy, totalCost) => {
  const peakEnergy = round(totalEnergy * 0.6, 2)
  const valleyEnergy = round(totalEnergy - peakEnergy, 2)
  const baseCost = Math.max(totalCost || 0, totalEnergy * 0.45)
  const peakCost = round(baseCost * 0.62, 2)
  const valleyCost = round(baseCost - peakCost, 2)
  return { peakEnergy, valleyEnergy, peakCost, valleyCost, tierCost: 0 }
}

export const convertBillOcrTextToRecords = (ocrText, options = {}) => {
  const text = normalizeOcrText(ocrText)
  if (!text) {
    throw new Error('No OCR text detected from bill image')
  }

  const { year, month } = findMonth(text, options.fileName)
  const numbers = getAllNumbers(text).map((item) => item.value)
  const totalEnergy = findExplicitBillValue(text, 'energy')
    ?? findAfterKeyword(text, ['本期电量', '本期用电', '电量电费明细'], (value) => value > 0 && value < 5000)
    ?? numbers.find((value) => value > 50 && value < 5000)
  const totalCost = findExplicitBillValue(text, 'cost')
    ?? findAfterKeyword(text, ['本期电费', '合计电费', '电费'], (value) => value > 0 && value < 100000)
    ?? numbers.filter((value) => value > 10 && value < 100000 && !Number.isInteger(value)).at(-1)

  if (!totalEnergy) {
    throw new Error('Could not identify monthly kWh from the bill image')
  }

  const peakRow = findCostByTariff(text, '0.5283')
  const valleyRow = findCostByTariff(text, '0.2983')
  const tierCost = findTierSurcharge(text)
  const fallback = fallbackEnergySplit(totalEnergy, totalCost)

  const peakEnergy = peakRow?.energy || fallback.peakEnergy
  const valleyEnergy = valleyRow?.energy || Math.max(round(totalEnergy - peakEnergy, 2), 0) || fallback.valleyEnergy
  const peakCost = peakRow?.cost || round(peakEnergy * 0.5283, 2) || fallback.peakCost
  const valleyCost = valleyRow?.cost || round(valleyEnergy * 0.2983, 2) || fallback.valleyCost
  const finalTierCost = tierCost || Math.max(round((totalCost || 0) - peakCost - valleyCost, 2), 0)

  const timestamp = lastDayOfMonth(year, month)
  const area = options.area || 'Residential solar electricity bill OCR'
  const sourceName = options.fileName || 'bill image'
  const remarkPrefix = `${year}-${String(month).padStart(2, '0')} bill OCR; source ${sourceName}; total ${round(totalEnergy, 2)} kWh${totalCost ? `; bill ${round(totalCost, 2)}` : ''}`

  return [
    {
      timestamp,
      area,
      device_name: 'Residential Peak Electricity',
      energy_kwh: round(peakEnergy, 4),
      cost: round(peakCost, 4),
      remark: `${remarkPrefix}; peak tariff row`
    },
    {
      timestamp,
      area,
      device_name: 'Residential Valley Electricity',
      energy_kwh: round(valleyEnergy, 4),
      cost: round(valleyCost, 4),
      remark: `${remarkPrefix}; valley tariff row`
    },
    {
      timestamp,
      area,
      device_name: 'Residential Tier Surcharge',
      energy_kwh: 0,
      cost: round(finalTierCost, 4),
      remark: `${remarkPrefix}; tier surcharge / residual bill cost`
    }
  ]
}

export const recognizeBillImage = async (file, onProgress) => {
  const { createWorker } = await import('tesseract.js')
  let worker
  try {
    worker = await createWorker('chi_sim+eng', 1, {
      logger: (message) => {
        if (message.status === 'recognizing text' && typeof onProgress === 'function') {
          onProgress(Math.round((message.progress || 0) * 100))
        }
      }
    })
    await worker.setParameters({
      tessedit_pageseg_mode: '6',
      preserve_interword_spaces: '1'
    })
    const result = await worker.recognize(file)
    return result?.data?.text || ''
  } finally {
    if (worker) await worker.terminate()
  }
}
