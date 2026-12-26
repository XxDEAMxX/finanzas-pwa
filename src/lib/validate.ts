import type {
  AccountAdjustment,
  AccountTransfer,
  BackupFile,
  CurrencyCode,
  CustomAccount,
  CustomCategory,
  ExchangeRates,
  ExpenseScope,
  FixedExpense,
  IncomeSource,
  PaymentMethod,
  Settings,
  ThemeName,
  Transaction,
} from '../types'
import {
  CATEGORIES,
  canonicalCategoryId,
  isCustomIconId,
  isHexColor,
  isPaymentMethod,
} from './categories'
import {
  DEFAULT_EXCHANGE_RATES,
  isCurrencyCode,
  normalizeCurrency,
  roundMoney,
  roundRate,
} from './currencies'
import { ACCOUNTS, accountForPaymentMethod, isAccountId } from './accounts'
import { isValidDateKey, todayKey } from './dates'
import { normalizeText } from './format'

export const THEME_NAMES: ThemeName[] = ['light', 'dark', 'pink']

export function isThemeName(value: unknown): value is ThemeName {
  return value === 'light' || value === 'dark' || value === 'pink'
}

export const DEFAULT_SETTINGS: Settings = {
  userName: '',
  monthlyBudget: null,
  uberGoal: null,
  theme: 'light',
  customCategories: [],
  exchangeRates: { ...DEFAULT_EXCHANGE_RATES },
  exchangeRatesUpdatedAt: null,
  exchangeRatesSource: null,
  accountTransfers: [],
  accountAdjustments: [],
  customAccounts: [],
  fixedExpenses: [],
}

export const MAX_CUSTOM_CATEGORIES = 80

/** Normaliza las categorías creadas por el usuario (nombre, tipo, ícono y color). */
export function normalizeCustomCategories(raw: unknown): CustomCategory[] {
  if (!Array.isArray(raw)) return []
  const result: CustomCategory[] = []
  const ids = new Set<string>()
  const labels = new Set<string>()
  for (const item of raw) {
    if (!isRecord(item)) continue
    if (item.type !== 'income' && item.type !== 'expense') continue
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 24) : ''
    if (!label) continue
    const labelKey = `${item.type}:${label.toLocaleLowerCase('es-CO')}`
    if (labels.has(labelKey)) continue
    let id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : ''
    if (!id) id = `custom_${newId()}`
    else if (ids.has(id) || !id.startsWith('custom_')) continue
    const icon = isCustomIconId(item.icon) ? item.icon : 'tag'
    const color = isHexColor(item.color) ? item.color : '#64748B'
    ids.add(id)
    labels.add(labelKey)
    result.push({ id, label, type: item.type, icon, color })
    if (result.length >= MAX_CUSTOM_CATEGORIES) break
  }
  return result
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

function cleanAmount(value: unknown, currency: CurrencyCode): number | null {
  const n = typeof value === 'string' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n)) return null
  const rounded = roundMoney(n, currency)
  return rounded > 0 && rounded <= 9_999_999_999 ? rounded : null
}

function cleanIsoDate(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const d = new Date(value)
    if (!Number.isNaN(d.getTime())) return d.toISOString()
  }
  return fallback
}

