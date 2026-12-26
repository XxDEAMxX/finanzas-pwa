interface BrandMarkProps {
  size?: number
  className?: string
}

/** Isotipo de Ruta: una ruta color lima sobre fondo verde profundo. */
export function BrandMark({ size = 38, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`brand-mark ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="64" height="64" rx="19" fill="#14201B" />
      <path
        d="M16.5 46.5C16.5 35 27.5 37.5 33 31.5C38 26 39.5 19.5 47.5 17.5"
        fill="none"
        style={{ stroke: 'var(--lime)' }}
        strokeWidth="6.2"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="46.5" r="4.7" fill="#FFFFFF" />
      <circle cx="16.5" cy="46.5" r="2" fill="#14201B" />
      <circle cx="47.5" cy="17.5" r="5.2" fill="#FFFFFF" />
      <circle cx="47.5" cy="17.5" r="2.3" fill="#14201B" />
    </svg>
  )
}

interface BrandProps {
  compact?: boolean
  subtitle?: string
  markSize?: number
}

export function Brand({
  compact = false,
  subtitle = 'Finanzas personales',
  markSize = 42,
}: BrandProps) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`.trim()}>
      <BrandMark size={markSize} />
      <div className="brand-text">
        <span className="brand-name">Ruta</span>
        {!compact && subtitle ? <span className="brand-sub">{subtitle}</span> : null}
      </div>
    </div>
  )
}
