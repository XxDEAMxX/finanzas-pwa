interface DonutSlice {
  id?: string
  label: string
  total: number
  color: string
}

interface DonutChartProps {
  items: DonutSlice[]
  size?: number
  thickness?: number
  centerValue: string
  centerLabel: string
  ariaLabel: string
}

/** Gráfica de anillo en SVG puro (sin dependencias, nítida en pantalla Retina). */
export function DonutChart({
  items,
  size = 128,
  thickness = 16,
  centerValue,
  centerLabel,
  ariaLabel,
}: DonutChartProps) {
  const radius = 48
  const circumference = 2 * Math.PI * radius
  const total = items.reduce((sum, item) => sum + item.total, 0)
  const visible = items.filter((item) => item.total > 0)
  const gap = visible.length > 1 ? 2.6 : 0
  const segments = visible.map((item, index) => {
    const fraction = item.total / total
    const segment = fraction * circumference
    const previous = visible
      .slice(0, index)
      .reduce((sum, prev) => sum + (prev.total / total) * circumference, 0)
    return {
      item,
      fraction,
      dash: Math.max(segment - gap, 0.8),
      offset: -previous,
    }
  })

  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        role="img"
        aria-label={ariaLabel}
      >
        <title>{ariaLabel}</title>
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="#EDF0EA"
          strokeWidth={thickness}
        />
        {total > 0
          ? segments.map(({ item, fraction, dash, offset }, index) => (
              <circle
                key={item.id ?? item.label ?? index}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={thickness}
                strokeDasharray={`${dash} ${Math.max(circumference - dash, 0)}`}
                strokeDashoffset={offset}
                strokeLinecap="butt"
                transform="rotate(-90 60 60)"
              >
                <title>{`${item.label}: ${Math.round(fraction * 100)}%`}</title>
              </circle>
            ))
          : null}
      </svg>
      <div className="donut-center">
        <span>{centerLabel}</span>
        <strong>{centerValue}</strong>
      </div>
    </div>
  )
}
