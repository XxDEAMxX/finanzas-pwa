import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  createBackupFile,
  newId,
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
      savingsAccounts: [],
      savingsMovements: [],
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

describe('monedas y ahorros', () => {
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

  it('normaliza cuentas de ahorro y sus movimientos', () => {
    const settings = normalizeSettings({
      savingsAccounts: [
        { id: 'acc_usd', name: '  Ahorro USD  ', currency: 'USD', initialBalance: 100.456, createdAt: '2026-12-01T12:00:00.000Z' },
        { id: 'acc_cad', name: 'Ahorro CAD', currency: 'CAD', initialBalance: '250.5' },
        { id: 'acc_bad', name: 'Mal', currency: 'EUR', initialBalance: 10 },
        { id: 'acc_usd', name: 'Duplicada', currency: 'USD', initialBalance: 1 },
        { name: 'Sin moneda', initialBalance: 1 },
      ],
      savingsMovements: [
        { id: 'mov_1', accountId: 'acc_usd', type: 'deposit', amount: 50.255, date: '2026-12-02', note: '  Abono  ' },
        { id: 'mov_2', accountId: 'acc_cad', type: 'withdrawal', amount: 25, date: '2026-12-03' },
        { id: 'mov_3', accountId: 'acc_usd', type: 'deposit', amount: 10, date: '2026-02-31' },
        { id: 'mov_4', accountId: 'acc_inexistente', type: 'deposit', amount: 10, date: '2026-12-02' },
        { id: 'mov_5', accountId: 'acc_usd', type: 'otro', amount: 10, date: '2026-12-02' },
      ],
    })
    expect(settings.savingsAccounts).toHaveLength(2)
    expect(settings.savingsAccounts[0]).toMatchObject({ id: 'acc_usd', name: 'Ahorro USD', currency: 'USD', initialBalance: 100.46 })
    expect(settings.savingsAccounts[1]).toMatchObject({ id: 'acc_cad', name: 'Ahorro CAD', currency: 'CAD', initialBalance: 250.5 })
    expect(settings.savingsMovements).toHaveLength(2)
    expect(settings.savingsMovements[0]).toMatchObject({ id: 'mov_1', accountId: 'acc_usd', type: 'deposit', amount: 50.26, note: 'Abono' })
    expect(settings.savingsMovements[1]).toMatchObject({ id: 'mov_2', accountId: 'acc_cad', type: 'withdrawal', amount: 25 })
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
    savingsAccounts: [
      { id: 'acc_usd', name: 'Ahorro USD', currency: 'USD' as const, initialBalance: 100, createdAt: '2026-12-01T12:00:00.000Z' },
    ],
    savingsMovements: [
      { id: 'mov_1', accountId: 'acc_usd', type: 'deposit' as const, amount: 50.25, date: '2026-12-02', note: 'Abono', createdAt: '2026-12-02T12:00:00.000Z' },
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
