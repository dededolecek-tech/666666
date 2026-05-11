export const colors = {
  primary: '#00d6a3',
  primaryLight: '#51f0cf',
  primaryDark: '#061a22',
  secondary: '#8de8ff',
  secondaryLight: 'rgba(141, 232, 255, 0.14)',
  accent: '#f7c948',
  danger: '#ff5c7a',
  dangerLight: 'rgba(255, 92, 122, 0.14)',
  warning: '#f7b955',
  warningLight: 'rgba(247, 185, 85, 0.16)',
  info: '#67b7ff',
  infoLight: 'rgba(103, 183, 255, 0.15)',
  light: '#08131b',
  lighter: '#102331',
  surface: 'rgba(10, 28, 38, 0.78)',
  surfaceMuted: 'rgba(13, 38, 51, 0.66)',
  dark: '#eefcff',
  darkMedium: '#b7d4dc',
  gray: '#8aa6af',
  grayLight: '#6f8b95',
  borderColor: 'rgba(141, 232, 255, 0.16)',
  borderDark: 'rgba(141, 232, 255, 0.28)',
  success: '#33e6a7',
  successLight: 'rgba(51, 230, 167, 0.14)',
  error: '#ff5c7a',
  errorLight: 'rgba(255, 92, 122, 0.14)',
  white: '#ffffff',
  overlay: 'rgba(3, 12, 18, 0.68)'
}

export const spacing = {
  xs: '4px',
  sm: '8px',
  md: '16px',
  lg: '20px',
  xl: '24px',
  xxl: '32px',
  xxxl: '48px'
}

export const borderRadius = {
  none: '0',
  sm: '10px',
  md: '14px',
  lg: '20px',
  xl: '28px',
  full: '9999px'
}

export const boxShadow = {
  sm: '0 18px 48px rgba(0, 0, 0, 0.24)',
  md: '0 28px 80px rgba(0, 0, 0, 0.32)',
  lg: '0 40px 110px rgba(0, 0, 0, 0.42)',
  inner: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)'
}

export const transition = 'all 0.22s cubic-bezier(.2,.8,.2,1)'

const buttonBase = {
  minHeight: '42px',
  padding: '10px 18px',
  borderRadius: borderRadius.md,
  cursor: 'pointer',
  fontSize: '14px',
  fontWeight: 700,
  transition,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  textDecoration: 'none',
  whiteSpace: 'nowrap'
}

