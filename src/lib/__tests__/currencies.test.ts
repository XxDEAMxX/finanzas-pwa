import { describe, expect, it } from 'vitest'
import type { ExchangeRates, Transaction } from '../../types'
import {
  amountToInputValue,
  conversionNote,
  convertCurrency,
  convertTransaction,
  formatAmount,
  formatCurrency,
  formatDollarAmount,
  formatRateLine,
  formatRateValue,
  formatSignedCurrency,
  parseCurrencyAmount,
  rebaseAmountValue,
  roundMoney,
  transactionsForView,
  unitRate,
} from '../currencies'

const RATES: ExchangeRates = { usdCop: 4000, cadCop: 3000 }

describe('monedas y formato', () => {
  it('formatea COP sin decimales y USD/CAD con dos decimales', () => {
    expect(formatCurrency(1234567, 'COP')).toBe('$ 1.234.567')
    expect(formatCurrency(-50000, 'COP')).toBe('-$ 50.000')
    expect(formatCurrency(1234.5, 'USD')).toBe('US$ 1.234,50')
    expect(formatCurrency(0.5, 'CAD')).toBe('CA$ 0,50')
    expect(formatCurrency(12.345, 'USD')).toBe('US$ 12,35')
    expect(formatSignedCurrency(1200, 'income', 'USD')).toBe('+US$ 1.200,00')
    expect(formatSignedCurrency(1200, 'expense', 'CAD')).toBe('-CA$ 1.200,00')
    expect(formatAmount(1234567, 'COP')).toBe('1.234.567')
    expect(formatAmount(-50000, 'COP')).toBe('-50.000')
    expect(formatAmount(1234.5, 'USD')).toBe('1.234,50')
    expect(formatAmount(0.5, 'CAD')).toBe('0,50')
    expect(formatDollarAmount(1234.5, 'USD')).toBe('$ 1.234,50')
    expect(formatDollarAmount(0.5, 'CAD')).toBe('$ 0,50')
    expect(formatDollarAmount(-50000, 'COP')).toBe('-$ 50.000')
  })

  it('redondea según la moneda', () => {
    expect(roundMoney(1234.6, 'COP')).toBe(1235)
    expect(roundMoney(12.345, 'USD')).toBe(12.35)
    expect(roundMoney(12.344, 'CAD')).toBe(12.34)
  })

  it('interpreta montos escritos en COP y en dólares', () => {
    expect(parseCurrencyAmount('1.234.567', 'COP')).toBe(1234567)
    expect(parseCurrencyAmount('1234,56', 'USD')).toBe(1234.56)
    expect(parseCurrencyAmount('12,5', 'CAD')).toBe(12.5)
    expect(parseCurrencyAmount('', 'USD')).toBe(0)
    expect(parseCurrencyAmount('abc', 'USD')).toBe(0)
    expect(amountToInputValue(1234.5, 'USD')).toBe('1234,5')
    expect(amountToInputValue(100, 'COP')).toBe('100')
    expect(rebaseAmountValue('1234,56', 'USD', 'COP')).toBe('1235')
    expect(rebaseAmountValue('100', 'COP', 'USD')).toBe('100')
  })
})

describe('conversión entre monedas', () => {
  it('convierte usando COP como moneda base', () => {
    expect(convertCurrency(100, 'USD', 'COP', RATES)).toBe(400000)
    expect(convertCurrency(400000, 'COP', 'USD', RATES)).toBe(100)
    expect(convertCurrency(3000, 'CAD', 'COP', RATES)).toBe(9000000)
    expect(convertCurrency(1, 'USD', 'CAD', RATES)).toBe(1.33)
    expect(convertCurrency(1, 'CAD', 'USD', RATES)).toBe(0.75)
    expect(convertCurrency(50, 'USD', 'USD', RATES)).toBe(50)
  })

  it('calcula la tasa unitaria y evita división por cero', () => {
    expect(unitRate('USD', 'COP', RATES)).toBe(4000)
    expect(unitRate('CAD', 'COP', RATES)).toBe(3000)
    expect(convertCurrency(100, 'USD', 'COP', { usdCop: 0, cadCop: 0 })).toBe(0)
  })

  it('muestra las tasas con precisión suficiente', () => {
    expect(formatRateLine('USD', 'COP', RATES)).toBe('1 USD = $ 4.000')
    expect(formatRateLine('USD', 'CAD', RATES)).toBe('1 USD = CA$ 1,33')
    expect(formatRateLine('COP', 'USD', RATES)).toBe('1 COP = US$ 0,00025')
    expect(formatRateValue(0.0002439024, 'USD')).toBe('US$ 0,000244')
    expect(formatRateValue(0.731707, 'USD')).toBe('US$ 0,7317')
    expect(formatRateValue(3427.8175, 'COP')).toBe('$ 3.427,82')
    expect(unitRate('COP', 'USD', RATES)).toBeCloseTo(0.00025, 8)
  })
})

describe('conversión automática para la vista', () => {
  const tx = (id: string, amount: number, currency: 'COP' | 'USD' | 'CAD'): Transaction => ({
    id,
    type: 'income',
    amount,
    currency,
    date: '2026-12-26',
    category: 'salario',
    description: '',
    paymentMethod: 'efectivo',
    source: 'other',
    createdAt: '2026-12-26T12:00:00.000Z',
    updatedAt: '2026-12-26T12:00:00.000Z',
  })
  const txs = [tx('cop', 400000, 'COP'), tx('usd', 100, 'USD'), tx('cad', 50, 'CAD')]

  it('filtra por moneda original y convierte a la moneda de visualización', () => {
    const copToCad = transactionsForView(txs, 'COP', 'CAD', RATES)
    expect(copToCad).toHaveLength(1)
    expect(copToCad[0]).toMatchObject({ id: 'cop', currency: 'CAD', amount: 133.33 })

    const usdToCop = transactionsForView(txs, 'USD', 'COP', RATES)
    expect(usdToCop[0]).toMatchObject({ id: 'usd', currency: 'COP', amount: 400000 })

    const cadToUsd = transactionsForView(txs, 'CAD', 'USD', RATES)
    expect(cadToUsd[0]).toMatchObject({ id: 'cad', currency: 'USD', amount: 37.5 })
  })

  it('con "Todas" convierte todas las divisas a la moneda elegida', () => {
    const allInUsd = transactionsForView(txs, 'ALL', 'USD', RATES)
    expect(allInUsd.map((t) => t.amount)).toEqual([100, 100, 37.5])
    expect(allInUsd.every((t) => t.currency === 'USD')).toBe(true)
  })

  it('no modifica el movimiento original si ya está en la moneda destino', () => {
    const original = tx('usd', 100, 'USD')
    expect(convertTransaction(original, 'USD', RATES)).toBe(original)
  })

  it('explica cuándo hay una conversión activa', () => {
    expect(conversionNote('COP', 'CAD')).toBe('Movimientos en COP convertidos a CAD.')
    expect(conversionNote('ALL', 'USD')).toBe('Todas las divisas convertidas a USD.')
    expect(conversionNote('USD', 'USD')).toBeNull()
  })
})
