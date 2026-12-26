import { useCallback, useEffect, useRef, useState } from 'react'
import { FileUp as FileUpIcon, Trash2 as TrashIcon, User, WifiOff } from 'lucide-react'
import type {
  AccountAdjustment,
  AccountTransfer,
  CurrencyCode,
  CurrencyFilter,
  CustomAccount,
  CustomCategory,
  FixedExpense,
  ExchangeRates,
  QuickAddKind,
  Settings,
  StorageInfo,
  Tab,
  ThemeName,
  ToastAction,
  ToastMessage,
  Transaction,
  TxFormSeed,
} from './types'
import { currentMonthKey, monthKeyOf } from './lib/dates'
import {
  canShareFile,
  createObjectUrl,
  downloadBlob,
  isIOS,
  isOnline,
  makeFile,
  readFileText,
  shareFile,
} from './lib/delivery'
import { normalizeCurrency } from './lib/currencies'
import { createExcelFile } from './lib/excel'
import { fetchExchangeRates } from './lib/rates'
import { formatNumber, initials, pluralize } from './lib/format'
import {
  getPersisted,
  loadSnapshot,
  makeBackupJson,
  requestPersistent,
  saveSnapshot,
} from './lib/storage'
import {
  DEFAULT_SETTINGS,
  newId,
  parseBackup,
  type ParsedBackup,
} from './lib/validate'
import { BrandMark } from './components/Brand'
import { ConfirmDialog } from './components/ConfirmDialog'
import {
  ExportReadySheet,
  type ExcelFilePayload,
} from './components/ExportReadySheet'
import { MonthPicker } from './components/MonthNav'
import { BottomNav, Sidebar } from './components/Navigation'
import { QuickAddSheet } from './components/QuickAddSheet'
import { Toast } from './components/Toast'
import { TransactionSheet } from './components/TransactionSheet'
import { AccountsScreen } from './screens/AccountsScreen'
import { Dashboard } from './screens/Dashboard'
import { Insights } from './screens/Insights'
import { Movements } from './screens/Movements'
import { SettingsScreen } from './screens/SettingsScreen'

interface TxFormState {
  initial?: Transaction
  seed?: TxFormSeed
  formKey: number
}

const CURRENCY_STORAGE_KEY = 'ruta.currency.v1'
const DISPLAY_CURRENCY_STORAGE_KEY = 'ruta.displayCurrency.v1'

function readStoredFilterCurrency(): CurrencyFilter {
  try {
    const raw = window.localStorage.getItem(CURRENCY_STORAGE_KEY)
    return raw === 'ALL' ? 'ALL' : normalizeCurrency(raw)
  } catch {
    return 'COP'
  }
}

function storeFilterCurrency(currency: CurrencyFilter): void {
  try {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, currency)
  } catch {
    // sin almacenamiento: se mantiene en memoria
  }
}

function readStoredDisplayCurrency(): CurrencyCode {
  try {
    return normalizeCurrency(window.localStorage.getItem(DISPLAY_CURRENCY_STORAGE_KEY))
  } catch {
    return 'COP'
  }
}

function storeDisplayCurrency(currency: CurrencyCode): void {
  try {
    window.localStorage.setItem(DISPLAY_CURRENCY_STORAGE_KEY, currency)
  } catch {
    // sin almacenamiento: se mantiene en memoria
  }
}

const THEME_META_COLOR: Record<ThemeName, string> = {
  light: '#14201B',
  dark: '#0C1210',
  pink: '#FF5F9E',
}

function seedForKind(kind: QuickAddKind): TxFormSeed {
  if (kind === 'uber') {
    return {
      type: 'income',
      source: 'uber',
      category: 'uber_viajes',
      paymentMethod: 'transferencia',
    }
  }
  if (kind === 'income') {
    return {
      type: 'income',
      source: 'other',
      category: 'otros_ingresos',
      paymentMethod: 'efectivo',
    }
  }
  return {
    type: 'expense',
    scope: 'personal',
    category: 'alimentacion',
    paymentMethod: 'efectivo',
  }
}

