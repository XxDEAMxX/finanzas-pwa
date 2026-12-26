import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  createBackupFile,
  newId,
  normalizeAccountAdjustments,
  normalizeAccountTransfers,
  normalizeCustomAccounts,
  normalizeFixedExpenses,
  normalizeSettings,
  normalizeTransaction,
  normalizeTransactions,
  parseBackup,
} from '../validate'
import type { Transaction } from '../../types'

const baseTx: Transaction = {
  id: 'tx-1',
  type: 'income',
  amount: 185000,
  currency: 'COP',
  date: '2026-12-23',
  category: 'uber_viajes',
  description: 'Turno de la mañana',
  paymentMethod: 'transferencia',
  accountId: 'banco',
  source: 'uber',
  createdAt: '2026-12-23T15:00:00.000Z',
  updatedAt: '2026-12-23T15:00:00.000Z',
}

describe('normalizeSettings', () => {
  it('devuelve valores por defecto ante datos inválidos', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings('texto')).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings({ userName: '  Juan Pérez  ', monthlyBudget: 0, uberGoal: -5 })).toEqual({
      userName: 'Juan Pérez',
      monthlyBudget: null,
      uberGoal: null,
      theme: 'light',
      customCategories: [],
      exchangeRates: { usdCop: 4000, cadCop: 2900 },
      exchangeRatesUpdatedAt: null,
      exchangeRatesSource: null,
      accountTransfers: [],
      accountAdjustments: [],
      customAccounts: [],
      fixedExpenses: [],
    })
  })

  it('redondea metas y limita el nombre', () => {
    const s = normalizeSettings({ userName: 'a'.repeat(50), monthlyBudget: 1200000.6, uberGoal: '800000' })
    expect(s.userName).toHaveLength(30)
    expect(s.monthlyBudget).toBe(1200001)
    expect(s.uberGoal).toBeNull()
    expect(s.theme).toBe('light')
  })

  it('conserva temas válidos y usa claro ante valores desconocidos', () => {
    expect(normalizeSettings({ theme: 'dark' }).theme).toBe('dark')
    expect(normalizeSettings({ theme: 'pink' }).theme).toBe('pink')
    expect(normalizeSettings({ theme: 'light' }).theme).toBe('light')
    expect(normalizeSettings({ theme: 'neon' }).theme).toBe('light')
    expect(normalizeSettings({ theme: 123 }).theme).toBe('light')
  })
  it('normaliza categorías personalizadas: conserva válidas y descarta inválidas o duplicadas', () => {
    const custom = normalizeSettings({
      customCategories: [
        { id: 'custom_mascotas', label: '  Mascotas  ', type: 'expense', icon: 'paw', color: '#7c3aed' },
        { id: 'custom_freelance', label: 'Freelance', type: 'income', icon: 'no-existe', color: 'rojo' },
        { id: 'custom_mascotas', label: 'Otra', type: 'expense', icon: 'tag', color: '#112233' },
        { label: 'Mascotas', type: 'expense', icon: 'tag', color: '#112233' },
        { label: '   ', type: 'expense', icon: 'tag', color: '#112233' },
        { label: 'Mal tipo', type: 'otro', icon: 'tag', color: '#112233' },
        'no-es-objeto',
      ],
    }).customCategories
    expect(custom).toEqual([
      { id: 'custom_mascotas', label: 'Mascotas', type: 'expense', icon: 'paw', color: '#7c3aed' },
      { id: 'custom_freelance', label: 'Freelance', type: 'income', icon: 'tag', color: '#64748B' },
    ])
  })
})

