import { describe, expect, it } from 'vitest'
import type {
  AccountAdjustment,
  AccountTransfer,
  CustomAccount,
  ExchangeRates,
  Transaction,
} from '../../types'
import {
  accountBalances,
  accountForPaymentMethod,
  accountMovements,
  accountName,
  accountTotals,
  allAccounts,
  isAccountId,
  paymentMethodForAccount,
} from '../accounts'

const RATES: ExchangeRates = { usdCop: 4000, cadCop: 3000 }

const tx = (
  id: string,
  type: 'income' | 'expense',
  amount: number,
  paymentMethod: Transaction['paymentMethod'],
  currency: Transaction['currency'] = 'COP',
): Transaction => ({
  id,
  type,
  amount,
  currency,
  date: '2026-12-26',
  category: type === 'income' ? 'salario' : 'alimentacion',
  description: id,
  paymentMethod,
  source: type === 'income' ? 'other' : undefined,
  scope: type === 'expense' ? 'personal' : undefined,
  createdAt: '2026-12-26T12:00:00.000Z',
  updatedAt: '2026-12-26T12:00:00.000Z',
})

const TRANSFERS: AccountTransfer[] = [
  {
    id: 'tr_1',
    fromAccountId: 'cash',
    toAccountId: 'nu',
    amount: 50000,
    currency: 'COP',
    date: '2026-12-26',
    note: 'Paso a Nu',
    createdAt: '2026-12-26T13:00:00.000Z',
  },
]

const ADJUSTMENTS: AccountAdjustment[] = [
  {
    id: 'adj_1',
    accountId: 'cash',
    amount: 200000,
    currency: 'COP',
    date: '2026-12-26',
    note: 'Saldo inicial',
    createdAt: '2026-12-26T11:00:00.000Z',
  },
]

describe('cuentas y plataformas', () => {
  it('asigna cada método de pago a su cuenta (incluida Nu)', () => {
    expect(accountForPaymentMethod('efectivo')).toBe('cash')
    expect(accountForPaymentMethod('nu')).toBe('nu')
    expect(accountForPaymentMethod('nequi')).toBe('nequi')
    expect(accountForPaymentMethod('daviplata')).toBe('daviplata')
    expect(accountForPaymentMethod('transferencia')).toBe('banco')
    expect(accountForPaymentMethod('tarjeta')).toBe('banco')
    expect(accountForPaymentMethod('otro')).toBe('otro')
    expect(paymentMethodForAccount('nu')).toBe('nu')
    expect(paymentMethodForAccount('cash')).toBe('efectivo')
  })

  it('calcula saldos por cuenta con ingresos, gastos, transferencias y ajustes', () => {
    const txs = [
      tx('i1', 'income', 300000, 'nu'),
      tx('g1', 'expense', 40000, 'nu'),
      tx('i2', 'income', 100000, 'efectivo'),
      tx('g2', 'expense', 20000, 'efectivo'),
      tx('i3', 'income', 100, 'nu', 'USD'),
    ]
    const balances = accountBalances(txs, TRANSFERS, ADJUSTMENTS)
    // Efectivo: 200.000 ajuste + 100.000 - 20.000 - 50.000 transferencia = 230.000
    expect(balances.cash.COP).toBe(230000)
    // Nu: 300.000 - 40.000 + 50.000 = 310.000 COP; 100 USD
    expect(balances.nu.COP).toBe(310000)
    expect(balances.nu.USD).toBe(100)
    expect(balances.nequi.COP).toBe(0)
  })

  it('suma totales en físico, en cuentas y total general convertido', () => {
    const txs = [
      tx('i1', 'income', 300000, 'nu'),
      tx('i2', 'income', 100000, 'efectivo'),
      tx('i3', 'income', 100, 'nu', 'USD'),
    ]
    const balances = accountBalances(txs, TRANSFERS, ADJUSTMENTS)
    const totals = accountTotals(balances, 'COP', RATES)
    // Efectivo: 200.000 + 100.000 - 50.000 = 250.000
    expect(totals.cash.COP).toBe(250000)
    // Cuentas: Nu 300.000 + 50.000 = 350.000 COP + 100 USD (400.000 COP) = 750.000 COP
    expect(totals.accounts.COP).toBe(350000)
    expect(totals.accounts.USD).toBe(100)
    expect(totals.totalDisplay).toBe(1000000)
    expect(totals.cashDisplay).toBe(250000)
    expect(totals.accountsDisplay).toBe(750000)

    const inUsd = accountTotals(balances, 'USD', RATES)
    expect(inUsd.totalDisplay).toBe(250)
    expect(inUsd.cashDisplay).toBe(62.5)
    expect(inUsd.accountsDisplay).toBe(187.5)
  })

  it('construye la trazabilidad unificada de movimientos', () => {
    const txs = [tx('i1', 'income', 300000, 'nu'), tx('g1', 'expense', 40000, 'nu')]
    const movements = accountMovements(txs, TRANSFERS, ADJUSTMENTS)
    expect(movements).toHaveLength(4)
    const kinds = movements.map((m) => m.kind).sort()
    expect(kinds).toEqual(['adjustment', 'transaction', 'transaction', 'transfer'])
    const transfer = movements.find((m) => m.kind === 'transfer')
    expect(transfer).toMatchObject({
      accountId: 'cash',
      toAccountId: 'nu',
      amount: 50000,
      currency: 'COP',
      note: 'Paso a Nu',
    })
    const expense = movements.find((m) => m.kind === 'transaction' && m.amount < 0)
    expect(expense).toMatchObject({ accountId: 'nu', amount: -40000 })
  })
})

describe('cuentas personalizadas', () => {
  const custom: CustomAccount[] = [
    { id: 'acc_paypal', name: 'PayPal', kind: 'account', icon: 'wallet', color: '#2563EB' },
    { id: 'acc_caja', name: 'Caja fuerte', kind: 'cash', icon: 'banknote', color: '#65A30D' },
  ]

  it('incluye las cuentas propias y valida sus IDs', () => {
    expect(allAccounts(custom).map((a) => a.id)).toContain('acc_paypal')
    expect(allAccounts(custom).map((a) => a.id)).toContain('acc_caja')
    expect(isAccountId('acc_paypal', custom)).toBe(true)
    expect(isAccountId('acc_paypal')).toBe(false)
    expect(isAccountId('cash', custom)).toBe(true)
    expect(accountName('acc_paypal', custom)).toBe('PayPal')
  })

  it('suma movimientos de cuentas propias en saldos y totales', () => {
    const txs: Transaction[] = [
      { ...tx('p1', 'income', 50000, 'otro'), accountId: 'acc_paypal' },
      { ...tx('c1', 'income', 20000, 'efectivo'), accountId: 'acc_caja' },
    ]
    const balances = accountBalances(txs, [], [], custom)
    expect(balances.acc_paypal.COP).toBe(50000)
    expect(balances.acc_caja.COP).toBe(20000)
    const totals = accountTotals(balances, 'COP', RATES, custom)
    // Caja fuerte es tipo efectivo; PayPal es cuenta digital.
    expect(totals.cash.COP).toBe(20000)
    expect(totals.accounts.COP).toBe(50000)
    expect(totals.totalDisplay).toBe(70000)
    const movements = accountMovements(txs, [], [], custom)
    expect(movements.find((m) => m.id === 'tx:p1')).toMatchObject({ accountId: 'acc_paypal', amount: 50000 })
  })
})
