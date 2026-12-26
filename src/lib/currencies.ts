import type {
  CurrencyCode,
  CurrencyFilter,
  ExchangeRates,
  Transaction,
  TxType,
} from '../types'

export interface CurrencyMeta {
  code: CurrencyCode
  name: string
  /** Etiqueta corta para selectores compactos. */
  shortName: string
  symbol: string
  decimals: 0 | 2
  color: string
}

export const CURRENCY_CODES: CurrencyCode[] = ['COP', 'USD', 'CAD']

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  COP: { code: 'COP', name: 'Peso colombiano', shortName: 'COP', symbol: '$', decimals: 0, color: '#6E8B16' },
  USD: { code: 'USD', name: 'Dólar americano', shortName: 'USD', symbol: 'US$', decimals: 2, color: '#0E9F6E' },
  CAD: { code: 'CAD', name: 'Dólar canadiense', shortName: 'CAD', symbol: 'CA$', decimals: 2, color: '#D9463F' },
}

export const DEFAULT_EXCHANGE_RATES: ExchangeRates = { usdCop: 4000, cadCop: 2900 }

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return value === 'COP' || value === 'USD' || value === 'CAD'
}

export function normalizeCurrency(value: unknown, fallback: CurrencyCode = 'COP'): CurrencyCode {
  return isCurrencyCode(value) ? value : fallback
}

export function txCurrency(tx: Pick<Transaction, 'currency'>): CurrencyCode {
  return isCurrencyCode(tx.currency) ? tx.currency : 'COP'
}

export function currencyMeta(code: CurrencyCode): CurrencyMeta {
  return CURRENCY_META[code] ?? CURRENCY_META.COP
}

export function roundMoney(amount: number, currency: CurrencyCode): number {
  const safe = Number.isFinite(amount) ? amount : 0
  if (currency === 'COP') return Math.round(safe)
  return Math.round((safe + Number.EPSILON) * 100) / 100
}

/** Redondea una tasa de cambio a 4 decimales para conservar precisión. */
export function roundRate(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 10000) / 10000
}

const integerFormatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })

/** Solo el valor numérico con separadores, sin símbolo de moneda. */
export function formatAmount(amount: number, currency: CurrencyCode): string {
  const code = isCurrencyCode(currency) ? currency : 'COP'
  const rounded = roundMoney(amount, code)
  const meta = currencyMeta(code)
  const abs = Math.abs(rounded)
  const sign = rounded < 0 ? '-' : ''
  const intPart = Math.floor(abs + 1e-9)
  const grouped = integerFormatter.format(intPart)
  if (meta.decimals === 0) return `${sign}${grouped}`
  const decimalPart = Math.round((abs - intPart) * 100)
  return `${sign}${grouped},${String(decimalPart).padStart(2, '0')}`
}

/** Formato nativo por moneda: $ 1.234.567 / US$ 1.234,56 / CA$ 1.234,56 */
export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const code = isCurrencyCode(currency) ? currency : 'COP'
  const meta = currencyMeta(code)
  const value = formatAmount(amount, code)
  return value.startsWith('-')
    ? `-${meta.symbol} ${value.slice(1)}`
    : `${meta.symbol} ${value}`
}

/** Formato con "$" para todas las divisas (sin US$/CA$), usado en Cuentas. */
export function formatDollarAmount(amount: number, currency: CurrencyCode): string {
  const code = isCurrencyCode(currency) ? currency : 'COP'
  const value = formatAmount(amount, code)
  return value.startsWith('-') ? `-$ ${value.slice(1)}` : `$ ${value}`
}

export function formatSignedCurrency(
  amount: number,
  type: TxType,
  currency: CurrencyCode,
): string {
  return `${type === 'income' ? '+' : '-'}${formatCurrency(Math.abs(amount), currency)}`
}

/** Formato compacto para centros de dona y resúmenes. */
export function formatCompactCurrency(amount: number, currency: CurrencyCode): string {
  const code = isCurrencyCode(currency) ? currency : 'COP'
  const rounded = roundMoney(amount, code)
  const meta = currencyMeta(code)
  const abs = Math.abs(rounded)
  const sign = rounded < 0 ? '-' : ''
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000
    const digits = m < 10 ? 1 : 0
    return `${sign}${meta.symbol} ${m.toLocaleString('es-CO', {
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    })} M`
  }
  if (abs >= 10_000) {
    return `${sign}${meta.symbol} ${Math.round(abs / 1000).toLocaleString('es-CO')} mil`
  }
  return formatCurrency(rounded, code)
}

/** Etiquetas de ejes para gráficas: $500k, US$1,5k, CA$2k */
export function formatAxisCurrency(value: number, currency: CurrencyCode): string {
  const code = isCurrencyCode(currency) ? currency : 'COP'
  const meta = currencyMeta(code)
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs === 0) return `${meta.symbol}0`
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000
    return `${sign}${meta.symbol}${m.toLocaleString('es-CO', { maximumFractionDigits: 1 })}M`
  }
  if (abs >= 1000) {
    const k = abs / 1000
    return `${sign}${meta.symbol}${k.toLocaleString('es-CO', { maximumFractionDigits: k < 10 ? 1 : 0 })}k`
  }
  return `${sign}${meta.symbol}${abs.toLocaleString('es-CO', { maximumFractionDigits: 2 })}`
}

