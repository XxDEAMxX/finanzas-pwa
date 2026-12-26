import { openDB, type IDBPDatabase } from 'idb'
import type { BackupFile, Settings, Transaction } from '../types'
import { isValidMonthKey, toDateKey } from './dates'
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  normalizeTransactions,
} from './validate'

const DB_NAME = 'ruta-finanzas'
const DB_VERSION = 1
const STORE = 'transactions'
const SETTINGS_KEY = 'ruta:settings:v1'
const BACKUP_KEY = 'ruta:backup:v1'

interface LocalBackup {
  app: 'ruta'
  kind: 'local-backup'
  version: 1
  savedAt: string
  settings: Settings
  transactions: Transaction[]
}

export interface LoadResult {
  transactions: Transaction[]
  settings: Settings
  idbOk: boolean
  localOk: boolean
  recovered: boolean
}

export interface SaveResult {
  idbOk: boolean
  localOk: boolean
}

let dbPromise: Promise<IDBPDatabase> | null = null

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' })
          store.createIndex('by-date', 'date')
        }
      },
    }).catch((error) => {
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    // almacenamiento bloqueado
  }
  return null
}

function readSettingsRaw(): Settings | null {
  const ls = getLocalStorage()
  if (!ls) return null
  try {
    const raw = ls.getItem(SETTINGS_KEY)
    if (!raw) return null
    return normalizeSettings(JSON.parse(raw))
  } catch {
    return null
  }
}

export function loadSettings(): Settings {
  return readSettingsRaw() ?? { ...DEFAULT_SETTINGS }
}

function readBackup(): { transactions: Transaction[]; settings: Settings } | null {
  const ls = getLocalStorage()
  if (!ls) return null
  try {
    const raw = ls.getItem(BACKUP_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<LocalBackup> | null
    if (!parsed || !Array.isArray(parsed.transactions)) return null
    const settings = normalizeSettings(parsed.settings)
    const { transactions } = normalizeTransactions(
      parsed.transactions,
      settings.customCategories,
      settings.customAccounts,
    )
    return { transactions, settings }
  } catch {
    return null
  }
}

/** Escribe la copia espejo en localStorage. Devuelve true si todo se guardó. */
function writeLocalBackup(transactions: Transaction[], settings: Settings): boolean {
  const ls = getLocalStorage()
  if (!ls) return false
  let ok = true
  try {
    ls.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)))
  } catch {
    ok = false
  }
  try {
    const backup: LocalBackup = {
      app: 'ruta',
      kind: 'local-backup',
      version: 1,
      savedAt: new Date().toISOString(),
      settings: normalizeSettings(settings),
      transactions,
    }
    ls.setItem(BACKUP_KEY, JSON.stringify(backup))
  } catch {
    ok = false
  }
  return ok
}

async function writeIdb(transactions: Transaction[]): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(STORE, 'readwrite')
  await tx.store.clear()
  await Promise.all(transactions.map((item) => tx.store.put(item)))
  await tx.done
}

/**
 * Carga los datos locales. IndexedDB es la fuente principal y localStorage
 * actúa como espejo de recuperación si IndexedDB está vacío o no disponible.
 */
export async function loadSnapshot(): Promise<LoadResult> {
  const rawSettings = readSettingsRaw()
  const backup = readBackup()
  const backupSettings = backup?.settings ?? null
  const settings = rawSettings ?? backupSettings ?? { ...DEFAULT_SETTINGS, customCategories: [] }

  let idbTxs: Transaction[] | null = null
  let idbOk = false
  try {
    const db = await getDB()
    const raw = (await db.getAll(STORE)) as unknown[]
    idbTxs = normalizeTransactions(raw, settings.customCategories, settings.customAccounts).transactions
    idbOk = true
  } catch (error) {
    console.warn('IndexedDB no disponible; se usará la copia local.', error)
  }

  if (idbOk && idbTxs && (idbTxs.length > 0 || !backup || backup.transactions.length === 0)) {
    // IndexedDB manda; refrescamos el espejo local.
    const localOk = writeLocalBackup(idbTxs, settings)
    return { transactions: idbTxs, settings, idbOk: true, localOk, recovered: false }
  }

  if (backup && backup.transactions.length > 0) {
    let restoredIdb = false
    if (idbOk) {
      try {
        await writeIdb(backup.transactions)
        restoredIdb = true
      } catch (error) {
        console.warn('No se pudo restaurar IndexedDB.', error)
      }
    }
    const localOk = writeLocalBackup(backup.transactions, settings)
    return {
      transactions: backup.transactions,
      settings,
      idbOk: idbOk && restoredIdb ? true : idbOk,
      localOk,
      recovered: true,
    }
  }

  const transactions = idbTxs ?? []
  const localOk = writeLocalBackup(transactions, settings)
  return { transactions, settings, idbOk, localOk, recovered: false }
}

/** Guarda una instantánea completa en IndexedDB y en el espejo local. */
export async function saveSnapshot(
  transactions: Transaction[],
  settings: Settings,
): Promise<SaveResult> {
  let idbOk = false
  try {
    await writeIdb(transactions)
    idbOk = true
  } catch (error) {
    console.warn('No se pudo guardar en IndexedDB.', error)
  }
  const localOk = writeLocalBackup(transactions, settings)
  return { idbOk, localOk }
}

export async function getPersisted(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      return await navigator.storage.persisted()
    }
  } catch {
    // API no disponible
  }
  return false
}

/** Solicita almacenamiento persistente para reducir el riesgo de borrado automático. */
export async function requestPersistent(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
    if (navigator.storage.persisted && (await navigator.storage.persisted())) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export function makeBackupJson(
  transactions: Transaction[],
  settings: Settings,
): { text: string; filename: string } {
  const payload: BackupFile = {
    app: 'ruta',
    kind: 'backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: normalizeSettings(settings),
    transactions,
  }
  return {
    text: JSON.stringify(payload, null, 2),
    filename: `Ruta_Respaldo_${toDateKey()}.json`,
  }
}

export function isValidStoredMonth(value: unknown): value is string {
  return isValidMonthKey(value)
}

/** Solo para pruebas: cierra la conexión y permite reabrir la base. */
export async function __resetStorageForTests(): Promise<void> {
  if (dbPromise) {
    try {
      const db = await dbPromise
      db.close()
    } catch {
      // ignorar
    }
  }
  dbPromise = null
}

export const STORAGE_KEYS = { SETTINGS_KEY, BACKUP_KEY, DB_NAME } as const
