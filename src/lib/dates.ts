export const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

export const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const

const WEEKDAYS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
] as const

const WEEKDAYS_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] as const

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Fecha local de hoy como YYYY-MM-DD (sin conversiones UTC). */
export function toDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayKey(): string {
  return toDateKey(new Date())
}

export function yesterdayKey(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return toDateKey(d)
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const dt = new Date(y, m - 1, d, 12)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

/** Convierte YYYY-MM-DD a Date local al mediodía (evita saltos por zona horaria). */
export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0)
}

export function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7)
}

export function currentMonthKey(): string {
  return toDateKey().slice(0, 7)
}

export function isValidMonthKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function monthParts(monthKey: string): { year: number; month: number } {
  const [year, month] = monthKey.split('-').map(Number)
  return { year: year || 2026, month: month || 1 }
}

export function makeMonthKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`
}

export function addMonths(monthKey: string, delta: number): string {
  const { year, month } = monthParts(monthKey)
  const d = new Date(year, month - 1 + delta, 1, 12)
  return makeMonthKey(d.getFullYear(), d.getMonth() + 1)
}

/** Lista ascendente de los últimos n meses que terminan en endMonth. */
export function lastNMonths(endMonth: string, n: number): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) out.push(addMonths(endMonth, -i))
  return out
}

export function monthLabel(monthKey: string): string {
  const { year, month } = monthParts(monthKey)
  return `${MONTHS[month - 1]} de ${year}`
}

export function monthLabelCapitalized(monthKey: string): string {
  const label = monthLabel(monthKey)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function monthShort(monthKey: string): string {
  const { month } = monthParts(monthKey)
  return MONTHS_SHORT[month - 1]
}

export function monthShortYear(monthKey: string): string {
  const { year, month } = monthParts(monthKey)
  return `${MONTHS_SHORT[month - 1]} ${year}`
}

export function monthShortYearCapitalized(monthKey: string): string {
  const s = monthShortYear(monthKey)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function daysInMonth(monthKey: string): number {
  const { year, month } = monthParts(monthKey)
  return new Date(year, month, 0, 12).getDate()
}

/** "lun, 22 dic" */
export function dateShort(dateKey: string): string {
  const d = parseDateKey(dateKey)
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}

/** "22 dic" */
export function dateShortNoWeekday(dateKey: string): string {
  const d = parseDateKey(dateKey)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}

/** "22 de diciembre de 2026" */
export function dateLong(dateKey: string): string {
  const d = parseDateKey(dateKey)
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`
}

/** "lunes, 22 de diciembre" */
export function dateLongWithWeekday(dateKey: string): string {
  const d = parseDateKey(dateKey)
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`
}

/** "Hoy", "Ayer" o "lun, 22 dic". */
export function dateGroupLabel(dateKey: string): string {
  if (dateKey === todayKey()) return 'Hoy'
  if (dateKey === yesterdayKey()) return 'Ayer'
  return dateShort(dateKey)
}

/** Fecha y hora local legible para un ISO timestamp. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function formatDateForDisplay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-')
  return `${d}/${m}/${y}`
}
