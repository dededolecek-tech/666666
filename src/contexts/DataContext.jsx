import React, { createContext, useState, useContext, useEffect } from 'react'
import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

if (typeof localStorage !== 'undefined') {
  const savedToken = localStorage.getItem('authToken')
  if (savedToken) axios.defaults.headers.common.Authorization = `Bearer ${savedToken}`
}

const demoTextMaps = {
  zh: {
    area: {
      'Building A': '一号楼',
      'Building B': '二号楼',
      'Building C': '三号楼',
      'Building D': '四号楼',
      'Building E': '五号楼',
      'Test Area': '测试区域',
      'Import Area': '导入区域'
    },
    device: {
      'Air Conditioner': '空调',
      Lighting: '照明',
      Heater: '供暖设备',
      Computer: '办公电脑',
      Printer: '打印机',
      Refrigerator: '冷藏设备',
      'Water Heater': '热水器',
      Display: '显示设备',
      TV: '显示设备',
      'Computer Lab': '电脑实验室',
      Elevator: '电梯',
      'Server Room': '服务器机房',
      Ventilation: '通风设备',
      'Test Device': '测试设备',
      'Import Device': '导入设备'
    },
    remark: {
      'Normal usage': '正常使用',
      'Evening usage': '夜间使用',
      'Morning usage': '早间使用',
      'Test import high energy': '测试导入高能耗',
      'Test import normal': '测试导入正常记录',
      'Test import high energy and cost': '测试导入高能耗高费用',
      'Test import normal lab': '测试导入实验室正常记录',
      'CSV test normal': '表格测试正常记录',
      'CSV test high load': '表格测试高负载',
      'CSV test ventilation': '表格测试通风设备',
      'Test note': '测试备注',
      'Import note': '导入备注'
    }
  },
  en: {
    area: {
      一号楼: 'Building A',
      二号楼: 'Building B',
      三号楼: 'Building C',
      四号楼: 'Building D',
      五号楼: 'Building E',
      测试区域: 'Test Area',
      导入区域: 'Import Area'
    },
    device: {
      空调: 'Air Conditioner',
      照明: 'Lighting',
      供暖设备: 'Heater',
      办公电脑: 'Computer',
      打印机: 'Printer',
      冷藏设备: 'Refrigerator',
      热水器: 'Water Heater',
      显示设备: 'Display',
      电脑实验室: 'Computer Lab',
      电梯: 'Elevator',
      服务器机房: 'Server Room',
      通风设备: 'Ventilation',
      测试设备: 'Test Device',
      导入设备: 'Import Device'
    },
    remark: {
      正常使用: 'Normal usage',
      夜间使用: 'Evening usage',
      早间使用: 'Morning usage',
      测试导入高能耗: 'Test import high energy',
      测试导入正常记录: 'Test import normal',
      测试导入高能耗高费用: 'Test import high energy and cost',
      测试导入实验室正常记录: 'Test import normal lab',
      表格测试正常记录: 'CSV test normal',
      表格测试高负载: 'CSV test high load',
      表格测试通风设备: 'CSV test ventilation',
      测试备注: 'Test note',
      导入备注: 'Import note'
    }
  }
}

const getCurrentLanguage = () => {
  const saved = localStorage.getItem('language')
  return saved === 'zh' || saved === 'en' ? saved : 'zh'
}

const localizeKnownDemoRecord = (record, language = getCurrentLanguage()) => {
  const maps = demoTextMaps[language]
  if (!maps || !record) return record
  return {
    ...record,
    area: maps.area[record.area] || record.area,
    device_name: maps.device[record.device_name] || record.device_name,
    remark: maps.remark[record.remark] || record.remark
  }
}

// 创建数据上下文
const DataContext = createContext()