describe('monedas y tasas', () => {
  it('normaliza tasas de cambio y descarta valores inválidos', () => {
    expect(normalizeSettings({ exchangeRates: { usdCop: '4150.5', cadCop: 0 } }).exchangeRates).toEqual({
      usdCop: 4150.5,
      cadCop: 2900,
    })
    expect(normalizeSettings({ exchangeRates: { usdCop: -1, cadCop: 'x' } }).exchangeRates).toEqual({
      usdCop: 4000,
      cadCop: 2900,
    })
  })

  it('conserva la fecha y la fuente de las tasas, y descarta valores inválidos', () => {
    const auto = normalizeSettings({
      exchangeRates: { usdCop: 3427.81749, cadCop: 2388.952728 },
      exchangeRatesUpdatedAt: '2026-12-26T00:02:31.000Z',
      exchangeRatesSource: '  open.er-api.com  ',
    })
    expect(auto.exchangeRates).toEqual({ usdCop: 3427.8175, cadCop: 2388.9527 })
    expect(auto.exchangeRatesUpdatedAt).toBe('2026-12-26T00:02:31.000Z')
    expect(auto.exchangeRatesSource).toBe('open.er-api.com')

    const invalid = normalizeSettings({
      exchangeRatesUpdatedAt: 'no-es-fecha',
      exchangeRatesSource: '   ',
    })
    expect(invalid.exchangeRatesUpdatedAt).toBeNull()
    expect(invalid.exchangeRatesSource).toBeNull()
  })

  it('ignora los datos del antiguo módulo de Ahorros en copias viejas', () => {
    const settings = normalizeSettings({
      savingsAccounts: [
        { id: 'acc_usd', name: 'Ahorro USD', currency: 'USD', initialBalance: 100, createdAt: '2026-12-01T12:00:00.000Z' },
      ],
      savingsMovements: [
        { id: 'mov_1', accountId: 'acc_usd', type: 'deposit', amount: 25, date: '2026-12-02', note: '', createdAt: '2026-12-02T12:00:00.000Z' },
      ],
    })
    expect('savingsAccounts' in settings).toBe(false)
    expect('savingsMovements' in settings).toBe(false)
  })

  it('normaliza la moneda de los movimientos y admite centavos en USD/CAD', () => {
    const usd = normalizeTransaction({ ...baseTx, currency: 'USD', amount: 12.345 })
    expect(usd).toMatchObject({ currency: 'USD', amount: 12.35 })
    const cad = normalizeTransaction({ ...baseTx, currency: 'CAD', amount: '99.99' })
    expect(cad).toMatchObject({ currency: 'CAD', amount: 99.99 })
    const unknown = normalizeTransaction({ ...baseTx, currency: 'EUR' })
    expect(unknown).toMatchObject({ currency: 'COP' })
    expect(normalizeTransaction({ ...baseTx, currency: 'USD', amount: 0.001 })).toBeNull()
  })
})

describe('gastos fijos mensuales', () => {
  it('normaliza gastos fijos válidos y descarta inválidos o duplicados', () => {
    const customCategories = [
      { id: 'custom_mascotas', label: 'Mascotas', type: 'expense' as const, icon: 'paw', color: '#7C3AED' },
    ]
    const fixed = normalizeFixedExpenses(
      [
        { id: 'fx_1', categoryId: 'arriendo', amount: 450000.4 },
        { id: 'fx_2', categoryId: 'servicios', amount: '80000' },
        { id: 'fx_3', categoryId: 'custom_mascotas', amount: 50000 },
        { id: 'fx_4', categoryId: 'arriendo', amount: 100000 },
        { id: 'fx_5', categoryId: 'salario', amount: 100000 },
        { id: 'fx_6', categoryId: 'transporte', amount: 0 },
        { id: 'mal', categoryId: 'transporte', amount: 100000 },
        { categoryId: 'transporte', amount: 120000 },
      ],
      customCategories,
    )
    expect(fixed).toHaveLength(4)
    expect(fixed[0]).toEqual({ id: 'fx_1', categoryId: 'arriendo', amount: 450000 })
    expect(fixed[1]).toEqual({ id: 'fx_2', categoryId: 'servicios', amount: 80000 })
    expect(fixed[2]).toEqual({ id: 'fx_3', categoryId: 'custom_mascotas', amount: 50000 })
    expect(fixed[3]).toMatchObject({ categoryId: 'transporte', amount: 120000 })
    expect(fixed[3].id).toMatch(/^fx_/)
  })

  it('normaliza los gastos fijos dentro de Settings', () => {
    const settings = normalizeSettings({
      fixedExpenses: [
        { id: 'fx_1', categoryId: 'arriendo', amount: 450000 },
        { id: 'fx_2', categoryId: 'no_existe', amount: 1000 },
      ],
    })
    expect(settings.fixedExpenses).toEqual([{ id: 'fx_1', categoryId: 'arriendo', amount: 450000 }])
  })
})

