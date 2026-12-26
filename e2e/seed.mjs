import fs from 'node:fs/promises'
import path from 'node:path'
import { TXS } from './fixtures.mjs'

const CATEGORY_IDS = {
  'Salario': 'salario',
  'Gasolina': 'gasolina',
  'Alimentación': 'alimentacion',
  'Arriendo / Hogar': 'arriendo',
  'Uber': 'uber_viajes',
  'Ocio': 'ocio',
  'Servicios': 'servicios',
  'Peajes': 'peajes',
  'Mantenimiento': 'mantenimiento',
  'Bonos': 'bonos',
}

const PAYMENT_IDS = {
  'Transferencia': 'transferencia',
  'Efectivo': 'efectivo',
  'Tarjeta': 'tarjeta',
  'Nequi': 'nequi',
}

/**
 * Genera una copia de seguridad de ejemplo equivalente al estado que deja
 * `full-flow.mjs` (incluye el almuerzo editado a $20.000), para que las
 * pruebas de escritorio y de compartir en iOS sean independientes.
 */
export function buildSeedBackup() {
  const transactions = TXS.map((tx, index) => {
    const isUber = tx.kind === 'uber'
    const isIncome = tx.kind === 'income' || isUber
    const date = tx.date
    const stamp = `${date}T15:${String(index).padStart(2, '0')}:00.000Z`
    const amount = tx.description === 'Almuerzo' ? 20000 : tx.amount
    const record = {
      id: `seed-${String(index + 1).padStart(2, '0')}`,
      type: isIncome ? 'income' : 'expense',
      amount,
      currency: 'COP',
      date,
      category: CATEGORY_IDS[tx.category],
      description: tx.description,
      paymentMethod: PAYMENT_IDS[tx.method],
      createdAt: stamp,
      updatedAt: stamp,
    }
    if (isIncome) {
      record.source = isUber ? 'uber' : 'other'
    } else {
      record.scope = tx.scope ?? 'personal'
    }
    return record
  })

  return {
    app: 'ruta',
    kind: 'backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: {
      userName: 'Juan Pérez',
      monthlyBudget: 1200000,
      uberGoal: 1000000,
      theme: 'light',
      customCategories: [],
      exchangeRates: { usdCop: 4000, cadCop: 2900 },
      exchangeRatesUpdatedAt: null,
      exchangeRatesSource: null,
      accountTransfers: [],
      accountAdjustments: [],
      customAccounts: [],
      fixedExpenses: [],
    },
    transactions,
  }
}

export async function writeSeedBackup(filePath) {
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  const backup = buildSeedBackup()
  await fs.writeFile(filePath, JSON.stringify(backup, null, 2))
  return backup
}