// 数据上下文提供者组件
const parseCSVLine = (line) => {
  const fields = []
  let value = ''
  let inQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    const nextChar = line[index + 1]

    if (char === '"' && inQuotes && nextChar === '"') {
      value += '"'
      index += 1
    } else if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      fields.push(value.trim())
      value = ''
    } else {
      value += char
    }
  }

  fields.push(value.trim())
  return fields
}

const normalizeHeader = (header) => header
  .trim()
  .toLowerCase()
  .replace(/\s+/g, '')
  .replace(/[()（）]/g, '')

const headerAliases = {
  timestamp: ['timestamp', 'time', 'datetime', 'date', '日期', '时间', '记录时间', '采集时间'],
  area: ['area', 'zone', 'building', 'location', '区域', '位置', '楼宇', '建筑', '地点'],
  device_name: ['device_name', 'device', 'devicename', 'equipment', 'meter', '设备', '设备名称', '电表', '仪表'],
  energy_kwh: ['energy_kwh', 'energy', 'kwh', 'usage', 'consumption', '能耗', '用电量', '耗电量', '电量', '千瓦时'],
  cost: ['cost', 'fee', 'amount', 'price', '费用', '电费', '金额', '成本'],
  remark: ['remark', 'note', 'notes', 'comment', '备注', '说明']
}

const getHeaderMap = (headers) => {
  const normalizedHeaders = headers.map(normalizeHeader)
  return Object.entries(headerAliases).reduce((map, [field, aliases]) => {
    const normalizedAliases = aliases.map(normalizeHeader)
    const index = normalizedHeaders.findIndex((header) => normalizedAliases.includes(header))
    if (index >= 0) map[field] = headers[index]
    return map
  }, {})
}