describe('cuentas personalizadas', () => {
  it('normaliza cuentas propias y descarta inválidas o duplicadas', () => {
    const accounts = normalizeCustomAccounts([
      { id: 'acc_bancolombia', name: '  Bancolombia  ', kind: 'account', icon: 'landmark', color: '#2563EB' },
      { name: 'PayPal', kind: 'account', icon: 'no-existe', color: 'rojo' },
      { id: 'acc_bancolombia', name: 'Otra', kind: 'account', icon: 'wallet', color: '#112233' },
      { name: 'bancolombia', kind: 'account', icon: 'wallet', color: '#112233' },
      { name: 'Efectivo', kind: 'cash', icon: 'banknote', color: '#65A30D' },
      { name: 'Nu', kind: 'account', icon: 'smartphone', color: '#820AD1' },
      { name: '   ', kind: 'account', icon: 'wallet', color: '#112233' },
      { name: 'Mal id', id: 'otro', kind: 'account', icon: 'wallet', color: '#112233' },
      'no-es-objeto',
    ])
    expect(accounts).toHaveLength(2)
    expect(accounts[0]).toEqual({
      id: 'acc_bancolombia',
      name: 'Bancolombia',
      kind: 'account',
      icon: 'landmark',
      color: '#2563EB',
    })
    expect(accounts[1]).toMatchObject({
      name: 'PayPal',
      kind: 'account',
      icon: 'wallet',
      color: '#2563EB',
    })
    expect(accounts[1].id).toMatch(/^acc_/)
  })

  it('conserva el accountId de una cuenta personalizada en los movimientos', () => {
    const customAccounts = [
      { id: 'acc_paypal', name: 'PayPal', kind: 'account' as const, icon: 'wallet', color: '#2563EB' },
    ]
    const tx = normalizeTransaction(
      { ...baseTx, paymentMethod: 'otro', accountId: 'acc_paypal' },
      new Set(),
      [],
      customAccounts,
    )
    expect(tx).toMatchObject({ accountId: 'acc_paypal', paymentMethod: 'otro' })
    const fallback = normalizeTransaction(
      { ...baseTx, paymentMethod: 'efectivo', accountId: 'acc_inexistente' },
      new Set(),
      [],
      customAccounts,
    )
    expect(fallback).toMatchObject({ accountId: 'cash', paymentMethod: 'efectivo' })
  })
})

describe('cuentas y transferencias', () => {
  it('normaliza transferencias entre cuentas y descarta inválidas', () => {
    const transfers = normalizeAccountTransfers([
      { id: 'tr_1', fromAccountId: 'cash', toAccountId: 'nu', amount: 50000.4, currency: 'COP', date: '2026-12-03', note: '  Paso a Nu  ' },
      { id: 'tr_2', fromAccountId: 'nu', toAccountId: 'nu', amount: 100, currency: 'COP', date: '2026-12-03' },
      { id: 'tr_3', fromAccountId: 'cash', toAccountId: 'inventada', amount: 100, currency: 'COP', date: '2026-12-03' },
      { id: 'tr_4', fromAccountId: 'cash', toAccountId: 'nu', amount: 0, currency: 'COP', date: '2026-12-03' },
      { id: 'tr_5', fromAccountId: 'cash', toAccountId: 'nu', amount: 10, currency: 'EUR', date: '2026-12-03' },
      { id: 'tr_6', fromAccountId: 'cash', toAccountId: 'nu', amount: 10, currency: 'COP', date: '2026-02-31' },
      { id: 'mal', fromAccountId: 'cash', toAccountId: 'nu', amount: 10, currency: 'COP', date: '2026-12-03' },
    ])
    expect(transfers).toHaveLength(1)
    expect(transfers[0]).toMatchObject({
      id: 'tr_1',
      fromAccountId: 'cash',
      toAccountId: 'nu',
      amount: 50000,
      currency: 'COP',
      note: 'Paso a Nu',
    })
  })

  it('normaliza ajustes de saldo positivos y negativos', () => {
    const adjustments = normalizeAccountAdjustments([
      { id: 'adj_1', accountId: 'cash', amount: 200000, currency: 'COP', date: '2026-12-01', note: 'Saldo inicial' },
      { id: 'adj_2', accountId: 'nu', amount: -1500.5, currency: 'USD', date: '2026-12-02' },
      { id: 'adj_3', accountId: 'nu', amount: 0, currency: 'COP', date: '2026-12-02' },
      { id: 'adj_4', accountId: 'inventada', amount: 10, currency: 'COP', date: '2026-12-02' },
      { id: 'adj_5', accountId: 'nu', amount: 10, currency: 'COP', date: '2026-02-31' },
    ])
    expect(adjustments).toHaveLength(2)
    expect(adjustments[0]).toMatchObject({ id: 'adj_1', accountId: 'cash', amount: 200000, currency: 'COP' })
    expect(adjustments[1]).toMatchObject({ id: 'adj_2', accountId: 'nu', amount: -1500.5, currency: 'USD' })
  })

  it('acepta Nu como método de pago/cuenta', () => {
    const tx = normalizeTransaction({ ...baseTx, paymentMethod: 'nu' })
    expect(tx).toMatchObject({ paymentMethod: 'nu' })
  })
})

