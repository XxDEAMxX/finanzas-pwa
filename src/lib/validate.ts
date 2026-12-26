import type {
  BackupFile,
  ExpenseScope,
  IncomeSource,
  PaymentMethod,
  Settings,
  ThemeName,
  Transaction,
} from '../types'
import { CATEGORIES, canonicalCategoryId, isPaymentMethod } from './categories'
import { isValidDateKey, todayKey } from './dates'

export const THEME_NAMES: ThemeName[] = ['light', 'dark', 'pink']

export function isThemeName(value: unknown): value is ThemeName {
  return value === 'light' || value === 'dark' || value === 'pink'
}

export const DEFAULT_SETTINGS: Settings = {
  userName: '',
  monthlyBudget: null,
  uberGoal: null,
  theme: 'light',
}

export function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID()
    }
  } catch {
    // continúa con el respaldo
  }
  return `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function cleanAmount(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n)) return null
  const rounded = Math.round(n)
  return rounded > 0 && rounded <= 9_999_999_999 ? rounded : null
}

function cleanPositiveNumber(value: unknown, max: number): number | undefined {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : value
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0 || n > max) return undefined
  return Math.round(n * 100) / 100
}

function cleanIsoDate(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const d = new Date(value)
    if (!Number.isNaN(d.getTime())) return d.toISOString()
  }
  return fallback
}

export function normalizeSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return { ...DEFAULT_SETTINGS }
  const userName =
    typeof raw.userName === 'string' ? raw.userName.trim().slice(0, 30) : ''
  const budgetRaw = raw.monthlyBudget
  const goalRaw = raw.uberGoal
  const monthlyBudget =
    typeof budgetRaw === 'number' && Number.isFinite(budgetRaw) && budgetRaw > 0
      ? Math.round(budgetRaw)
      : null
  const uberGoal =
    typeof goalRaw === 'number' && Number.isFinite(goalRaw) && goalRaw > 0
      ? Math.round(goalRaw)
      : null
  const theme: ThemeName = isThemeName(raw.theme) ? raw.theme : 'light'
  return { userName, monthlyBudget, uberGoal, theme }
}

/**
 * Convierte un registro desconocido en un movimiento válido.
 * Devuelve null si no se puede recuperar (tipo o monto inválidos).
 */
export function normalizeTransaction(
  raw: unknown,
  seenIds: Set<string> = new Set(),
): Transaction | null {
  if (!isRecord(raw)) return null
  if (raw.type !== 'income' && raw.type !== 'expense') return null
  const amount = cleanAmount(raw.amount)
  if (amount === null) return null
  if (!isValidDateKey(raw.date)) return null

  const type = raw.type
  let source: IncomeSource | undefined
  let scope: ExpenseScope | undefined
  const rawCategory =
    typeof raw.category === 'string' ? canonicalCategoryId(raw.category.trim()) : ''
  let category = ''

  if (type === 'income') {
    // La categoría válida manda: define si el ingreso es de Uber o de otra fuente.
    const known = CATEGORIES.find((c) => c.id === rawCategory && c.type === 'income')
    if (known) {
      source = known.source
      category = known.id
    } else {
      source = raw.source === 'uber' ? 'uber' : 'other'
      category = source === 'uber' ? 'uber_viajes' : 'otros_ingresos'
    }
  } else {
    const known = CATEGORIES.find((c) => c.id === rawCategory && c.type === 'expense')
    if (known) {
      scope = known.scope
      category = known.id
    } else {
      scope = raw.scope === 'work' ? 'work' : 'personal'
      category = scope === 'work' ? 'otros_trabajo' : 'otros_personal'
    }
  }

  const paymentMethod: PaymentMethod = isPaymentMethod(raw.paymentMethod)
    ? raw.paymentMethod
    : 'otro'
  const description =
    typeof raw.description === 'string' ? raw.description.trim().slice(0, 140) : ''
  const now = new Date().toISOString()
  const createdAt = cleanIsoDate(raw.createdAt, now)
  const updatedAt = cleanIsoDate(raw.updatedAt, createdAt)

  let id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : newId()
  while (seenIds.has(id)) id = newId()
  seenIds.add(id)

  const tx: Transaction = {
    id,
    type,
    amount,
    date: raw.date,
    category,
    description,
    paymentMethod,
    createdAt,
    updatedAt,
  }

  if (type === 'income') {
    tx.source = source
    if (source === 'uber') {
      const tripsRaw =
        typeof raw.trips === 'string' ? Number(raw.trips.replace(/\D/g, '')) : raw.trips
      if (
        typeof tripsRaw === 'number' &&
        Number.isFinite(tripsRaw) &&
        tripsRaw > 0
      ) {
        tx.trips = Math.min(1000, Math.round(tripsRaw))
      }
      const hours = cleanPositiveNumber(raw.hours, 24)
      if (hours !== undefined) tx.hours = hours
    }
  } else {
    tx.scope = scope
  }

  return tx
}

export function normalizeTransactions(rawList: unknown[]): {
  transactions: Transaction[]
  skipped: number
} {
  const seen = new Set<string>()
  const transactions: Transaction[] = []
  let skipped = 0
  for (const item of rawList) {
    const tx = normalizeTransaction(item, seen)
    if (tx) transactions.push(tx)
    else skipped += 1
  }
  return { transactions, skipped }
}

export function createBackupFile(
  transactions: Transaction[],
  settings: Settings,
): BackupFile {
  return {
    app: 'ruta',
    kind: 'backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: normalizeSettings(settings),
    transactions,
  }
}

export interface ParsedBackup {
  transactions: Transaction[]
  settings: Settings
  skipped: number
}

/** Lee y valida un archivo de copia de seguridad. Lanza Error con mensaje claro. */
export function parseBackup(text: string): ParsedBackup {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('El archivo no es una copia de seguridad válida (no es JSON).')
  }

  let rawList: unknown
  let rawSettings: unknown
  if (Array.isArray(parsed)) {
    rawList = parsed
  } else if (isRecord(parsed)) {
    if (parsed.app !== undefined && parsed.app !== 'ruta') {
      throw new Error('Este archivo no fue creado por Ruta.')
    }
    rawList = parsed.transactions
    rawSettings = parsed.settings
  } else {
    throw new Error('El archivo no tiene el formato de una copia de seguridad de Ruta.')
  }

  if (!Array.isArray(rawList)) {
    throw new Error('La copia de seguridad no contiene una lista de movimientos.')
  }

  const { transactions, skipped } = normalizeTransactions(rawList)
  if (rawList.length > 0 && transactions.length === 0) {
    throw new Error('Ningún movimiento del archivo es válido. No se hicieron cambios.')
  }

  return {
    transactions,
    settings: normalizeSettings(rawSettings),
    skipped,
  }
}

/** Para la fecha por defecto de un formulario nuevo. */
export const defaultFormDate = todayKey