function cleanIsoDateOrNull(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export const MAX_CUSTOM_ACCOUNTS = 30

/** Normaliza las cuentas creadas por el usuario (plataformas o billeteras). */
export function normalizeCustomAccounts(raw: unknown): CustomAccount[] {
  if (!Array.isArray(raw)) return []
  const result: CustomAccount[] = []
  const ids = new Set<string>()
  const names = new Set<string>(ACCOUNTS.map((account) => normalizeText(account.name)))
  for (const item of raw) {
    if (!isRecord(item)) continue
    const name =
      typeof item.name === 'string'
        ? item.name.trim().replace(/\s+/g, ' ').slice(0, 32)
        : ''
    if (!name) continue
    const nameKey = normalizeText(name)
    if (names.has(nameKey)) continue
    let id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : ''
    if (!id) id = `acc_${newId()}`
    else if (ids.has(id) || !id.startsWith('acc_')) continue
    const kind = item.kind === 'cash' ? 'cash' : 'account'
    const icon = isCustomIconId(item.icon) ? item.icon : 'wallet'
    const color = isHexColor(item.color) ? item.color : '#2563EB'
    ids.add(id)
    names.add(nameKey)
    result.push({ id, name, kind, icon, color })
    if (result.length >= MAX_CUSTOM_ACCOUNTS) break
  }
  return result
}

export const MAX_FIXED_EXPENSES = 30

/** Normaliza los gastos fijos mensuales (categoría de gasto + monto en COP). */
export function normalizeFixedExpenses(
  raw: unknown,
  customCategories: CustomCategory[] = [],
): FixedExpense[] {
  if (!Array.isArray(raw)) return []
  const result: FixedExpense[] = []
  const ids = new Set<string>()
  const categories = new Set<string>()
  const validCategory = (id: string): boolean =>
    CATEGORIES.some((c) => c.id === id && c.type === 'expense') ||
    customCategories.some((c) => c.id === id && c.type === 'expense')
  for (const item of raw) {
    if (!isRecord(item)) continue
    const categoryId = typeof item.categoryId === 'string' ? item.categoryId.trim() : ''
    if (!validCategory(categoryId) || categories.has(categoryId)) continue
    const amountRaw = typeof item.amount === 'string' ? Number(item.amount) : item.amount
    if (typeof amountRaw !== 'number' || !Number.isFinite(amountRaw)) continue
    const amount = Math.round(amountRaw)
    if (amount <= 0 || amount > 9_999_999_999) continue
    let id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : ''
    if (!id) id = `fx_${newId()}`
    else if (ids.has(id) || !id.startsWith('fx_')) continue
    ids.add(id)
    categories.add(categoryId)
    result.push({ id, categoryId, amount })
    if (result.length >= MAX_FIXED_EXPENSES) break
  }
  return result
}

export function normalizeExchangeRates(raw: unknown): ExchangeRates {
  if (!isRecord(raw)) return { ...DEFAULT_EXCHANGE_RATES }
  const clean = (value: unknown, fallback: number): number => {
    const n = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(n) || n <= 0 || n > 1_000_000) return fallback
    return roundRate(n)
  }
  return {
    usdCop: clean(raw.usdCop, DEFAULT_EXCHANGE_RATES.usdCop),
    cadCop: clean(raw.cadCop, DEFAULT_EXCHANGE_RATES.cadCop),
  }
}

export function normalizeAccountTransfers(
  raw: unknown,
  customAccounts: CustomAccount[] = [],
): AccountTransfer[] {
  if (!Array.isArray(raw)) return []
  const result: AccountTransfer[] = []
  const ids = new Set<string>()
  for (const item of raw) {
    if (!isRecord(item)) continue
    if (!isAccountId(item.fromAccountId, customAccounts) || !isAccountId(item.toAccountId, customAccounts)) continue
    if (item.fromAccountId === item.toAccountId) continue
    if (!isCurrencyCode(item.currency)) continue
    const amountRaw = typeof item.amount === 'string' ? Number(item.amount) : item.amount
    if (typeof amountRaw !== 'number' || !Number.isFinite(amountRaw)) continue
    const amount = roundMoney(amountRaw, item.currency)
    if (amount <= 0 || amount > 9_999_999_999) continue
    if (!isValidDateKey(item.date)) continue
    let id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : ''
    if (!id) id = `tr_${newId()}`
    else if (ids.has(id) || !id.startsWith('tr_')) continue
    ids.add(id)
    result.push({
      id,
      fromAccountId: item.fromAccountId,
      toAccountId: item.toAccountId,
      amount,
      currency: item.currency,
      date: item.date,
      note: typeof item.note === 'string' ? item.note.trim().slice(0, 120) : '',
      createdAt: cleanIsoDate(item.createdAt, new Date().toISOString()),
    })
    if (result.length >= 5000) break
  }
  return result
}

export function normalizeAccountAdjustments(
  raw: unknown,
  customAccounts: CustomAccount[] = [],
): AccountAdjustment[] {
  if (!Array.isArray(raw)) return []
  const result: AccountAdjustment[] = []
  const ids = new Set<string>()
  for (const item of raw) {
    if (!isRecord(item)) continue
    if (!isAccountId(item.accountId, customAccounts)) continue
    if (!isCurrencyCode(item.currency)) continue
    const amountRaw = typeof item.amount === 'string' ? Number(item.amount) : item.amount
    if (typeof amountRaw !== 'number' || !Number.isFinite(amountRaw)) continue
    const amount = roundMoney(amountRaw, item.currency)
    if (amount === 0 || Math.abs(amount) > 9_999_999_999) continue
    if (!isValidDateKey(item.date)) continue
    let id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : ''
    if (!id) id = `adj_${newId()}`
    else if (ids.has(id) || !id.startsWith('adj_')) continue
    ids.add(id)
    result.push({
      id,
      accountId: item.accountId,
      amount,
      currency: item.currency,
      date: item.date,
      note: typeof item.note === 'string' ? item.note.trim().slice(0, 120) : '',
      createdAt: cleanIsoDate(item.createdAt, new Date().toISOString()),
    })
    if (result.length >= 5000) break
  }
  return result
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
  const customCategories = normalizeCustomCategories(raw.customCategories)
  const exchangeRates = normalizeExchangeRates(raw.exchangeRates)
  const exchangeRatesUpdatedAt = cleanIsoDateOrNull(raw.exchangeRatesUpdatedAt)
  const exchangeRatesSource =
    typeof raw.exchangeRatesSource === 'string' && raw.exchangeRatesSource.trim()
      ? raw.exchangeRatesSource.trim().slice(0, 80)
      : null
  const customAccounts = normalizeCustomAccounts(raw.customAccounts)
  const accountTransfers = normalizeAccountTransfers(raw.accountTransfers, customAccounts)
  const accountAdjustments = normalizeAccountAdjustments(raw.accountAdjustments, customAccounts)
  const fixedExpenses = normalizeFixedExpenses(raw.fixedExpenses, customCategories)
  return {
    userName,
    monthlyBudget,
    uberGoal,
    theme,
    customCategories,
    exchangeRates,
    exchangeRatesUpdatedAt,
    exchangeRatesSource,
    accountTransfers,
    accountAdjustments,
    customAccounts,
    fixedExpenses,
  }
}

