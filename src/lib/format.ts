import type { TxType } from '../types'

const integerFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 0,
})

/** "$ 1.234.567" o "-$ 1.234.567". */
export function formatMoney(value: number): string {
  const n = Math.round(Number.isFinite(value) ? value : 0)
  const abs = Math.abs(n)
  return `${n < 0 ? '-' : ''}$ ${integerFormatter.format(abs)}`
}

/** "$ 1.234.567" siempre sin signo. */
export function formatAmount(value: number): string {
  const abs = Math.round(Math.abs(Number.isFinite(value) ? value : 0))
  return `$ ${integerFormatter.format(abs)}`
}

export function formatSignedMoney(value: number, type: TxType): string {
  const abs = formatAmount(value)
  return type === 'income' ? `+${abs}` : `-${abs}`
}

/** Formato compacto para tarjetas y ejes: $ 1,2 M / $ 850 mil / $ 12.500. */
export function formatCompact(value: number): string {
  const n = Math.round(Number.isFinite(value) ? value : 0)
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000
    const digits = m < 10 ? 1 : 0
    return `${sign}$ ${m.toLocaleString('es-CO', {
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    })} M`
  }
  if (abs >= 100_000) {
    return `${sign}$ ${Math.round(abs / 1000)} mil`
  }
  return `${sign}${formatAmount(abs)}`
}

/** Para etiquetas de ejes: $0, $500k, $1M, $1,5M. */
export function formatAxisMoney(value: number): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000
    return `${sign}$${m.toLocaleString('es-CO', { maximumFractionDigits: 1 })}M`
  }
  if (abs >= 1000) {
    const k = abs / 1000
    return `${sign}$${k.toLocaleString('es-CO', { maximumFractionDigits: k < 10 ? 1 : 0 })}k`
  }
  return `${sign}$${abs}`
}

export function groupThousands(digits: string): string {
  if (!digits) return ''
  const n = Number(digits)
  if (!Number.isFinite(n)) return ''
  return integerFormatter.format(n)
}

/** Extrae solo dígitos, sin ceros a la izquierda, con longitud máxima. */
export function sanitizeDigits(raw: string, maxLength = 10): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  return digits.slice(0, maxLength)
}

export function digitsToNumber(digits: string): number {
  const n = Number(digits || '0')
  return Number.isFinite(n) ? Math.round(n) : 0
}

/** Acepta "7,5" o "7.5" y devuelve número; NaN si no es válido. */
export function parseDecimalInput(raw: string): number {
  const cleaned = raw.trim().replace(',', '.')
  if (!cleaned) return NaN
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return NaN
  return Number(cleaned)
}

export function formatHours(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—'
  return `${value.toLocaleString('es-CO', { maximumFractionDigits: 1 })} h`
}

export function formatNumber(value: number): string {
  return integerFormatter.format(Math.round(Number.isFinite(value) ? value : 0))
}

export function formatPercent(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '—'
  return `${value.toLocaleString('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('es-CO', { maximumFractionDigits: 0 })} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB`
}

export function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural
}

/** Quita tildes y pasa a minúsculas para búsquedas. */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

/** Porcentaje parte/total (0–100), seguro ante total 0. */
export function percentage(part: number, total: number): number {
  if (!total) return 0
  return (part / total) * 100
}

/**
 * Variación porcentual entre dos periodos.
 * Devuelve null cuando no hay base de comparación (periodo anterior en 0).
 */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null
  return ((current - previous) / Math.abs(previous)) * 100
}