describe('normalizeTransaction', () => {
  it('conserva un movimiento válido', () => {
    expect(normalizeTransaction(baseTx)).toEqual(baseTx)
  })

  it('rechaza registros sin tipo, monto o fecha válidos', () => {
    expect(normalizeTransaction(null)).toBeNull()
    expect(normalizeTransaction({ ...baseTx, type: 'otro' })).toBeNull()
    expect(normalizeTransaction({ ...baseTx, amount: 0 })).toBeNull()
    expect(normalizeTransaction({ ...baseTx, amount: -500 })).toBeNull()
    expect(normalizeTransaction({ ...baseTx, amount: 'abc' })).toBeNull()
    expect(normalizeTransaction({ ...baseTx, date: '2026-02-31' })).toBeNull()
  })

  it('sanea campos de un gasto de trabajo', () => {
    const result = normalizeTransaction({
      type: 'expense',
      amount: '45000.4',
      date: '2026-12-23',
      category: 'gasolina',
      scope: 'work',
      paymentMethod: 'inventado',
      description: '  Tanqueada  ',
      trips: 10,
      hours: 5,
    })
    expect(result).not.toBeNull()
    expect(result).toMatchObject({
      type: 'expense',
      amount: 45000,
      category: 'gasolina',
      scope: 'work',
      paymentMethod: 'otro',
      description: 'Tanqueada',
    })
    expect(result?.trips).toBeUndefined()
    expect(result?.hours).toBeUndefined()
    expect(result?.source).toBeUndefined()
    expect(result?.id).toBeTruthy()
    expect(result?.createdAt).toBeTruthy()
  })

  it('la categoría válida define origen/ámbito y migra categorías antiguas', () => {
    const salario = normalizeTransaction({ type: 'income', amount: 50000, date: '2026-12-01', category: 'salario' })
    expect(salario).toMatchObject({ source: 'other', category: 'salario' })

    const unknownOther = normalizeTransaction({ type: 'income', amount: 50000, date: '2026-12-01', category: 'no_existe' })
    expect(unknownOther).toMatchObject({ source: 'other', category: 'otros_ingresos' })

    const unknownUber = normalizeTransaction({ type: 'income', amount: 50000, date: '2026-12-01', source: 'uber', category: 'no_existe', trips: 5 })
    expect(unknownUber).toMatchObject({ source: 'uber', category: 'uber_viajes' })
    expect(unknownUber?.trips).toBeUndefined()
    expect(unknownUber?.hours).toBeUndefined()

    // Aunque el origen venga mal, la categoría Uber manda.
    const uber = normalizeTransaction({ type: 'income', amount: 50000, date: '2026-12-01', source: 'other', category: 'uber_viajes' })
    expect(uber).toMatchObject({ source: 'uber', category: 'uber_viajes' })

    // Categorías de versiones anteriores (bonos/propinas de Uber) pasan a generales.
    const legacy = normalizeTransaction({
      type: 'income', amount: 30000, date: '2026-12-20', source: 'uber', category: 'uber_bonos', trips: 10, hours: 5,
    })
    expect(legacy).toMatchObject({ source: 'other', category: 'bonos' })
    expect(legacy?.trips).toBeUndefined()
    expect(legacy?.hours).toBeUndefined()

    const work = normalizeTransaction({ type: 'expense', amount: 50000, date: '2026-12-01', category: 'alimentacion', scope: 'work' })
    expect(work).toMatchObject({ scope: 'personal', category: 'alimentacion' })

    const unknownWork = normalizeTransaction({ type: 'expense', amount: 50000, date: '2026-12-01', category: 'no_existe', scope: 'work' })
    expect(unknownWork).toMatchObject({ scope: 'work', category: 'otros_trabajo' })
  })

  it('ignora viajes y horas de versiones anteriores: cada ingreso Uber es un viaje', () => {
    const result = normalizeTransaction({ ...baseTx, trips: '1200', hours: '30' })
    expect(result).toEqual(baseTx)
    expect(result && 'trips' in result).toBe(false)
    expect(result && 'hours' in result).toBe(false)

    const other = normalizeTransaction({ ...baseTx, source: 'other', category: 'salario', trips: 10, hours: 5 })
    expect(other).toMatchObject({ source: 'other', category: 'salario' })
    expect(other?.trips).toBeUndefined()
    expect(other?.hours).toBeUndefined()
  })

  it('genera IDs únicos si hay duplicados', () => {
    const { transactions } = normalizeTransactions([baseTx, { ...baseTx }, { ...baseTx }])
    expect(transactions).toHaveLength(3)
    expect(new Set(transactions.map((t) => t.id)).size).toBe(3)
    const a = newId()
    const b = newId()
    expect(a).not.toBe(b)
  })
})