/**
 * Convierte un registro desconocido en un movimiento válido.
 * Devuelve null si no se puede recuperar (tipo o monto inválidos).
 */
export function normalizeTransaction(
  raw: unknown,
  seenIds: Set<string> = new Set(),
  customCategories: CustomCategory[] = [],
  customAccounts: CustomAccount[] = [],
): Transaction | null {
  if (!isRecord(raw)) return null
  if (raw.type !== 'income' && raw.type !== 'expense') return null
  const currency = normalizeCurrency(raw.currency)
  const amount = cleanAmount(raw.amount, currency)
  if (amount === null) return null
  if (!isValidDateKey(raw.date)) return null

  const type = raw.type
  let source: IncomeSource | undefined
  let scope: ExpenseScope | undefined
  const rawCategory =
    typeof raw.category === 'string' ? canonicalCategoryId(raw.category.trim()) : ''
  let category = ''

  const custom = customCategories.find((c) => c.id === rawCategory && c.type === type)

  if (type === 'income') {
    // La categoría válida manda: define si el ingreso es de Uber o de otra fuente.
    const known = CATEGORIES.find((c) => c.id === rawCategory && c.type === 'income')
    if (known) {
      source = known.source
      category = known.id
    } else if (custom) {
      source = 'other'
      category = custom.id
    } else {
      source = raw.source === 'uber' ? 'uber' : 'other'
      category = source === 'uber' ? 'uber_viajes' : 'otros_ingresos'
    }
  } else {
    const known = CATEGORIES.find((c) => c.id === rawCategory && c.type === 'expense')
    if (known) {
      scope = known.scope
      category = known.id
    } else if (custom) {
      scope = raw.scope === 'work' ? 'work' : 'personal'
      category = custom.id
    } else {
      scope = raw.scope === 'work' ? 'work' : 'personal'
      category = scope === 'work' ? 'otros_trabajo' : 'otros_personal'
    }
  }

  const paymentMethod: PaymentMethod = isPaymentMethod(raw.paymentMethod)
    ? raw.paymentMethod
    : 'otro'
  const rawAccountId = typeof raw.accountId === 'string' ? raw.accountId.trim() : ''
  const accountId = isAccountId(rawAccountId, customAccounts)
    ? rawAccountId
    : accountForPaymentMethod(paymentMethod)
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
    currency,
    date: raw.date,
    category,
    description,
    paymentMethod,
    accountId,
    createdAt,
    updatedAt,
  }

  if (type === 'income') tx.source = source
  else tx.scope = scope

  return tx
}

export function normalizeTransactions(
  rawList: unknown[],
  customCategories: CustomCategory[] = [],
  customAccounts: CustomAccount[] = [],
): {
  transactions: Transaction[]
  skipped: number
} {
  const seen = new Set<string>()
  const transactions: Transaction[] = []
  let skipped = 0
  for (const item of rawList) {
    const tx = normalizeTransaction(item, seen, customCategories, customAccounts)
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

  const settings = normalizeSettings(rawSettings)
  const { transactions, skipped } = normalizeTransactions(
    rawList,
    settings.customCategories,
    settings.customAccounts,
  )
  if (rawList.length > 0 && transactions.length === 0) {
    throw new Error('Ningún movimiento del archivo es válido. No se hicieron cambios.')
  }

  return { transactions, settings, skipped }
}

/** Para la fecha por defecto de un formulario nuevo. */
export const defaultFormDate = todayKey
