import { useState } from 'react'
import { cardStyle, buttonStyles, headingStyles, colors } from '../styles/GlobalStyles.js'
import { useLanguage } from '../contexts/LanguageContext.jsx'

const copy = {
  zh: [
    {
      title: '表格格式要求',
      body: '表格需要包含时间、区域、设备名称、能耗和费用字段，备注字段可以不填。'
    },
    {
      title: '常见错误',
      body: '请确认时间格式正确，能耗和费用为数字，并且必填字段没有留空。'
    },
    {
      title: '最佳实践',
      body: '建议定期导入数据，并保持区域和设备命名一致，方便后续分析和筛选。'
    }
  ],
  en: [
    {
      title: 'CSV format requirements',
      body: 'The file must include timestamp, area, device name, energy, and cost fields. Remark is optional.'
    },
    {
      title: 'Common errors',
      body: 'Confirm the time format, make sure energy and cost are numbers, and do not leave required fields blank.'
    },
    {
      title: 'Best practices',
      body: 'Import data regularly and keep area and device names consistent for cleaner analysis and filtering.'
    }
  ]
}

const DataUploadGuide = ({ onClose }) => {
  const { language, t } = useLanguage()
  const [currentStep, setCurrentStep] = useState(0)
  const steps = copy[language]
  const currentStepData = steps[currentStep]

  return (
    <div style={{ ...cardStyle, marginBottom: '24px', backgroundColor: '#EFF6FF', border: `1px solid ${colors.info}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <h3 style={{ ...headingStyles.h3, marginBottom: 0 }}>{t('uploadGuide')}</h3>
        {onClose && (
          <button type="button" style={buttonStyles.ghost} onClick={onClose}>
            {t('close')}
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
        {steps.map((step, index) => (
          <div key={step.title} style={{ flex: 1, height: '4px', borderRadius: '2px', backgroundColor: index <= currentStep ? colors.info : colors.borderColor }} />
        ))}
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h4 style={{ fontSize: '16px', fontWeight: '700', color: colors.dark, margin: '0 0 10px' }}>
          {currentStepData.title}
        </h4>
        <p style={{ color: colors.gray, fontSize: '14px', lineHeight: 1.7, margin: 0 }}>
          {currentStepData.body}
        </p>
      </div>

      <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
        {currentStep > 0 && (
          <button type="button" style={buttonStyles.ghost} onClick={() => setCurrentStep((value) => value - 1)}>
            {t('previousStep')}
          </button>
        )}
        {currentStep < steps.length - 1 ? (
          <button type="button" style={buttonStyles.primary} onClick={() => setCurrentStep((value) => value + 1)}>
            {t('nextStep')}
          </button>
        ) : (
          <button type="button" style={buttonStyles.primary} onClick={onClose}>
            {t('gotIt')}
          </button>
        )}
      </div>
    </div>
  )
}

export default DataUploadGuide