describe('copias de seguridad', () => {
  const settings = {
    userName: 'Juan',
    monthlyBudget: 1200000,
    uberGoal: 1000000,
    theme: 'pink' as const,
    customCategories: [
      { id: 'custom_mascotas', label: 'Mascotas', type: 'expense' as const, icon: 'paw', color: '#7C3AED' },
    ],
    exchangeRates: { usdCop: 4100, cadCop: 3000 },
    exchangeRatesUpdatedAt: '2026-12-26T12:00:00.000Z',
    exchangeRatesSource: 'open.er-api.com',
    accountTransfers: [
      { id: 'tr_1', fromAccountId: 'cash' as const, toAccountId: 'nu' as const, amount: 50000, currency: 'COP' as const, date: '2026-12-03', note: 'Paso a Nu', createdAt: '2026-12-03T12:00:00.000Z' },
    ],
    accountAdjustments: [
      { id: 'adj_1', accountId: 'cash' as const, amount: 200000, currency: 'COP' as const, date: '2026-12-01', note: 'Saldo inicial', createdAt: '2026-12-01T12:00:00.000Z' },
    ],
    customAccounts: [],
    fixedExpenses: [
      { id: 'fx_1', categoryId: 'arriendo', amount: 450000 },
    ],
  }

  it('crea y lee una copia válida', () => {
    const backup = createBackupFile([baseTx], settings)
    expect(backup).toMatchObject({ app: 'ruta', kind: 'backup', version: 1 })
    const parsed = parseBackup(JSON.stringify(backup))
    expect(parsed.transactions).toEqual([baseTx])
    expect(parsed.settings).toEqual(settings)
    expect(parsed.skipped).toBe(0)
  })

  it('acepta un arreglo simple de movimientos', () => {
    const parsed = parseBackup(JSON.stringify([baseTx]))
    expect(parsed.transactions).toHaveLength(1)
    expect(parsed.settings).toEqual(DEFAULT_SETTINGS)
  })

  it('lanza errores claros con archivos inválidos', () => {
    expect(() => parseBackup('no-es-json')).toThrow(/no es una copia/i)
    expect(() => parseBackup('{"app":"otra","transactions":[]}')).toThrow(/no fue creado por Ruta/i)
    expect(() => parseBackup('{"hola":"mundo"}')).toThrow(/no contiene una lista/i)
    expect(() => parseBackup('[{"type":"income","amount":0,"date":"2026-12-23"}]')).toThrow(/Ningún movimiento/i)
  })

  it('omite registros inválidos e informa cuántos', () => {
    const backup = createBackupFile([baseTx, { ...baseTx, id: 'tx-2' }], settings)
    const raw = JSON.parse(JSON.stringify(backup))
    raw.transactions.push({ type: 'expense', amount: -10, date: '2026-12-23' })
    raw.transactions.push({ foo: 'bar' })
    const parsed = parseBackup(JSON.stringify(raw))
    expect(parsed.transactions).toHaveLength(2)
    expect(parsed.skipped).toBe(2)
    expect(parsed.settings).toEqual(settings)
  })

  it('conserva categorías personalizadas y sus movimientos en la copia', () => {
    const customTx = { ...baseTx, id: 'tx-custom', type: 'expense' as const, category: 'custom_mascotas', source: undefined, scope: 'personal' as const }
    const backup = createBackupFile([baseTx, customTx], settings)
    const parsed = parseBackup(JSON.stringify(backup))
    expect(parsed.settings.customCategories).toHaveLength(1)
    expect(parsed.transactions[1]).toMatchObject({ category: 'custom_mascotas', type: 'expense', scope: 'personal' })
    expect(parsed.skipped).toBe(0)
  })

  it('sin la categoría personalizada en la copia, el movimiento cae en Otros', () => {
    const customTx = { ...baseTx, id: 'tx-custom', type: 'expense', category: 'custom_mascotas', scope: 'work' }
    const raw = { app: 'ruta', settings: { ...settings, customCategories: [] }, transactions: [customTx] }
    const parsed = parseBackup(JSON.stringify(raw))
    expect(parsed.transactions[0]).toMatchObject({ category: 'otros_trabajo', scope: 'work' })
  })

  it('permite una copia vacía explícita', () => {
    const backup = createBackupFile([], settings)
    const parsed = parseBackup(JSON.stringify(backup))
    expect(parsed.transactions).toEqual([])
    expect(parsed.settings).toEqual(settings)
  })
})
