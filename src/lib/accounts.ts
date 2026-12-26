import {
  Banknote,
  CircleDollarSign,
  Landmark,
  Smartphone,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type {
  AccountAdjustment,
  AccountId,
  AccountKind,
  AccountTransfer,
  CurrencyCode,
  CustomAccount,
  ExchangeRates,
  FixedAccountId,
  PaymentMethod,
  Transaction,
} from '../types'
import {
  CURRENCY_CODES,
  convertCurrency,
  roundMoney,
  toCop,
  txCurrency,
} from './currencies'
import { getCustomIcon } from './categories'

export interface AccountDef {
  id: AccountId
  name: string
  kind: AccountKind
  icon: LucideIcon
  color: string
  custom?: boolean
}

/** Cuentas fijas: efectivo (físico) y plataformas digitales, incluida Nu. */
export const ACCOUNTS: (AccountDef & { id: FixedAccountId })[] = [
  { id: 'cash', name: 'Efectivo', kind: 'cash', icon: Banknote, color: '#6E8B16' },
  { id: 'nu', name: 'Nu', kind: 'account', icon: Smartphone, color: '#820AD1' },
  { id: 'nequi', name: 'Nequi', kind: 'account', icon: Smartphone, color: '#E6007E' },
  { id: 'daviplata', name: 'Daviplata', kind: 'account', icon: Smartphone, color: '#E30613' },
  { id: 'banco', name: 'Banco', kind: 'account', icon: Landmark, color: '#2563EB' },
  { id: 'otro', name: 'Otro', kind: 'account', icon: CircleDollarSign, color: '#64748B' },
]

export const ACCOUNT_IDS: FixedAccountId[] = ACCOUNTS.map((account) => account.id)

export function isFixedAccountId(value: unknown): value is FixedAccountId {
  return typeof value === 'string' && (ACCOUNT_IDS as string[]).includes(value)
}

export function customAccountDefs(customAccounts: CustomAccount[] = []): AccountDef[] {
  return customAccounts.map((account) => ({
    id: account.id,
    name: account.name,
    kind: account.kind,
    icon: getCustomIcon(account.icon),
    color: account.color,
    custom: true,
  }))
}

/** Todas las cuentas: las fijas (Efectivo, Nu, …) y las creadas por el usuario. */
export function allAccounts(customAccounts: CustomAccount[] = []): AccountDef[] {
  return [...ACCOUNTS, ...customAccountDefs(customAccounts)]
}

export function isAccountId(
  value: unknown,
  customAccounts: CustomAccount[] = [],
): value is AccountId {
  if (typeof value !== 'string') return false
  return isFixedAccountId(value) || customAccounts.some((account) => account.id === value)
}

export function accountDef(id: AccountId, customAccounts: CustomAccount[] = []): AccountDef {
  return (
    allAccounts(customAccounts).find((account) => account.id === id) ??
    ACCOUNTS[ACCOUNTS.length - 1]
  )
}

export function accountName(id: AccountId, customAccounts: CustomAccount[] = []): string {
  return accountDef(id, customAccounts).name
}

/** Asigna cada método de pago a la cuenta donde entra o sale el dinero. */
export function accountForPaymentMethod(method: PaymentMethod): AccountId {
  switch (method) {
    case 'efectivo':
      return 'cash'
    case 'nu':
      return 'nu'
    case 'nequi':
      return 'nequi'
    case 'daviplata':
      return 'daviplata'
    case 'transferencia':
    case 'tarjeta':
      return 'banco'
    default:
      return 'otro'
  }
}

export function paymentMethodForAccount(id: AccountId): PaymentMethod {
  switch (id) {
    case 'cash':
      return 'efectivo'
    case 'nu':
      return 'nu'
    case 'nequi':
      return 'nequi'
    case 'daviplata':
      return 'daviplata'
    case 'banco':
      return 'transferencia'
    default:
      return 'otro'
  }
}

export type AccountBalances = Record<AccountId, Record<CurrencyCode, number>>

export function emptyAccountBalances(customAccounts: CustomAccount[] = []): AccountBalances {
  const balances = {} as AccountBalances
  for (const account of allAccounts(customAccounts)) {
    balances[account.id] = { COP: 0, USD: 0, CAD: 0 }
  }
  return balances
}

/**
 * Saldo por cuenta y divisa: ingresos − gastos + transferencias recibidas −
 * transferencias enviadas + ajustes de saldo.
 */
export function accountBalances(
  transactions: Transaction[],
  transfers: AccountTransfer[],
  adjustments: AccountAdjustment[],
  customAccounts: CustomAccount[] = [],
): AccountBalances {
  const balances = emptyAccountBalances(customAccounts)
  const resolveAccount = (tx: Transaction): AccountId => {
    if (tx.accountId && isAccountId(tx.accountId, customAccounts)) return tx.accountId
    return accountForPaymentMethod(tx.paymentMethod)
  }
  for (const tx of transactions) {
    const account = resolveAccount(tx)
    const target = balances[account] ? account : 'otro'
    const currency = txCurrency(tx)
    const delta = tx.type === 'income' ? tx.amount : -tx.amount
    balances[target][currency] = roundMoney(balances[target][currency] + delta, currency)
  }
  for (const transfer of transfers) {
    balances[transfer.fromAccountId][transfer.currency] = roundMoney(
      balances[transfer.fromAccountId][transfer.currency] - transfer.amount,
      transfer.currency,
    )
    balances[transfer.toAccountId][transfer.currency] = roundMoney(
      balances[transfer.toAccountId][transfer.currency] + transfer.amount,
      transfer.currency,
    )
  }
  for (const adjustment of adjustments) {
    balances[adjustment.accountId][adjustment.currency] = roundMoney(
      balances[adjustment.accountId][adjustment.currency] + adjustment.amount,
      adjustment.currency,
    )
  }
  return balances
}

/** Saldo total de una cuenta convertido a la moneda de visualización. */
export function accountDisplayBalance(
  balances: AccountBalances,
  accountId: AccountId,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
): number {
  const cop = CURRENCY_CODES.reduce(
    (sum, code) => sum + toCop(balances[accountId][code], code, rates),
    0,
  )
  return convertCurrency(cop, 'COP', displayCurrency, rates)
}

export interface AccountTotals {
  /** Totales nativos por divisa. */
  cash: Record<CurrencyCode, number>
  accounts: Record<CurrencyCode, number>
  total: Record<CurrencyCode, number>
  /** Totales convertidos a la moneda de visualización. */
  cashDisplay: number
  accountsDisplay: number
  totalDisplay: number
  totalCop: number
}

export function accountTotals(
  balances: AccountBalances,
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
  customAccounts: CustomAccount[] = [],
): AccountTotals {
  const cash: Record<CurrencyCode, number> = { COP: 0, USD: 0, CAD: 0 }
  const accounts: Record<CurrencyCode, number> = { COP: 0, USD: 0, CAD: 0 }
  const total: Record<CurrencyCode, number> = { COP: 0, USD: 0, CAD: 0 }

  for (const def of allAccounts(customAccounts)) {
    const accountBalance = balances[def.id] ?? { COP: 0, USD: 0, CAD: 0 }
    for (const code of CURRENCY_CODES) {
      const value = accountBalance[code]
      total[code] = roundMoney(total[code] + value, code)
      if (def.kind === 'cash') {
        cash[code] = roundMoney(cash[code] + value, code)
      } else {
        accounts[code] = roundMoney(accounts[code] + value, code)
      }
    }
  }

  const toDisplay = (native: Record<CurrencyCode, number>): number => {
    const cop = CURRENCY_CODES.reduce(
      (sum, code) => sum + toCop(native[code], code, rates),
      0,
    )
    return convertCurrency(cop, 'COP', displayCurrency, rates)
  }

  return {
    cash,
    accounts,
    total,
    cashDisplay: toDisplay(cash),
    accountsDisplay: toDisplay(accounts),
    totalDisplay: toDisplay(total),
    totalCop: roundMoney(
      CURRENCY_CODES.reduce((sum, code) => sum + toCop(total[code], code, rates), 0),
      'COP',
    ),
  }
}

export type AccountMovementKind = 'transaction' | 'transfer' | 'adjustment'

export interface AccountMovement {
  id: string
  kind: AccountMovementKind
  date: string
  createdAt: string
  /** Cuenta principal (en transferencias, la cuenta de origen). */
  accountId: AccountId
  /** Solo transferencias: cuenta de destino. */
  toAccountId?: AccountId
  currency: CurrencyCode
  /** Firmado para la cuenta principal: + entra, − sale. */
  amount: number
  title: string
  note: string
  tx?: Transaction
  transfer?: AccountTransfer
  adjustment?: AccountAdjustment
}

/** Historial unificado de movimientos de cuentas, del más reciente al más antiguo. */
export function accountMovements(
  transactions: Transaction[],
  transfers: AccountTransfer[],
  adjustments: AccountAdjustment[],
  customAccounts: CustomAccount[] = [],
): AccountMovement[] {
  const items: AccountMovement[] = []
  for (const tx of transactions) {
    const accountId =
      tx.accountId && isAccountId(tx.accountId, customAccounts)
        ? tx.accountId
        : accountForPaymentMethod(tx.paymentMethod)
    items.push({
      id: `tx:${tx.id}`,
      kind: 'transaction',
      date: tx.date,
      createdAt: tx.createdAt,
      accountId,
      currency: txCurrency(tx),
      amount: tx.type === 'income' ? tx.amount : -tx.amount,
      title: tx.type === 'income' ? 'Ingreso' : 'Gasto',
      note: tx.description,
      tx,
    })
  }
  for (const transfer of transfers) {
    items.push({
      id: `tr:${transfer.id}`,
      kind: 'transfer',
      date: transfer.date,
      createdAt: transfer.createdAt,
      accountId: transfer.fromAccountId,
      toAccountId: transfer.toAccountId,
      currency: transfer.currency,
      amount: transfer.amount,
      title: 'Transferencia',
      note: transfer.note,
      transfer,
    })
  }
  for (const adjustment of adjustments) {
    items.push({
      id: `adj:${adjustment.id}`,
      kind: 'adjustment',
      date: adjustment.date,
      createdAt: adjustment.createdAt,
      accountId: adjustment.accountId,
      currency: adjustment.currency,
      amount: adjustment.amount,
      title: 'Ajuste de saldo',
      note: adjustment.note,
      adjustment,
    })
  }
  return items.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    return a.createdAt < b.createdAt ? 1 : -1
  })
}
