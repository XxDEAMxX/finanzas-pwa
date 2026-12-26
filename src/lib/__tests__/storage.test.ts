import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Settings, Transaction } from '../../types'
import {
  STORAGE_KEYS,
  __resetStorageForTests,
  loadSnapshot,
  makeBackupJson,
  saveSnapshot,
} from '../storage'

class MemoryStorage implements Storage {
  private map = new Map<string, string>()
  get length() {
    return this.map.size
  }
  clear() {
    this.map.clear()
  }
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) as string) : null
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null
  }
  removeItem(key: string) {
    this.map.delete(key)
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value))
  }
}

const memory = new MemoryStorage()
Object.defineProperty(globalThis, 'localStorage', { value: memory, configurable: true })

const TX_A: Transaction = {
  id: 'a',
  type: 'income',
  amount: 185000,
  currency: 'COP',
  date: '2026-12-23',
  category: 'uber_viajes',
  description: 'Turno',
  paymentMethod: 'transferencia',
  accountId: 'banco',
  source: 'uber',
  createdAt: '2026-12-23T15:00:00.000Z',
  updatedAt: '2026-12-23T15:00:00.000Z',
}

const TX_B: Transaction = {
  id: 'b',
  type: 'expense',
  amount: 45000,
  currency: 'COP',
  date: '2026-12-23',
  category: 'gasolina',
  description: 'Tanqueada',
  paymentMethod: 'efectivo',
  accountId: 'cash',
  scope: 'work',
  createdAt: '2026-12-23T15:05:00.000Z',
  updatedAt: '2026-12-23T15:05:00.000Z',
}

const SETTINGS: Settings = {
  userName: 'Juan',
  monthlyBudget: 1200000,
  uberGoal: 1000000,
  theme: 'dark',
  customCategories: [
    { id: 'custom_mascotas', label: 'Mascotas', type: 'expense', icon: 'paw', color: '#7C3AED' },
  ],
  exchangeRates: { usdCop: 4050, cadCop: 2950 },
  exchangeRatesUpdatedAt: '2026-12-26T12:00:00.000Z',
  exchangeRatesSource: 'open.er-api.com',
  accountTransfers: [
    { id: 'tr_1', fromAccountId: 'cash', toAccountId: 'nu', amount: 50000, currency: 'COP', date: '2026-12-03', note: 'Paso a Nu', createdAt: '2026-12-03T12:00:00.000Z' },
  ],
  accountAdjustments: [
    { id: 'adj_1', accountId: 'cash', amount: 200000, currency: 'COP', date: '2026-12-01', note: 'Saldo inicial', createdAt: '2026-12-01T12:00:00.000Z' },
  ],
  customAccounts: [],
  fixedExpenses: [],
}

function deleteDb(): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(STORAGE_KEYS.DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => resolve()
    req.onblocked = () => resolve()
  })
}

async function clearIdbTransactions(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(STORAGE_KEYS.DB_NAME)
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction('transactions', 'readwrite')
      tx.objectStore('transactions').clear()
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => reject(tx.error)
    }
  })
}

beforeEach(async () => {
  await __resetStorageForTests()
  await deleteDb()
  memory.clear()
})

describe('almacenamiento local', () => {
  it('guarda y carga movimientos y preferencias', async () => {
    const save = await saveSnapshot([TX_A, TX_B], SETTINGS)
    expect(save).toEqual({ idbOk: true, localOk: true })

    const loaded = await loadSnapshot()
    expect(loaded.transactions).toEqual([TX_A, TX_B])
    expect(loaded.settings).toEqual(SETTINGS)
    expect(loaded.idbOk).toBe(true)
    expect(loaded.localOk).toBe(true)
    expect(loaded.recovered).toBe(false)

    const mirror = JSON.parse(memory.getItem(STORAGE_KEYS.BACKUP_KEY) as string)
    expect(mirror.transactions).toHaveLength(2)
    expect(mirror.settings).toEqual(SETTINGS)
  })

  it('recupera desde la copia local si IndexedDB está vacío', async () => {
    await saveSnapshot([TX_A, TX_B], SETTINGS)
    // Simula que IndexedDB se vació pero localStorage sobrevivió.
    await __resetStorageForTests()
    await clearIdbTransactions()

    const recovered = await loadSnapshot()
    expect(recovered.recovered).toBe(true)
    expect(recovered.transactions).toEqual([TX_A, TX_B])
    expect(recovered.settings).toEqual(SETTINGS)

    // Al recuperar, vuelve a escribir IndexedDB: la siguiente carga ya es normal.
    const next = await loadSnapshot()
    expect(next.recovered).toBe(false)
    expect(next.transactions).toEqual([TX_A, TX_B])
  })

  it('usa las preferencias del respaldo si faltan en localStorage', async () => {
    await saveSnapshot([TX_A], SETTINGS)
    memory.removeItem(STORAGE_KEYS.SETTINGS_KEY)
    await __resetStorageForTests()
    await clearIdbTransactions()

    const loaded = await loadSnapshot()
    expect(loaded.recovered).toBe(true)
    expect(loaded.settings).toEqual(SETTINGS)
  })

  it('ignora un espejo local corrupto', async () => {
    memory.setItem(STORAGE_KEYS.BACKUP_KEY, '{no-es-json')
    memory.setItem(STORAGE_KEYS.SETTINGS_KEY, '{tampoco')
    const loaded = await loadSnapshot()
    expect(loaded.transactions).toEqual([])
    expect(loaded.settings).toEqual({
      userName: '',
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
    expect(loaded.recovered).toBe(false)
  })

  it('guarda una lista vacía al borrar todo', async () => {
    await saveSnapshot([TX_A], SETTINGS)
    await saveSnapshot([], {
      userName: '',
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
    await __resetStorageForTests()
    const loaded = await loadSnapshot()
    // No debe "recuperar" movimientos antiguos: la copia local también quedó vacía.
    expect(loaded.transactions).toEqual([])
    expect(loaded.recovered).toBe(false)
    expect(loaded.settings.userName).toBe('')
  })

  it('genera el JSON de respaldo con el formato esperado', () => {
    const { text, filename } = makeBackupJson([TX_A, TX_B], SETTINGS)
    expect(filename).toMatch(/^Ruta_Respaldo_\d{4}-\d{2}-\d{2}\.json$/)
    const parsed = JSON.parse(text)
    expect(parsed).toMatchObject({
      app: 'ruta',
      kind: 'backup',
      version: 1,
      settings: SETTINGS,
    })
    expect(parsed.transactions).toHaveLength(2)
    expect(parsed.exportedAt).toBeTruthy()
  })
})
