import type {
  CurrencyCode,
  ExchangeRates,
  SavingsAccount,
  SavingsMovement,
} from '../types'
import {
  CURRENCY_CODES,
  fromCop,
  roundMoney,
  toCop,
} from './currencies'

/** Saldo actual de una cuenta: saldo inicial + abonos − retiros. */
export function accountBalance(
  account: SavingsAccount,
  movements: SavingsMovement[],
): number {
  let balance = account.initialBalance
  for (const movement of movements) {
    if (movement.accountId !== account.id) continue
    balance += movement.type === 'deposit' ? movement.amount : -movement.amount
  }
  return roundMoney(balance, account.currency)
}

export function accountMovements(
  accountId: string,
  movements: SavingsMovement[],
): SavingsMovement[] {
  return movements
    .filter((m) => m.accountId === accountId)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1
      return a.createdAt < b.createdAt ? 1 : -1
    })
}

export interface SavingsTotals {
  /** Total por moneda, en su moneda nativa. */
  native: Record<CurrencyCode, number>
  /** Cantidad de cuentas por moneda. */
  counts: Record<CurrencyCode, number>
  /** Saldo por cuenta. */
  balances: Record<string, number>
  /** Total general convertido a la moneda de visualización. */
  totalDisplay: number
  /** Total general convertido a COP. */
  totalCop: number
}

export function savingsTotals(
  accounts: SavingsAccount[],
  movements: SavingsMovement[],
  displayCurrency: CurrencyCode,
  rates: ExchangeRates,
): SavingsTotals {
  const native: Record<CurrencyCode, number> = { COP: 0, USD: 0, CAD: 0 }
  const counts: Record<CurrencyCode, number> = { COP: 0, USD: 0, CAD: 0 }
  const balances: Record<string, number> = {}

  for (const account of accounts) {
    const balance = accountBalance(account, movements)
    balances[account.id] = balance
    native[account.currency] = roundMoney(
      native[account.currency] + balance,
      account.currency,
    )
    counts[account.currency] += 1
  }

  let totalCop = 0
  for (const code of CURRENCY_CODES) {
    totalCop += toCop(native[code], code, rates)
  }
  totalCop = roundMoney(totalCop, 'COP')

  return {
    native,
    counts,
    balances,
    totalCop,
    totalDisplay: roundMoney(fromCop(totalCop, displayCurrency, rates), displayCurrency),
  }
}
