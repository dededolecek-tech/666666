import { useEffect, useState } from 'react'
import { cardStyle, buttonStyles, headingStyles, colors } from '../styles/GlobalStyles.js'
import { useLanguage } from '../contexts/LanguageContext.jsx'

const copy = {
  zh: [
    ['欢迎使用能源监控系统', '这里可以查看能耗、费用、设备和异常告警。'],
    ['导入你的数据', '你可以上传表格数据，也可以先使用演示数据体验功能。'],
    ['查看趋势分析', '仪表盘会展示关键指标、趋势图和异常情况。'],
    ['调整系统设置', '你可以按业务需要调整能耗和费用阈值。']
  ],
  en: [
    ['Welcome to Energy Monitoring', 'Track energy, cost, devices, and anomaly alerts in one place.'],
    ['Import your data', 'Upload a CSV file or start with demo data to explore the workflow.'],
    ['Review trend analysis', 'The dashboard shows key metrics, charts, and active anomalies.'],
    ['Adjust system settings', 'Tune energy and cost thresholds for your operation.']
  ]
}

const WelcomeGuide = ({ onStartTour, onSkip, isFirstTime = false }) => {
  const { language, t } = useLanguage()
  const [currentStep, setCurrentStep] = useState(0)
  const [isVisible, setIsVisible] = useState(isFirstTime)
  const steps = copy[language]

  useEffect(() => {
    setIsVisible(isFirstTime)
  }, [isFirstTime])

  if (!isVisible) return null

  const finish = () => {
    setIsVisible(false)
    if (onStartTour) onStartTour()
  }

  const skip = () => {
    setIsVisible(false)
    if (onSkip) onSkip()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: colors.overlay, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
      <div style={{ ...cardStyle, maxWidth: '560px', width: '90%', padding: '32px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '32px' }}>
          {steps.map((step, index) => (
            <div key={step[0]} style={{ width: index === currentStep ? '32px' : '8px', height: '8px', borderRadius: '4px', backgroundColor: index === currentStep ? colors.primary : colors.borderColor }} />
          ))}
        </div>
        <h2 style={{ ...headingStyles.h2, fontSize: '24px', marginBottom: '16px' }}>{steps[currentStep][0]}</h2>
        <p style={{ color: colors.gray, fontSize: '15px', lineHeight: 1.6, marginBottom: '32px' }}>{steps[currentStep][1]}</p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          {currentStep > 0 && (
            <button type="button" style={buttonStyles.outline} onClick={() => setCurrentStep((value) => value - 1)}>
              {t('previousStep')}
            </button>
          )}
          <button type="button" style={buttonStyles.primary} onClick={() => currentStep === steps.length - 1 ? finish() : setCurrentStep((value) => value + 1)}>
            {currentStep === steps.length - 1 ? t('startUsing') : t('nextStep')}
          </button>
          <button type="button" style={buttonStyles.ghost} onClick={skip}>
            {t('skipGuide')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default WelcomeGuide
