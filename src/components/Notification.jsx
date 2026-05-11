import { useEffect, useState } from 'react'
import { notificationStyles } from '../styles/GlobalStyles.js'

const Notification = ({ type = 'info', message, duration = 3000, onClose }) => {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        setVisible(false)
        if (onClose) onClose()
      }, duration)
      return () => clearTimeout(timer)
    }
  }, [duration, onClose])

  if (!visible) return null

  return (
    <div
      style={{
        ...notificationStyles[type],
        padding: '14px 16px',
        marginBottom: '16px',
        borderRadius: '8px',
        boxShadow: '0 12px 28px rgba(15, 23, 42, 0.08)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontWeight: 700
      }}
    >
      <div>{message}</div>
      <button
        type="button"
        onClick={() => {
          setVisible(false)
          if (onClose) onClose()
        }}
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          fontSize: '18px',
          marginLeft: '16px',
          color: 'inherit',
          lineHeight: 1
        }}
      >
        x
      </button>
    </div>
  )
}

export default Notification