export default function App() {
  const [loaded, setLoaded] = useState(false)
  const [tab, setTab] = useState<Tab>('home')
  const [month, setMonth] = useState(currentMonthKey())
  const [filterCurrency, setFilterCurrency] = useState<CurrencyFilter>(() =>
    readStoredFilterCurrency(),
  )
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(() =>
    readStoredDisplayCurrency(),
  )
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [settings, setSettings] = useState<Settings>({ ...DEFAULT_SETTINGS })
  const [storage, setStorage] = useState<StorageInfo>({
    idbOk: true,
    localOk: true,
    persisted: false,
    recovered: false,
  })
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [txForm, setTxForm] = useState<TxFormState | null>(null)
  const [monthPickerOpen, setMonthPickerOpen] = useState(false)
  const [pendingImport, setPendingImport] = useState<ParsedBackup | null>(null)
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [excelReady, setExcelReady] = useState<ExcelFilePayload | null>(null)
  const [excelUrl, setExcelUrl] = useState<string | null>(null)
  const [shareSupported, setShareSupported] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [online, setOnline] = useState(() => isOnline())
  const [ratesRefreshing, setRatesRefreshing] = useState(false)

  const txsRef = useRef<Transaction[]>([])
  const settingsRef = useRef<Settings>({ ...DEFAULT_SETTINGS })
  const toastTimer = useRef<number | null>(null)
  const formSeq = useRef(0)
  const excelUrlRef = useRef<string | null>(null)
  const ratesFetchRef = useRef(false)
  const ratesEditSeqRef = useRef(0)

  const dismissToast = useCallback(() => {
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current)
      toastTimer.current = null
    }
    setToast(null)
  }, [])

  const showToast = useCallback(
    (
      message: string,
      options?: {
        tone?: ToastMessage['tone']
        action?: ToastAction
        duration?: number
      },
    ) => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
      const id = Date.now() + Math.random()
      const tone = options?.tone ?? 'success'
      setToast({ id, message, tone, action: options?.action })
      const duration = options?.duration ?? (options?.action ? 6500 : 3200)
      toastTimer.current = window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current))
        toastTimer.current = null
      }, duration)
    },
    [],
  )

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  // Carga inicial de datos locales
  useEffect(() => {
    let alive = true
    void (async () => {
      const res = await loadSnapshot()
      if (!alive) return
      txsRef.current = res.transactions
      settingsRef.current = res.settings
      setTransactions(res.transactions)
      setSettings(res.settings)
      setStorage((prev) => ({
        ...prev,
        idbOk: res.idbOk,
        localOk: res.localOk,
        recovered: res.recovered,
      }))
      setLoaded(true)
      if (res.recovered) {
        showToast('Recuperamos tus datos desde la copia local de este dispositivo.', {
          tone: 'info',
        })
      }
      const persisted = await getPersisted()
      if (alive) setStorage((prev) => ({ ...prev, persisted }))
      if (!persisted) {
        const granted = await requestPersistent()
        if (alive && granted) setStorage((prev) => ({ ...prev, persisted: true }))
      }
    })()
    return () => {
      alive = false
    }
  }, [showToast])

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab])

  // Aplica el tema al documento y actualiza el color de la barra del navegador/iOS.
  useEffect(() => {
    if (!loaded) return
    const theme = settings.theme
    document.documentElement.dataset.theme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_META_COLOR[theme])
    document
      .querySelector('meta[name="color-scheme"]')
      ?.setAttribute('content', theme === 'dark' ? 'dark' : 'light')
  }, [settings.theme, loaded])

  const commit = useCallback(
    async (nextTxs: Transaction[], nextSettings: Settings = settingsRef.current) => {
      txsRef.current = nextTxs
      settingsRef.current = nextSettings
      setTransactions(nextTxs)
      setSettings(nextSettings)
      const res = await saveSnapshot(nextTxs, nextSettings)
      setStorage((prev) => ({
        ...prev,
        idbOk: res.idbOk,
        localOk: res.localOk,
        recovered: false,
      }))
      if (res.idbOk || res.localOk) {
        void requestPersistent().then((granted) => {
          if (granted) {
            setStorage((prev) => (prev.persisted ? prev : { ...prev, persisted: true }))
          }
        })
      } else {
        showToast(
          'No se pudo guardar en este dispositivo. Exporta una copia de tus datos antes de cerrar la app.',
          { tone: 'error', duration: 6500 },
        )
      }
      return res
    },
    [showToast],
  )

  const navigate = useCallback((next: Tab) => {
    setTab(next)
  }, [])

  const openQuickAdd = useCallback(() => setQuickAddOpen(true), [])
  const openMonthPicker = useCallback(() => setMonthPickerOpen(true), [])

  const startNew = useCallback(
    (kind: QuickAddKind) => {
      setQuickAddOpen(false)
      formSeq.current += 1
      setTxForm({
        seed: {
          ...seedForKind(kind),
          currency: filterCurrency === 'ALL' ? displayCurrency : filterCurrency,
        },
        formKey: formSeq.current,
      })
    },
    [filterCurrency, displayCurrency],
  )

  const handleFilterCurrencyChange = useCallback((next: CurrencyFilter) => {
    setFilterCurrency(next)
    storeFilterCurrency(next)
    // Al elegir una moneda concreta, se muestra primero en su moneda nativa.
    if (next !== 'ALL') {
      setDisplayCurrency(next)
      storeDisplayCurrency(next)
    }
  }, [])

  const handleDisplayCurrencyChange = useCallback((next: CurrencyCode) => {
    setDisplayCurrency(next)
    storeDisplayCurrency(next)
  }, [])

  const openEdit = useCallback((tx: Transaction) => {
    formSeq.current += 1
    setTxForm({ initial: tx, formKey: formSeq.current })
  }, [])

  const handleSaveTx = useCallback(
    async (tx: Transaction) => {
      const exists = txsRef.current.some((t) => t.id === tx.id)
      const next = exists
        ? txsRef.current.map((t) => (t.id === tx.id ? tx : t))
        : [...txsRef.current, tx]
      setTxForm(null)
      const res = await commit(next)
      if (!(res.idbOk || res.localOk)) return
      setMonth(monthKeyOf(tx.date))
      if (tx.currency) {
        if (filterCurrency !== tx.currency) {
          setFilterCurrency(tx.currency)
          storeFilterCurrency(tx.currency)
        }
        if (displayCurrency !== tx.currency) {
          setDisplayCurrency(tx.currency)
          storeDisplayCurrency(tx.currency)
        }
      }
      if (exists) {
        showToast('Movimiento actualizado')
      } else if (tx.type === 'income') {
        showToast(tx.source === 'uber' ? 'Ingreso de Uber registrado' : 'Ingreso registrado')
      } else {
        showToast('Gasto registrado')
      }
    },
    [commit, showToast, filterCurrency, displayCurrency],
  )

  const restoreDeleted = useCallback(
    async (tx: Transaction) => {
      if (txsRef.current.some((t) => t.id === tx.id)) return
      const res = await commit([...txsRef.current, tx])
      if (res.idbOk || res.localOk) showToast('Movimiento restaurado')
    },
    [commit, showToast],
  )

  const handleDelete = useCallback(
    async (tx: Transaction) => {
      setTxForm(null)
      const next = txsRef.current.filter((t) => t.id !== tx.id)
      const res = await commit(next)
      if (!(res.idbOk || res.localOk)) return
      showToast('Movimiento eliminado', {
        tone: 'info',
        duration: 6500,
        action: {
          label: 'Deshacer',
          onClick: () => {
            void restoreDeleted(tx)
          },
        },
      })
    },
    [commit, restoreDeleted, showToast],
  )

  const handleSaveSettings = useCallback(
    async (next: Settings) => {
      const res = await commit(txsRef.current, next)
      if (res.idbOk || res.localOk) showToast('Preferencias guardadas')
    },
    [commit, showToast],
  )

  const handleThemeChange = useCallback(
    async (theme: ThemeName) => {
      if (settingsRef.current.theme === theme) return
      // Sin toast: el cambio de tema es la confirmación visual inmediata.
      await commit(txsRef.current, { ...settingsRef.current, theme })
    },
    [commit],
  )

  const handleAddCategory = useCallback(
    async (input: Omit<CustomCategory, 'id'>): Promise<boolean> => {
      const current = settingsRef.current
      const category: CustomCategory = { ...input, id: `custom_${newId()}` }
      const res = await commit(txsRef.current, {
        ...current,
        customCategories: [...current.customCategories, category],
      })
      if (res.idbOk || res.localOk) {
        showToast(`Categoría “${category.label}” creada`)
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleUpdateCategory = useCallback(
    async (category: CustomCategory): Promise<boolean> => {
      const current = settingsRef.current
      const res = await commit(txsRef.current, {
        ...current,
        customCategories: current.customCategories.map((c) =>
          c.id === category.id ? category : c,
        ),
      })
      if (res.idbOk || res.localOk) {
        showToast(`Categoría “${category.label}” actualizada`)
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleDeleteCategory = useCallback(
    async (categoryId: string): Promise<boolean> => {
      const current = settingsRef.current
      const category = current.customCategories.find((c) => c.id === categoryId)
      if (!category) return false
      const now = new Date().toISOString()
      const nextTxs = txsRef.current.map((tx) => {
        if (tx.category !== categoryId) return tx
        if (tx.type === 'income') {
          return { ...tx, category: 'otros_ingresos', source: 'other' as const, updatedAt: now }
        }
        return { ...tx, category: 'otros_personal', scope: 'personal' as const, updatedAt: now }
      })
      const res = await commit(nextTxs, {
        ...current,
        customCategories: current.customCategories.filter((c) => c.id !== categoryId),
        fixedExpenses: current.fixedExpenses.filter((item) => item.categoryId !== categoryId),
      })
      if (res.idbOk || res.localOk) {
        showToast(`Categoría “${category.label}” eliminada`)
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleUpdateRates = useCallback(
    async (rates: ExchangeRates): Promise<boolean> => {
      const current = settingsRef.current
      ratesEditSeqRef.current += 1
      const res = await commit(txsRef.current, {
        ...current,
        exchangeRates: rates,
        exchangeRatesUpdatedAt: new Date().toISOString(),
        exchangeRatesSource: 'manual',
      })
      if (res.idbOk || res.localOk) {
        showToast('Tasas de cambio guardadas')
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const refreshRates = useCallback(
    async (options?: { manual?: boolean; silent?: boolean }): Promise<boolean> => {
      if (ratesFetchRef.current) return false
      if (!isOnline()) {
        if (options?.manual) {
          showToast('Sin conexión: se mantienen las últimas tasas guardadas.', {
            tone: 'info',
          })
        }
        return false
      }
      ratesFetchRef.current = true
      setRatesRefreshing(true)
      const seq = ratesEditSeqRef.current
      try {
        const fetched = await fetchExchangeRates()
        // Si el usuario editó las tasas, restauró o borró datos mientras se
        // consultaba la fuente pública, no sobrescribimos sus cambios.
        if (ratesEditSeqRef.current !== seq) return false
        const current = settingsRef.current
        const changed =
          current.exchangeRates.usdCop !== fetched.rates.usdCop ||
          current.exchangeRates.cadCop !== fetched.rates.cadCop
        const res = await commit(txsRef.current, {
          ...current,
          exchangeRates: fetched.rates,
          exchangeRatesUpdatedAt: new Date().toISOString(),
          exchangeRatesSource: fetched.source,
        })
        if (!(res.idbOk || res.localOk)) {
          if (options?.manual) {
            showToast('No se pudieron guardar las tasas actualizadas.', { tone: 'error' })
          }
          return false
        }
        if (options?.manual) {
          showToast('Tasas de cambio actualizadas')
        } else if (changed && !options?.silent) {
          showToast('Tasas de cambio actualizadas', { tone: 'info' })
        }
        return true
      } catch {
        if (options?.manual) {
          showToast('No se pudieron actualizar las tasas. Se mantienen las últimas guardadas.', {
            tone: 'info',
          })
        }
        return false
      } finally {
        ratesFetchRef.current = false
        setRatesRefreshing(false)
      }
    },
    [commit, showToast],
  )

  // Al cargar la app y al recuperar conexión, actualiza las tasas si están vencidas.
  useEffect(() => {
    if (!loaded || !online) return
    const updatedAt = settingsRef.current.exchangeRatesUpdatedAt
    const stale = !updatedAt || Date.now() - new Date(updatedAt).getTime() > 6 * 60 * 60 * 1000
    if (stale) void refreshRates({ silent: true })
  }, [loaded, online, refreshRates])

  // Al entrar a Ajustes (donde está el convertidor), refresca si pasaron más de 6 horas.
  useEffect(() => {
    if (!loaded || tab !== 'settings' || !online) return
    const updatedAt = settingsRef.current.exchangeRatesUpdatedAt
    const stale = !updatedAt || Date.now() - new Date(updatedAt).getTime() > 6 * 60 * 60 * 1000
    if (stale) void refreshRates({ silent: true })
  }, [tab, loaded, online, refreshRates])

  const handleAddTransfer = useCallback(
    async (input: Omit<AccountTransfer, 'id' | 'createdAt'>): Promise<boolean> => {
      const current = settingsRef.current
      const transfer: AccountTransfer = {
        ...input,
        id: `tr_${newId()}`,
        createdAt: new Date().toISOString(),
      }
      const res = await commit(txsRef.current, {
        ...current,
        accountTransfers: [...current.accountTransfers, transfer],
      })
      if (res.idbOk || res.localOk) {
        showToast('Transferencia registrada')
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleAddAdjustment = useCallback(
    async (input: Omit<AccountAdjustment, 'id' | 'createdAt'>): Promise<boolean> => {
      const current = settingsRef.current
      const adjustment: AccountAdjustment = {
        ...input,
        id: `adj_${newId()}`,
        createdAt: new Date().toISOString(),
      }
      const res = await commit(txsRef.current, {
        ...current,
        accountAdjustments: [...current.accountAdjustments, adjustment],
      })
      if (res.idbOk || res.localOk) {
        showToast('Saldo ajustado')
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleAddAccount = useCallback(
    async (input: Omit<CustomAccount, 'id'>): Promise<boolean> => {
      const current = settingsRef.current
      const account: CustomAccount = { ...input, id: `acc_${newId()}` }
      const res = await commit(txsRef.current, {
        ...current,
        customAccounts: [...current.customAccounts, account],
      })
      if (res.idbOk || res.localOk) {
        showToast(`Cuenta “${account.name}” creada`)
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleUpdateAccount = useCallback(
    async (account: CustomAccount): Promise<boolean> => {
      const current = settingsRef.current
      const res = await commit(txsRef.current, {
        ...current,
        customAccounts: current.customAccounts.map((item) =>
          item.id === account.id ? account : item,
        ),
      })
      if (res.idbOk || res.localOk) {
        showToast(`Cuenta “${account.name}” actualizada`)
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleDeleteAccount = useCallback(
    async (accountId: string): Promise<boolean> => {
      const current = settingsRef.current
      const account = current.customAccounts.find((item) => item.id === accountId)
      if (!account) return false
      const now = new Date().toISOString()
      const nextTxs = txsRef.current.map((tx) =>
        tx.accountId === accountId
          ? { ...tx, accountId: 'otro', paymentMethod: 'otro' as const, updatedAt: now }
          : tx,
      )
      const nextTransfers = current.accountTransfers.flatMap((transfer) => {
        const fromAccountId = transfer.fromAccountId === accountId ? 'otro' : transfer.fromAccountId
        const toAccountId = transfer.toAccountId === accountId ? 'otro' : transfer.toAccountId
        if (fromAccountId === toAccountId) return []
        return [{ ...transfer, fromAccountId, toAccountId }]
      })
      const nextAdjustments = current.accountAdjustments.map((adjustment) =>
        adjustment.accountId === accountId ? { ...adjustment, accountId: 'otro' } : adjustment,
      )
      const res = await commit(nextTxs, {
        ...current,
        customAccounts: current.customAccounts.filter((item) => item.id !== accountId),
        accountTransfers: nextTransfers,
        accountAdjustments: nextAdjustments,
      })
      if (res.idbOk || res.localOk) {
        showToast(`Cuenta “${account.name}” eliminada`)
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleAddFixedExpense = useCallback(
    async (input: Omit<FixedExpense, 'id'>): Promise<boolean> => {
      const current = settingsRef.current
      const expense: FixedExpense = { ...input, id: `fx_${newId()}` }
      const res = await commit(txsRef.current, {
        ...current,
        fixedExpenses: [...current.fixedExpenses, expense],
      })
      if (res.idbOk || res.localOk) {
        showToast('Gasto fijo agregado')
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleUpdateFixedExpense = useCallback(
    async (expense: FixedExpense): Promise<boolean> => {
      const current = settingsRef.current
      const res = await commit(txsRef.current, {
        ...current,
        fixedExpenses: current.fixedExpenses.map((item) =>
          item.id === expense.id ? expense : item,
        ),
      })
      if (res.idbOk || res.localOk) {
        showToast('Gasto fijo actualizado')
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const handleDeleteFixedExpense = useCallback(
    async (id: string): Promise<boolean> => {
      const current = settingsRef.current
      const res = await commit(txsRef.current, {
        ...current,
        fixedExpenses: current.fixedExpenses.filter((item) => item.id !== id),
      })
      if (res.idbOk || res.localOk) {
        showToast('Gasto fijo eliminado')
        return true
      }
      return false
    },
    [commit, showToast],
  )

  const revokeExcelUrl = useCallback(() => {
    if (excelUrlRef.current) {
      URL.revokeObjectURL(excelUrlRef.current)
      excelUrlRef.current = null
    }
    setExcelUrl(null)
  }, [])

  const closeExportReady = useCallback(() => {
    setExcelReady(null)
    revokeExcelUrl()
    setSharing(false)
  }, [revokeExcelUrl])

  useEffect(() => {
    return () => {
      if (excelUrlRef.current) URL.revokeObjectURL(excelUrlRef.current)
    }
  }, [])

  const handleExportExcel = useCallback(async () => {
    if (exporting) return
    setExporting(true)
    try {
      const file = await createExcelFile(txsRef.current, settingsRef.current)
      if (isIOS()) {
        if (excelUrlRef.current) URL.revokeObjectURL(excelUrlRef.current)
        const url = createObjectUrl(file.blob)
        excelUrlRef.current = url
        setExcelUrl(url)
        setShareSupported(canShareFile(makeFile(file.blob, file.filename)))
        setSharing(false)
        setExcelReady(file)
      } else {
        downloadBlob(file.blob, file.filename)
        showToast(`Excel descargado: ${file.filename}`)
      }
    } catch (error) {
      console.error('Error generando Excel', error)
      showToast('No se pudo generar el Excel. Intenta de nuevo.', {
        tone: 'error',
        duration: 5000,
      })
    } finally {
      setExporting(false)
    }
  }, [exporting, showToast])

  const handleShareExcel = useCallback(async () => {
    if (!excelReady || sharing) return
    setSharing(true)
    try {
      const result = await shareFile(makeFile(excelReady.blob, excelReady.filename))
      if (result === 'shared') {
        closeExportReady()
        showToast('Excel compartido')
      } else if (result === 'cancelled') {
        // El usuario cerró la hoja de compartir: dejamos el panel abierto.
      } else if (result === 'unsupported') {
        showToast('Compartir no está disponible aquí. Usa “Descargar Excel”.', {
          tone: 'info',
        })
      } else {
        showToast('No se pudo compartir. Usa “Descargar Excel”.', { tone: 'error' })
      }
    } finally {
      setSharing(false)
    }
  }, [closeExportReady, excelReady, sharing, showToast])

  const handleExportBackup = useCallback(async () => {
    const { text, filename } = makeBackupJson(txsRef.current, settingsRef.current)
    const blob = new Blob([text], { type: 'application/json' })
    if (isIOS()) {
      const file = makeFile(blob, filename)
      if (canShareFile(file)) {
        const result = await shareFile(file)
        if (result === 'shared') {
          showToast('Copia de seguridad compartida')
          return
        }
        if (result === 'cancelled') return
      }
    }
    downloadBlob(blob, filename)
    showToast('Copia de seguridad descargada')
  }, [showToast])

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const text = await readFileText(file)
        const parsed = parseBackup(text)
        setPendingImport(parsed)
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'No se pudo leer el archivo de copia de seguridad.'
        showToast(message, { tone: 'error', duration: 5500 })
      }
    },
    [showToast],
  )

  const confirmImport = useCallback(async () => {
    if (!pendingImport) return
    const imported = pendingImport
    setPendingImport(null)
    ratesEditSeqRef.current += 1
    const res = await commit(imported.transactions, imported.settings)
    if (!(res.idbOk || res.localOk)) return
    setMonth(currentMonthKey())
    const count = imported.transactions.length
    const base = `Copia restaurada: ${formatNumber(count)} ${pluralize(
      count,
      'movimiento',
      'movimientos',
    )}`
    showToast(
      imported.skipped > 0
        ? `${base} (${imported.skipped} ${pluralize(
            imported.skipped,
            'registro inválido omitido',
            'registros inválidos omitidos',
          )}).`
        : `${base}.`,
    )
  }, [commit, pendingImport, showToast])

  const confirmClearAll = useCallback(async () => {
    setClearConfirmOpen(false)
    ratesEditSeqRef.current += 1
    const res = await commit([], { ...DEFAULT_SETTINGS })
    if (!(res.idbOk || res.localOk)) return
    setMonth(currentMonthKey())
    setFilterCurrency('COP')
    storeFilterCurrency('COP')
    setDisplayCurrency('COP')
    storeDisplayCurrency('COP')
    showToast('Todos los datos fueron borrados de este dispositivo.', { tone: 'info' })
  }, [commit, showToast])

  if (!loaded) {
    return (
      <div className="app-loading" role="status" aria-live="polite">
        <BrandMark size={68} />
        <span className="app-loading-name">Ruta</span>
        <span className="app-loading-text">Cargando tus finanzas…</span>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <Sidebar
        tab={tab}
        count={transactions.length}
        onNavigate={navigate}
        onNew={openQuickAdd}
      />

      <div className="main-wrap">
        <header className="mobile-top">
          <button
            type="button"
            className="mobile-brand"
            onClick={() => navigate('home')}
            aria-label="Ruta, ir a Inicio"
          >
            <BrandMark size={33} />
            <span className="brand-name">Ruta</span>
          </button>
          <div className="mobile-top-right">
            {!online ? (
              <span className="offline-badge" role="status">
                <WifiOff size={13} aria-hidden="true" />
                Sin conexión
              </span>
            ) : null}
            <button
              type="button"
              className="avatar-btn"
              onClick={() => navigate('settings')}
              aria-label="Ir a Ajustes"
            >
              {settings.userName.trim() ? (
                <span aria-hidden="true">{initials(settings.userName)}</span>
              ) : (
                <User size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main className="main-content" id="main">
          {tab === 'home' ? (
            <Dashboard
              transactions={transactions}
              settings={settings}
              month={month}
              filterCurrency={filterCurrency}
              displayCurrency={displayCurrency}
              onFilterCurrencyChange={handleFilterCurrencyChange}
              onDisplayCurrencyChange={handleDisplayCurrencyChange}
              onMonthChange={setMonth}
              onOpenMonthPicker={openMonthPicker}
              onQuickAdd={startNew}
              onEdit={openEdit}
              onNavigate={navigate}
            />
          ) : null}
          {tab === 'movements' ? (
            <Movements
              transactions={transactions}
              customCategories={settings.customCategories}
              rates={settings.exchangeRates}
              month={month}
              filterCurrency={filterCurrency}
              displayCurrency={displayCurrency}
              onFilterCurrencyChange={handleFilterCurrencyChange}
              onDisplayCurrencyChange={handleDisplayCurrencyChange}
              onMonthChange={setMonth}
              onOpenMonthPicker={openMonthPicker}
              onEdit={openEdit}
              onOpenQuickAdd={openQuickAdd}
            />
          ) : null}
          {tab === 'accounts' ? (
            <AccountsScreen
              transactions={transactions}
              settings={settings}
              displayCurrency={displayCurrency}
              onDisplayCurrencyChange={handleDisplayCurrencyChange}
              onAddTransfer={handleAddTransfer}
              onAddAdjustment={handleAddAdjustment}
              onAddAccount={handleAddAccount}
              onUpdateAccount={handleUpdateAccount}
              onDeleteAccount={handleDeleteAccount}
              onOpenQuickAdd={openQuickAdd}
            />
          ) : null}
          {tab === 'insights' ? (
            <Insights
              transactions={transactions}
              settings={settings}
              month={month}
              filterCurrency={filterCurrency}
              displayCurrency={displayCurrency}
              onFilterCurrencyChange={handleFilterCurrencyChange}
              onDisplayCurrencyChange={handleDisplayCurrencyChange}
              onMonthChange={setMonth}
              onOpenMonthPicker={openMonthPicker}
              onOpenQuickAdd={openQuickAdd}
              onOpenSettings={() => navigate('settings')}
            />
          ) : null}
          {tab === 'settings' ? (
            <SettingsScreen
              transactions={transactions}
              settings={settings}
              storage={storage}
              exporting={exporting}
              online={online}
              ratesRefreshing={ratesRefreshing}
              onRefreshRates={() => refreshRates({ manual: true })}
              onUpdateRates={handleUpdateRates}
              onSaveSettings={handleSaveSettings}
              onThemeChange={(theme) => handleThemeChange(theme)}
              onAddCategory={handleAddCategory}
              onUpdateCategory={handleUpdateCategory}
              onDeleteCategory={handleDeleteCategory}
              onAddFixedExpense={handleAddFixedExpense}
              onUpdateFixedExpense={handleUpdateFixedExpense}
              onDeleteFixedExpense={handleDeleteFixedExpense}
              onExportExcel={() => void handleExportExcel()}
              onExportBackup={() => void handleExportBackup()}
              onImportFile={(file) => void handleImportFile(file)}
              onClearAll={() => setClearConfirmOpen(true)}
            />
          ) : null}
        </main>
      </div>

      <BottomNav tab={tab} onNavigate={navigate} onNew={openQuickAdd} />

      {quickAddOpen ? (
        <QuickAddSheet onPick={startNew} onClose={() => setQuickAddOpen(false)} />
      ) : null}

      {txForm ? (
        <TransactionSheet
          key={txForm.formKey}
          initial={txForm.initial}
          seed={txForm.seed}
          customCategories={settings.customCategories}
          customAccounts={settings.customAccounts}
          onSave={(tx) => void handleSaveTx(tx)}
          onDelete={(tx) => void handleDelete(tx)}
          onClose={() => setTxForm(null)}
        />
      ) : null}

      {monthPickerOpen ? (
        <MonthPicker
          month={month}
          onSelect={(next) => {
            setMonth(next)
            setMonthPickerOpen(false)
          }}
          onClose={() => setMonthPickerOpen(false)}
        />
      ) : null}

      {pendingImport ? (
        <ConfirmDialog
          title="¿Restaurar esta copia?"
          icon={FileUpIcon}
          confirmLabel="Restaurar copia"
          onClose={() => setPendingImport(null)}
          onConfirm={confirmImport}
          message={
            <>
              <p>
                El archivo contiene{' '}
                <strong>
                  {formatNumber(pendingImport.transactions.length)}{' '}
                  {pluralize(
                    pendingImport.transactions.length,
                    'movimiento',
                    'movimientos',
                  )}
                </strong>
                .{' '}
                {transactions.length > 0 ? (
                  <>
                    Se reemplazarán los{' '}
                    <strong>
                      {formatNumber(transactions.length)}{' '}
                      {pluralize(transactions.length, 'movimiento', 'movimientos')}
                    </strong>{' '}
                    y las preferencias actuales de este dispositivo.
                  </>
                ) : (
                  <>Se agregarán a este dispositivo junto con las preferencias del archivo.</>
                )}
              </p>
              {pendingImport.transactions.length === 0 && transactions.length > 0 ? (
                <p className="confirm-warning">
                  El archivo no tiene movimientos: al restaurarlo se borrarán todos los
                  actuales.
                </p>
              ) : null}
              {pendingImport.skipped > 0 ? (
                <p className="confirm-warning">
                  Se omitirán {pendingImport.skipped}{' '}
                  {pluralize(
                    pendingImport.skipped,
                    'registro inválido',
                    'registros inválidos',
                  )}{' '}
                  del archivo.
                </p>
              ) : null}
            </>
          }
        />
      ) : null}

      {clearConfirmOpen ? (
        <ConfirmDialog
          title="¿Borrar todos tus datos?"
          icon={TrashIcon}
          tone="danger"
          confirmLabel="Sí, borrar todo"
          onClose={() => setClearConfirmOpen(false)}
          onConfirm={confirmClearAll}
          message={
            <p>
              Se eliminarán <strong>permanentemente</strong> tus{' '}
              {formatNumber(transactions.length)}{' '}
              {pluralize(transactions.length, 'movimiento', 'movimientos')}, tus metas y tu
              perfil de este dispositivo. No se puede deshacer. Si quieres conservar una
              copia, cancela y usa “Crear copia (.json)” o “Exportar a Excel”.
            </p>
          }
        />
      ) : null}

      {excelReady && excelUrl ? (
        <ExportReadySheet
          file={excelReady}
          url={excelUrl}
          shareSupported={shareSupported}
          sharing={sharing}
          onShare={() => void handleShareExcel()}
          onClose={closeExportReady}
        />
      ) : null}

      <Toast key={toast?.id ?? 'none'} toast={toast} onDismiss={dismissToast} />
    </div>
  )
}