export const DataProvider = ({ children }) => {
  // 初始数据
  const [energyData, setEnergyData] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  // 从 API 获取数据
  const fetchEnergyData = async () => {
    try {
      setIsLoading(true)
      setError(null)
      const response = await axios.get(`${API_BASE_URL}/api/energy-data`)
      if (Array.isArray(response.data)) {
        const language = getCurrentLanguage()
        setEnergyData(response.data.map((item) => localizeKnownDemoRecord(item, language)))
      }
    } catch {
      setError(null)
      // 回退到 localStorage
      const storedData = localStorage.getItem('energyData')
      if (storedData) {
        try {
          const parsedData = JSON.parse(storedData)
          if (Array.isArray(parsedData)) {
            const language = getCurrentLanguage()
            setEnergyData(parsedData.map((item) => localizeKnownDemoRecord(item, language)))
          }
        } catch (parseError) {
          console.error('Error parsing stored data:', parseError)
          setEnergyData([])
        }
      }
    } finally {
      setIsLoading(false)
    }
  }

  // 组件挂载时获取数据
  useEffect(() => {
    fetchEnergyData()
  }, [])
  
  // 筛选条件
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    area: '',
    device_name: ''
  })
  
  // 从 localStorage 获取初始设置
  const getInitialSettings = () => {
    const storedSettings = localStorage.getItem('settings')
    if (storedSettings) {
      try {
        return JSON.parse(storedSettings)
      } catch (error) {
        console.error('Error parsing stored settings:', error)
      }
    }
    // 默认设置
    return {
      highEnergyThreshold: 15,
      highCostThreshold: 10,
      defaultExportFilename: 'energy_data'
    }
  }
  
  // 设置
  const [settings, setSettings] = useState(getInitialSettings())

  // 当数据变化时，同步更新 localStorage
  useEffect(() => {
    try {
      // 确保 energyData 是数组
      if (Array.isArray(energyData)) {
        // 清理数据，确保所有数据项都有必要的字段
        const cleanData = energyData.filter(item => {
          return item && typeof item === 'object' &&
                 typeof item.timestamp === 'string' &&
                 typeof item.area === 'string' &&
                 typeof item.device_name === 'string' &&
                 typeof item.energy_kwh === 'number' &&
                 typeof item.cost === 'number' &&
                 typeof item.id === 'number'
        })
        localStorage.setItem('energyData', JSON.stringify(cleanData))
      }
    } catch (error) {
      console.error('Error saving data to localStorage:', error)
    }
  }, [energyData])
  
  // 当设置变化时，同步更新 localStorage
  useEffect(() => {
    try {
      if (typeof settings === 'object' && settings !== null) {
        localStorage.setItem('settings', JSON.stringify(settings))
      }
    } catch (error) {
      console.error('Error saving settings to localStorage:', error)
    }
  }, [settings])

  // 添加新数据
  const addEnergyData = async (newData) => {
    // 验证数据格式
    if (!newData || typeof newData !== 'object') {
      console.error('Invalid data format:', newData)
      return
    }
    
    // 确保必要字段存在
    const requiredFields = ['timestamp', 'area', 'device_name', 'energy_kwh', 'cost']
    const missingFields = requiredFields.filter(field => !(field in newData))
    if (missingFields.length > 0) {
      console.error('Missing required fields:', missingFields)
      return
    }
    
    // 验证数值字段
    if (isNaN(parseFloat(newData.energy_kwh)) || isNaN(parseFloat(newData.cost))) {
      console.error('Invalid numerical fields')
      return
    }
    
    try {
      const response = await axios.post(`${API_BASE_URL}/api/energy-data`, newData)
      if (response.data) {
        setEnergyData(prev => [...prev, response.data])
        return response.data
      }
    } catch {
      // 回退到本地添加
      setEnergyData(prev => {
        const id = prev.length > 0 ? Math.max(...prev.map(item => item.id)) + 1 : 1
        return [...prev, { id, ...newData, _localOnly: true }]
      })
      return { id: Date.now(), ...newData, _localOnly: true }
    }
  }

  // 删除数据
  const deleteEnergyData = async (id) => {
    const existingRecord = energyData.find((item) => item.id === id)
    if (existingRecord?._localOnly) {
      setEnergyData(prev => prev.filter(item => item.id !== id))
      return { success: true }
    }

    try {
      await axios.delete(`${API_BASE_URL}/api/energy-data/${id}`)
      setEnergyData(prev => prev.filter(item => item.id !== id))
      return { success: true }
    } catch {
      // 回退到本地删除
      setEnergyData(prev => prev.filter(item => item.id !== id))
      return { success: true }
    }
  }

  // 更新筛选条件
  const updateFilters = (newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }))
  }

  // 重置筛选条件
  const resetFilters = () => {
    setFilters({
      startDate: '',
      endDate: '',
      area: '',
      device_name: ''
    })
  }

  // 过滤数据
  const getFilteredData = () => {
    return energyData.filter(item => {
      // 确保 item 存在且具有必要的字段
      if (!item || typeof item !== 'object') return false
      if (typeof item.timestamp !== 'string') return false
      if (typeof item.area !== 'string') return false
      if (typeof item.device_name !== 'string') return false
      if (typeof item.energy_kwh !== 'number') return false
      if (typeof item.cost !== 'number') return false
      
      // 时间范围筛选
      if (filters.startDate) {
        try {
          const itemDate = new Date(item.timestamp)
          const startDate = new Date(filters.startDate)
          if (isNaN(itemDate.getTime()) || isNaN(startDate.getTime())) return false
          if (itemDate < startDate) return false
        } catch (error) {
          return false
        }
      }
      if (filters.endDate) {
        try {
          const itemDate = new Date(item.timestamp)
          const endDate = new Date(filters.endDate)
          // 设置结束日期为当天的23:59:59
          endDate.setHours(23, 59, 59, 999)
          if (isNaN(itemDate.getTime()) || isNaN(endDate.getTime())) return false
          if (itemDate > endDate) return false
        } catch (error) {
          return false
        }
      }
      
      // 区域筛选
      if (filters.area && item.area !== filters.area) return false
      
      // 设备筛选
      if (filters.device_name && item.device_name !== filters.device_name) return false
      
      return true
    })
  }

  // 判断数据是否异常
  const isAnomaly = (item) => {
    if (!item || typeof item.energy_kwh !== 'number' || typeof item.cost !== 'number') {
      return false
    }
    return item.energy_kwh > settings.highEnergyThreshold || item.cost > settings.highCostThreshold
  }

  // 获取异常数据
  const getAnomalies = () => {
    const filteredData = getFilteredData()
    return filteredData.filter(isAnomaly)
  }

  // 计算统计数据（基于筛选后的数据）
  const getStatistics = () => {
    const filteredData = getFilteredData()
    const totalEnergy = filteredData.reduce((sum, item) => sum + item.energy_kwh, 0)
    const totalCost = filteredData.reduce((sum, item) => sum + item.cost, 0)
    const anomalyCount = getAnomalies().length
    const deviceCount = new Set(filteredData.map(item => item.device_name)).size

    return {
      totalEnergy,
      totalCost,
      anomalyCount,
      deviceCount
    }
  }

  // 获取所有唯一的区域
  const getAreas = () => {
    return [...new Set(energyData.filter(item => item && typeof item.area === 'string').map(item => item.area))]
  }

  // 获取所有唯一的设备名称
  const getDevices = () => {
    return [...new Set(energyData.filter(item => item && typeof item.device_name === 'string').map(item => item.device_name))]
  }

  // 获取筛选后的唯一区域
  const getFilteredAreas = () => {
    const filteredData = getFilteredData()
    return [...new Set(filteredData.map(item => item.area))]
  }

  // 获取筛选后的唯一设备名称
  const getFilteredDevices = () => {
    const filteredData = getFilteredData()
    return [...new Set(filteredData.map(item => item.device_name))]
  }

  // 导入 CSV 数据
  const importCSV = async (csvContent) => {
    try {
      // 验证输入
      if (!csvContent || typeof csvContent !== 'string') {
        throw new Error('Invalid CSV content')
      }

      // 处理 UTF-8 BOM
      const cleanContent = csvContent.replace(/^\ufeff/, '')
      const lines = cleanContent.split('\n').filter(line => line.trim() !== '')
      
      if (lines.length < 2) {
        throw new Error('CSV file must contain at least headers and one data row')
      }

      const headers = parseCSVLine(lines[0])
      const headerMap = getHeaderMap(headers)
      const requiredHeaders = ['timestamp', 'area', 'device_name', 'energy_kwh', 'cost']
      
      // 检查必需的列是否存在
      const missingHeaders = requiredHeaders.filter(header => !headerMap[header])
      if (missingHeaders.length > 0) {
        throw new Error(`Missing required columns: ${missingHeaders.join(', ')}`)
      }

      const newData = []
      const errors = []

      for (let i = 1; i < lines.length; i++) {
        try {
          const line = lines[i]
          const fields = parseCSVLine(line)
          const rowData = {}

          headers.forEach((header, index) => {
            rowData[header] = fields[index]
          })

          const normalizedRow = {
            timestamp: rowData[headerMap.timestamp],
            area: rowData[headerMap.area],
            device_name: rowData[headerMap.device_name],
            energy_kwh: rowData[headerMap.energy_kwh],
            cost: rowData[headerMap.cost],
            remark: headerMap.remark ? rowData[headerMap.remark] : ''
          }

          // 验证数值字段
          const energy_kwh = parseFloat(normalizedRow.energy_kwh)
          const cost = parseFloat(normalizedRow.cost)

          if (isNaN(energy_kwh) || isNaN(cost)) {
            const errorReasons = []
            if (isNaN(energy_kwh)) errorReasons.push('Invalid energy')
            if (isNaN(cost)) errorReasons.push('Invalid cost')
            errors.push({ line: i + 1, reasons: errorReasons })
            continue // 跳过错误行
          }

          // 验证时间戳
          if (!normalizedRow.timestamp || isNaN(new Date(normalizedRow.timestamp).getTime())) {
            errors.push({ line: i + 1, reasons: ['Invalid timestamp'] })
            continue
          }

          // 验证字符串字段
          if (!normalizedRow.area || !normalizedRow.device_name) {
            errors.push({ line: i + 1, reasons: ['Missing area or device name'] })
            continue
          }

          newData.push({
            timestamp: normalizedRow.timestamp,
            area: normalizedRow.area,
            device_name: normalizedRow.device_name,
            energy_kwh: energy_kwh,
            cost: cost,
            remark: normalizedRow.remark || ''
          })
        } catch (error) {
          // 捕获单行处理错误，继续处理其他行
          errors.push({ line: i + 1, reasons: ['Error processing row'] })
          console.error(`Error processing row ${i + 1}:`, error)
        }
      }

      if (newData.length > 0) {
        try {
          // 通过 API 导入数据
          const response = await axios.post(`${API_BASE_URL}/api/energy-data/import`, { data: newData })
          if (response.data.success) {
            // 重新获取数据以确保一致性
            await fetchEnergyData()
          }
        } catch {
          // 回退到本地导入
          setEnergyData(prev => {
            try {
              // 去重：根据时间戳、区域和设备名称组合去重
              const existingDataMap = new Set(prev.map(item => 
                `${item.timestamp}-${item.area}-${item.device_name}`
              ))
              
              // 过滤掉重复数据
              const uniqueNewData = newData.filter(item => {
                const key = `${item.timestamp}-${item.area}-${item.device_name}`
                return !existingDataMap.has(key)
              })
              
              // 为新数据分配唯一 ID
              const maxId = prev.length > 0 ? Math.max(...prev.map(item => item.id)) : 0
              const dataWithIds = uniqueNewData.map((item, index) => ({
                ...item,
                id: maxId + index + 1,
                _localOnly: true
              }))
              
              return [...prev, ...dataWithIds]
            } catch (error) {
              console.error('Error processing data:', error)
              return prev
            }
          })
        }
      }

      // 返回导入结果
      return {
        successCount: newData.length,
        errorCount: errors.length,
        errors: errors
      }
    } catch (error) {
      console.error('Error importing CSV:', error)
      throw error
    }
  }

  // 导出筛选后的数据为 CSV
  const exportCSV = () => {
    const filteredData = getFilteredData()
    
    // CSV 表头
    const headers = ['timestamp', 'area', 'device_name', 'energy_kwh', 'cost', 'remark']
    
    // 转换数据为 CSV 行
    const rows = filteredData.map(item => {
      return [
        item.timestamp,
        item.area,
        item.device_name,
        item.energy_kwh,
        item.cost,
        item.remark || ''
      ].map(field => {
        // 处理包含逗号或引号的字段
        if (typeof field === 'string' && (field.includes(',') || field.includes('"'))) {
          return '"' + field.replace(/"/g, '""') + '"'
        }
        return field
      }).join(',')
    })
    
    // 组合表头和数据行
    const csvContent = [
      headers.join(','),
      ...rows
    ].join('\n')
    
    // 创建 Blob 对象
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    
    // 创建下载链接
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    
    // 设置下载属性
    link.setAttribute('href', url)
    const filename = settings.defaultExportFilename || 'energy_data'
    link.setAttribute('download', `${filename}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`)
    link.style.visibility = 'hidden'
    
    // 添加到 DOM 并触发点击
    document.body.appendChild(link)
    link.click()
    
    // 清理
    document.body.removeChild(link)
  }
  
  // 更新设置
  const updateSettings = (newSettings) => {
    setSettings(prev => ({ ...prev, ...newSettings }))
  }
  
  // 重置设置为默认值
  const resetSettings = () => {
    setSettings({
      highEnergyThreshold: 15,
      highCostThreshold: 10,
      defaultExportFilename: 'energy_data'
    })
  }

  // 生成演示数据
  const generateDemoData = (language = 'en') => {
    const demoData = []
    const areas = language === 'zh'
      ? ['一号楼', '二号楼', '三号楼', '四号楼', '五号楼']
      : ['Building A', 'Building B', 'Building C', 'Building D', 'Building E']
    const devices = language === 'zh'
      ? ['空调', '照明', '供暖设备', '办公电脑', '打印机', '冷藏设备', '热水器', '显示设备']
      : ['Air Conditioner', 'Lighting', 'Heater', 'Computer', 'Printer', 'Refrigerator', 'Water Heater', 'Display']
    const now = new Date()
    
    // 生成过去30天的数据
    for (let i = 0; i < 30; i++) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
      
      // 每天生成多个记录
      for (let j = 0; j < 5; j++) {
        const timestamp = new Date(date.getTime() + j * 4 * 60 * 60 * 1000).toISOString()
        const area = areas[Math.floor(Math.random() * areas.length)]
        const device = devices[Math.floor(Math.random() * devices.length)]
        const energy_kwh = parseFloat((Math.random() * 20 + 2).toFixed(2))
        const cost = parseFloat((energy_kwh * 0.7).toFixed(2))
        
        demoData.push({
          id: 0, // 会在加载时重新分配
          timestamp,
          area,
          device_name: device,
          energy_kwh,
          cost,
          remark: language === 'zh' ? `${area} ${device} 演示数据` : `Demo data for ${area} - ${device}`
        })
      }
    }
    
    return demoData
  }

  // 加载演示数据
  const loadDemoData = (mode = 'append', language = 'en') => {
    const demoData = generateDemoData(language)
    
    if (mode === 'replace') {
      // 覆盖现有数据
      const newData = demoData.map((item, index) => ({
        ...item,
        id: index + 1,
        _localOnly: true
      }))
      setEnergyData(newData)
      return { success: true, count: newData.length, mode: 'replace' }
    } else {
      // 追加数据
      setEnergyData(prev => {
        const maxId = prev.length > 0 ? Math.max(...prev.map(item => item.id)) : 0
        const newData = demoData.map((item, index) => ({
          ...item,
          id: maxId + index + 1,
          _localOnly: true
        }))
        return [...prev, ...newData]
      })
      return { success: true, count: demoData.length, mode: 'append' }
    }
  }

  // 清空当前数据，方便不用退出登录就重新导入一组新数据
  const clearDemoData = async () => {
    try {
      const response = await axios.delete(`${API_BASE_URL}/api/energy-data`)
      setEnergyData([])
      resetFilters()
      localStorage.removeItem('energyData')
      return {
        success: true,
        message: response.data?.message || 'Data cleared',
        deletedRecords: response.data?.deletedRecords || 0
      }
    } catch {
      setEnergyData([])
      resetFilters()
      localStorage.removeItem('energyData')
      return { success: true, message: 'Local data cleared', deletedRecords: 0, localOnly: true }
    }
  }

  return (
    <DataContext.Provider value={{
      energyData,
      isLoading,
      error,
      addEnergyData,
      deleteEnergyData,
      importCSV,
      exportCSV,
      filters,
      updateFilters,
      resetFilters,
      getFilteredData,
      getStatistics,
      getAnomalies,
      isAnomaly,
      getAreas,
      getDevices,
      getFilteredAreas,
      getFilteredDevices,
      settings,
      updateSettings,
      resetSettings,
      loadDemoData,
      clearDemoData,
      fetchEnergyData
    }}>
      {children}
    </DataContext.Provider>
  )
}

// 自定义钩子，方便组件使用数据上下文
export const useData = () => {
  const context = useContext(DataContext)
  if (!context) {
    throw new Error('useData must be used within a DataProvider')
  }
  return context
}
