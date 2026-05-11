import { colors } from '../styles/GlobalStyles.js'

const shimmer = {
  background: `linear-gradient(90deg, ${colors.lighter} 25%, #f8fafc 37%, ${colors.lighter} 63%)`,
  backgroundSize: '400% 100%',
  animation: 'pulse 1.4s ease infinite'
}

const Skeleton = ({ height = 18, width = '100%', radius = 6, style = {} }) => (
  <div
    style={{
      ...shimmer,
      height,
      width,
      borderRadius: radius,
      ...style
    }}
  />
)

export const CardSkeleton = ({ rows = 3, height = 140 }) => (
  <div style={{
    backgroundColor: colors.white,
    border: `1px solid ${colors.borderColor}`,
    borderRadius: '8px',
    padding: '20px',
    minHeight: height,
    display: 'grid',
    gap: '14px'
  }}>
    <Skeleton width="38%" height={16} />
    {Array.from({ length: rows }).map((_, index) => (
      <Skeleton key={index} width={`${88 - index * 12}%`} height={14} />
    ))}
  </div>
)

export default Skeleton