/**
 * Convierte el texto normalizado de un monto (el que guarda el formulario)
 * a número. COP usa dígitos enteros; USD/CAD usan coma decimal.
 */
export function parseCurrencyAmount(raw: string, currency: CurrencyCode): number {
  if (!raw || !raw.trim()) return 0
  if (currency === 'COP') {
    const digits = raw.replace(/\D/g, '')
    const n = Number(digits || '0')
    return Number.isFinite(n) ? Math.round(n) : 0
  }
  const cleaned = raw.trim().replace(/\./g, '').replace(',', '.')
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return 0
  const n = Number(cleaned)
  return Number.isFinite(n) ? roundMoney(n, currency) : 0
}

/** Convierte un número a texto editable para el formulario (sin separador de miles). */
export function amountToInputValue(amount: number, currency: CurrencyCode): string {
  const rounded = roundMoney(amount, currency)
  if (rounded <= 0) return ''
  if (currency === 'COP') return String(Math.round(rounded))
  return String(rounded.toFixed(2))
    .replace(/\.?0+$/, '')
    .replace('.', ',')
}

/** Al cambiar de moneda en el formulario se conserva el valor numérico escrito. */
export function rebaseAmountValue(
  raw: string,
  from: CurrencyCode,
  to: CurrencyCode,
): string {
  if (!raw || from === to) return raw
  const n = parseCurrencyAmount(raw, from)
  if (n <= 0) return ''
  return amountToInputValue(n, to)
}

// ── Conversión entre monedas (COP es la moneda base de las tasas) ──────────

export function toCop(amount: number, currency: CurrencyCode, rates: ExchangeRates): number {
  if (currency === 'USD') return amount * rates.usdCop
  if (currency === 'CAD') return amount * rates.cadCop
  return amount
}

export function fromCop(amountCop: number, currency: CurrencyCode, rates: ExchangeRates): number {
  if (currency === 'USD') return rates.usdCop > 0 ? amountCop / rates.usdCop : 0
  if (currency === 'CAD') return rates.cadCop > 0 ? amountCop / rates.cadCop : 0
  return amountCop
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRates,
): number {
  if (from === to) return roundMoney(amount, to)
  const cop = toCop(amount, from, rates)
  return roundMoney(fromCop(cop, to, rates), to)
}

/** Valor de 1 unidad de `from` expresado en `to` (sin redondear a centavos). */
export function unitRate(
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRates,
): number {
  if (from === to) return 1
  const cop = toCop(1, from, rates)
  return fromCop(cop, to, rates)
}

export function convertTransactionAmount(
  tx: Pick<Transaction, 'amount' | 'currency'>,
  to: CurrencyCode,
  rates: ExchangeRates,
): number {
  return convertCurrency(tx.amount, txCurrency(tx), to, rates)
}

/** Devuelve una copia del movimiento con su monto convertido a `to`. */
export function convertTransaction(
  tx: Transaction,
  to: CurrencyCode,
  rates: ExchangeRates,
): Transaction {
  const from = txCurrency(tx)
  if (from === to) return tx
  return {
    ...tx,
    amount: convertCurrency(tx.amount, from, to, rates),
    currency: to,
  }
}

/**
 * Filtra los movimientos por su moneda original (o todos con 'ALL') y los
 * convierte a la moneda de visualización elegida. Así se puede ver, por
 * ejemplo, el dinero en COP convertido automáticamente a CAD.
 */
export function transactionsForView(
  transactions: Transaction[],
  filter: CurrencyFilter,
  display: CurrencyCode,
  rates: ExchangeRates,
): Transaction[] {
  const filtered =
    filter === 'ALL'
      ? transactions
      : transactions.filter((tx) => txCurrency(tx) === filter)
  return filtered.map((tx) => convertTransaction(tx, display, rates))
}

/** Texto corto para indicar si hay una conversión activa en la vista. */
export function conversionNote(
  filter: CurrencyFilter,
  display: CurrencyCode,
): string | null {
  if (filter === 'ALL') return `Todas las divisas convertidas a ${display}.`
  if (filter !== display) return `Movimientos en ${filter} convertidos a ${display}.`
  return null
}

/** Formatea una tasa unitaria con la precisión necesaria (ej. 1 COP = US$ 0,000244). */
export function formatRateValue(rate: number, currency: CurrencyCode): string {
  const code = isCurrencyCode(currency) ? currency : 'COP'
  const meta = currencyMeta(code)
  if (!Number.isFinite(rate)) return formatCurrency(0, code)
  const abs = Math.abs(rate)
  const sign = rate < 0 ? '-' : ''
  if (abs >= 1000 && code !== 'COP') return formatCurrency(rate, code)
  const decimals = abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6
  const formatted = abs.toLocaleString('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  })
  return `${sign}${meta.symbol} ${formatted}`
}

export function formatRateLine(
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRates,
): string {
  const rate = unitRate(from, to, rates)
  return `1 ${from} = ${formatRateValue(rate, to)}`
}