export const buttonStyles = {
  primary: {
    ...buttonBase,
    background: `linear-gradient(135deg, ${colors.primaryLight} 0%, ${colors.primary} 56%, #0c7c73 100%)`,
    color: '#021016',
    border: `1px solid rgba(81, 240, 207, 0.42)`,
    boxShadow: '0 0 0 1px rgba(81, 240, 207, 0.1), 0 18px 42px rgba(0, 214, 163, 0.28)'
  },
  secondary: {
    ...buttonBase,
    background: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.primaryLight} 100%)`,
    color: '#021016',
    border: '1px solid rgba(141, 232, 255, 0.42)',
    boxShadow: '0 16px 38px rgba(103, 183, 255, 0.2)'
  },
  danger: {
    ...buttonBase,
    backgroundColor: colors.danger,
    color: colors.white,
    border: `1px solid ${colors.danger}`
  },
  outline: {
    ...buttonBase,
    backgroundColor: 'rgba(8, 24, 34, 0.74)',
    color: colors.secondary,
    border: `1px solid ${colors.borderDark}`
  },
  ghost: {
    ...buttonBase,
    backgroundColor: 'transparent',
    color: colors.darkMedium,
    border: '1px solid transparent'
  },
  small: {
    padding: '6px 10px',
    minHeight: '30px',
    fontSize: '12px'
  },
  large: {
    padding: '12px 20px',
    minHeight: '44px',
    fontSize: '15px'
  }
}

export const cardStyle = {
  background: 'linear-gradient(145deg, rgba(13, 38, 51, 0.82), rgba(7, 21, 30, 0.74))',
  borderRadius: borderRadius.lg,
  padding: spacing.xl,
  boxShadow: boxShadow.sm,
  border: `1px solid ${colors.borderColor}`,
  backdropFilter: 'blur(18px)'
}

export const elevatedCardStyle = {
  ...cardStyle,
  boxShadow: boxShadow.md
}

export const cardStyleHover = {
  ...elevatedCardStyle,
  transition,
  cursor: 'pointer'
}

export const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  minHeight: '40px',
  padding: '11px 14px',
  border: `1px solid ${colors.borderColor}`,
  borderRadius: borderRadius.md,
  fontSize: '14px',
  transition,
  backgroundColor: 'rgba(3, 13, 20, 0.56)',
  color: colors.dark,
  outline: 'none'
}

export const inputFocusStyle = {
  ...inputStyle,
  borderColor: colors.primaryLight,
  boxShadow: `0 0 0 3px rgba(30, 86, 101, 0.14)`
}

export const navItemStyle = {
  padding: spacing.md,
  borderRadius: borderRadius.md,
  cursor: 'pointer',
  transition,
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  fontSize: '14px',
  fontWeight: '600'
}

export const tableStyle = {
  width: '100%',
  borderCollapse: 'separate',
  borderSpacing: 0,
  fontSize: '14px'
}

export const tableHeaderStyle = {
  padding: '14px 16px',
  textAlign: 'left',
  color: colors.secondary,
  backgroundColor: 'rgba(7, 23, 33, 0.92)',
  borderBottom: `1px solid ${colors.borderColor}`,
  fontWeight: 800,
  fontSize: '12px',
  textTransform: 'uppercase',
  letterSpacing: '0'
}

export const tableCellStyle = {
  padding: '15px 16px',
  borderBottom: `1px solid ${colors.borderColor}`,
  color: colors.darkMedium,
  verticalAlign: 'middle'
}

export const headingStyles = {
  h1: {
    fontSize: '34px',
    fontWeight: 900,
    color: colors.dark,
    marginBottom: spacing.lg,
    lineHeight: 1.2
  },
  h2: {
    fontSize: '20px',
    fontWeight: 900,
    color: colors.dark,
    marginBottom: spacing.md,
    lineHeight: 1.3
  },
  h3: {
    fontSize: '15px',
    fontWeight: 800,
    color: colors.darkMedium,
    marginBottom: spacing.sm,
    lineHeight: 1.4
  },
  subtitle: {
    fontSize: '14px',
    color: colors.gray,
    marginBottom: spacing.md
  }
}

export const emptyStateStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '52px 20px',
  textAlign: 'center',
  background: 'linear-gradient(135deg, rgba(13, 38, 51, 0.82), rgba(7, 21, 30, 0.74))',
  borderRadius: borderRadius.lg,
  border: `1px dashed ${colors.borderDark}`
}

export const statCardStyle = {
  background: 'linear-gradient(145deg, rgba(13, 38, 51, 0.86), rgba(7, 21, 30, 0.72))',
  borderRadius: borderRadius.lg,
  padding: spacing.xl,
  boxShadow: boxShadow.sm,
  border: `1px solid ${colors.borderColor}`,
  backdropFilter: 'blur(18px)',
  display: 'flex',
  flexDirection: 'column',
  gap: spacing.sm,
  minHeight: '128px',
  boxSizing: 'border-box'
}

const badgeBase = {
  padding: '5px 10px',
  borderRadius: borderRadius.full,
  fontSize: '12px',
  fontWeight: 800,
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px'
}

export const badgeStyles = {
  success: {
    ...badgeBase,
    backgroundColor: colors.successLight,
    color: colors.success
  },
  error: {
    ...badgeBase,
    backgroundColor: colors.errorLight,
    color: colors.error
  },
  warning: {
    ...badgeBase,
    backgroundColor: colors.warningLight,
    color: colors.warning
  },
  info: {
    ...badgeBase,
    backgroundColor: colors.infoLight,
    color: colors.info
  },
  neutral: {
    ...badgeBase,
    backgroundColor: colors.lighter,
    color: colors.gray
  }
}

export const notificationStyles = {
  success: {
    backgroundColor: colors.successLight,
    color: '#065f46',
    border: `1px solid rgba(5, 150, 105, 0.28)`
  },
  error: {
    backgroundColor: colors.errorLight,
    color: '#991b1b',
    border: `1px solid rgba(220, 38, 38, 0.28)`
  },
  warning: {
    backgroundColor: colors.warningLight,
    color: '#92400e',
    border: `1px solid rgba(217, 119, 6, 0.28)`
  },
  info: {
    backgroundColor: colors.infoLight,
    color: '#1e40af',
    border: `1px solid rgba(37, 99, 235, 0.28)`
  }
}

export const spinnerStyle = {
  width: '40px',
  height: '40px',
  border: '3px solid rgba(18, 52, 63, 0.12)',
  borderTopColor: colors.primary,
  borderRadius: '50%',
  animation: 'spin 1s linear infinite'
}

export const paginationStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.sm,
  padding: spacing.lg
}
