import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  BadgeCheck,
  CalendarDays,
  Check,
  Download,
  FileDown,
  FileSpreadsheet,
  FileUp,
  HardDrive,
  LoaderCircle,
  Palette,
  Pencil,
  Plus,
  Share,
  ShieldCheck,
  SquarePlus,
  Tags,
  Trash2,
  User,
} from 'lucide-react'
import type {
  CustomCategory,
  ExchangeRates,
  FixedExpense,
  Settings,
  StorageInfo,
  ThemeName,
  Transaction,
  TxType,
} from '../types'
import { isStandalone } from '../lib/delivery'
import { formatNumber, normalizeText, pluralize } from '../lib/format'
import { CATEGORIES, getAllCategories, getCustomIcon } from '../lib/categories'
import { formatCurrency } from '../lib/currencies'
import { hexToRgba } from '../lib/color'
import { CategorySheet } from '../components/CategorySheet'
import { ConverterCard } from '../components/ConverterCard'
import { FixedExpenseSheet } from '../components/FixedExpenseSheet'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { AmountInput } from '../components/AmountInput'

interface SettingsScreenProps {
  transactions: Transaction[]
  settings: Settings
  storage: StorageInfo
  exporting: boolean
  online: boolean
  ratesRefreshing: boolean
  onRefreshRates: () => Promise<boolean>
  onUpdateRates: (rates: ExchangeRates) => Promise<boolean>
  onSaveSettings: (next: Settings) => Promise<void>
  onThemeChange: (theme: ThemeName) => Promise<void> | void
  onAddCategory: (category: Omit<CustomCategory, 'id'>) => Promise<boolean>
  onUpdateCategory: (category: CustomCategory) => Promise<boolean>
  onDeleteCategory: (categoryId: string) => Promise<boolean>
  onAddFixedExpense: (expense: Omit<FixedExpense, 'id'>) => Promise<boolean>
  onUpdateFixedExpense: (expense: FixedExpense) => Promise<boolean>
  onDeleteFixedExpense: (id: string) => Promise<boolean>
  onExportExcel: () => void
  onExportBackup: () => void
  onImportFile: (file: File) => void
  onClearAll: () => void
}

const EXCEL_SHEETS = ['Resumen', 'Movimientos', 'Uber', 'Mensual', 'Categorías', 'Monedas', 'Cuentas']

const THEME_OPTIONS: { id: ThemeName; label: string }[] = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
  { id: 'pink', label: 'Rosa' },
]

export function SettingsScreen({
  transactions,
  settings,
  storage,
  exporting,
  online,
  ratesRefreshing,
  onRefreshRates,
  onUpdateRates,
  onSaveSettings,
  onThemeChange,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddFixedExpense,
  onUpdateFixedExpense,
  onDeleteFixedExpense,
  onExportExcel,
  onExportBackup,
  onImportFile,
  onClearAll,
}: SettingsScreenProps) {
  const [name, setName] = useState(settings.userName)
  const [budgetDigits, setBudgetDigits] = useState(
    settings.monthlyBudget ? String(settings.monthlyBudget) : '',
  )
  const [goalDigits, setGoalDigits] = useState(
    settings.uberGoal ? String(settings.uberGoal) : '',
  )
  const [saving, setSaving] = useState(false)
  const [categoryType, setCategoryType] = useState<TxType>('expense')
  const [categorySheet, setCategorySheet] = useState<{
    initial?: CustomCategory
    type: TxType
    key: number
  } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CustomCategory | null>(null)
  const [deletingCategory, setDeletingCategory] = useState(false)
  const [fixedExpenseSheet, setFixedExpenseSheet] = useState<{
    initial?: FixedExpense
    categories: ReturnType<typeof getAllCategories>
    key: number
  } | null>(null)
  const sheetSeq = useRef(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Solo se sincroniza cuando cambian los campos del formulario; así, cambiar
  // el tema no borra lo que el usuario esté escribiendo.
  useEffect(() => {
    setName(settings.userName)
    setBudgetDigits(settings.monthlyBudget ? String(settings.monthlyBudget) : '')
    setGoalDigits(settings.uberGoal ? String(settings.uberGoal) : '')
  }, [settings.userName, settings.monthlyBudget, settings.uberGoal])

  const normalized: Settings = {
    userName: name.trim().slice(0, 30),
    monthlyBudget: budgetDigits ? Number(budgetDigits) : null,
    uberGoal: goalDigits ? Number(goalDigits) : null,
    theme: settings.theme,
    customCategories: settings.customCategories,
    exchangeRates: settings.exchangeRates,
    exchangeRatesUpdatedAt: settings.exchangeRatesUpdatedAt,
    exchangeRatesSource: settings.exchangeRatesSource,
    accountTransfers: settings.accountTransfers,
    accountAdjustments: settings.accountAdjustments,
    customAccounts: settings.customAccounts,
    fixedExpenses: settings.fixedExpenses,
  }
  const dirty =
    normalized.userName !== settings.userName ||
    normalized.monthlyBudget !== settings.monthlyBudget ||
    normalized.uberGoal !== settings.uberGoal

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!dirty || saving) return
    setSaving(true)
    try {
      await onSaveSettings(normalized)
    } finally {
      setSaving(false)
    }
  }

  const builtInForType = CATEGORIES.filter((c) => c.type === categoryType)
  const customForType = settings.customCategories.filter((c) => c.type === categoryType)
  const categoryUsage = (id: string) => transactions.filter((t) => t.category === id).length

  const openCategorySheet = (type: TxType, initial?: CustomCategory) => {
    sheetSeq.current += 1
    setCategorySheet({ type, initial, key: sheetSeq.current })
  }

  const expenseCategories = getAllCategories(settings.customCategories).filter(
    (category) => category.type === 'expense',
  )
  const fixedExpenses = settings.fixedExpenses ?? []
  const fixedCategoryIds = new Set(fixedExpenses.map((item) => item.categoryId))
  const fixedRows = fixedExpenses
    .map((item) => ({
      ...item,
      category: expenseCategories.find((category) => category.id === item.categoryId),
    }))
    .filter((item): item is typeof item & { category: NonNullable<typeof item.category> } =>
      Boolean(item.category),
    )
  const availableFixedCategories = expenseCategories.filter(
    (category) => !fixedCategoryIds.has(category.id),
  )

  const openFixedExpenseSheet = (initial?: FixedExpense) => {
    const categories = initial
      ? expenseCategories.filter(
          (category) =>
            category.id === initial.categoryId || !fixedCategoryIds.has(category.id),
        )
      : availableFixedCategories
    if (categories.length === 0) return
    sheetSeq.current += 1
    setFixedExpenseSheet({ initial, categories, key: sheetSeq.current })
  }

  const handleFixedExpenseSubmit = async (
    data: Omit<FixedExpense, 'id'>,
    id?: string,
  ): Promise<string | null> => {
    if (fixedExpenses.some((item) => item.id !== id && item.categoryId === data.categoryId)) {
      return 'Ya tienes un gasto fijo en esa categoría.'
    }
    if (id) {
      const ok = await onUpdateFixedExpense({ ...data, id })
      return ok ? null : 'No se pudo guardar el gasto fijo. Intenta de nuevo.'
    }
    const ok = await onAddFixedExpense(data)
    return ok ? null : 'No se pudo agregar el gasto fijo. Intenta de nuevo.'
  }

  const handleCategorySubmit = async (
    data: Omit<CustomCategory, 'id'>,
    id?: string,
  ): Promise<string | null> => {
    const labelKey = normalizeText(data.label)
    const existing = [
      ...CATEGORIES.filter((c) => c.type === data.type),
      ...settings.customCategories.filter((c) => c.type === data.type && c.id !== id),
    ]
    if (existing.some((c) => normalizeText(c.label) === labelKey)) {
      return 'Ya existe una categoría con ese nombre.'
    }
    const saved = id
      ? await onUpdateCategory({ ...data, id })
      : await onAddCategory(data)
    if (!saved) return 'No se pudo guardar la categoría. Intenta de nuevo.'
    setCategorySheet(null)
    return null
  }

  const confirmDeleteCategory = async () => {
    if (!deleteTarget || deletingCategory) return
    setDeletingCategory(true)
    try {
      await onDeleteCategory(deleteTarget.id)
      setDeleteTarget(null)
    } finally {
      setDeletingCategory(false)
    }
  }

  const standalone = isStandalone()
  const count = transactions.length
  const storageOk = storage.idbOk || storage.localOk

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <h1 className="page-title">A tu medida</h1>
        </div>
      </header>

      <div className="settings-stack">
        {/* Apariencia */}
        <section className="card settings-card theme-card" aria-labelledby="theme-title">
          <div className="card-head">
            <div>
              <h2 id="theme-title" className="card-title">
                <span className="title-icon">
                  <Palette size={17} aria-hidden="true" />
                </span>
                Apariencia
              </h2>

            </div>
          </div>
          <div className="theme-options" role="group" aria-label="Tema de la aplicación">
            {THEME_OPTIONS.map((option) => {
              const selected = settings.theme === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`theme-option ${selected ? 'is-selected' : ''}`.trim()}
                  aria-pressed={selected}
                  onClick={() => {
                    if (!selected) void onThemeChange(option.id)
                  }}
                >
                  <span className={`theme-preview theme-preview-${option.id}`} aria-hidden="true">
                    <span className="tp-bg" />
                    <span className="tp-card" />
                    <span className="tp-accent" />
                    <span className="tp-line" />
                  </span>
                  <span className="theme-option-label">
                    {option.label}
                    {selected ? <Check size={15} aria-hidden="true" /> : null}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Perfil y metas */}
        <form className="card settings-card" onSubmit={handleSave} noValidate>
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <span className="title-icon">
                  <User size={17} aria-hidden="true" />
                </span>
                Tu perfil y metas
              </h2>

            </div>
          </div>

          <div className="form-block">
            <label className="field-label" htmlFor="settings-name">
              Tu nombre
            </label>
            <input
              id="settings-name"
              className="input"
              type="text"
              autoComplete="given-name"
              enterKeyHint="next"
              maxLength={30}
              placeholder="Ej: Juan"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="two-col">
            <div className="field-col">
              <label className="field-label" htmlFor="settings-budget">
                Presupuesto mensual de gastos
              </label>
              <AmountInput
                id="settings-budget"
                compact
                value={budgetDigits}
                onChange={setBudgetDigits}
                ariaLabel="Presupuesto mensual de gastos"
                placeholder="Sin presupuesto"
              />
            </div>
            <div className="field-col">
              <label className="field-label" htmlFor="settings-goal">
                Meta mensual de ingresos Uber
              </label>
              <AmountInput
                id="settings-goal"
                compact
                value={goalDigits}
                onChange={setGoalDigits}
                ariaLabel="Meta mensual de ingresos Uber"
                placeholder="Sin meta"
              />
            </div>
          </div>

          <div className="settings-save-row">
            {dirty ? <span className="settings-save-hint is-dirty">Sin guardar</span> : null}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!dirty || saving}
            >
              {saving ? 'Guardando…' : 'Guardar preferencias'}
            </button>
          </div>
        </form>

        {/* Gastos fijos mensuales */}
        <section className="card settings-card fixed-expenses-card" aria-labelledby="fixed-expenses-title">
          <div className="card-head">
            <div>
              <h2 id="fixed-expenses-title" className="card-title">
                <span className="title-icon">
                  <CalendarDays size={17} aria-hidden="true" />
                </span>
                Gastos fijos mensuales
              </h2>
            </div>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => openFixedExpenseSheet()}
              disabled={availableFixedCategories.length === 0}
            >
              <Plus size={15} aria-hidden="true" />
              Agregar
            </button>
          </div>

          {fixedRows.length === 0 ? (
            <p className="fixed-expenses-empty">Sin gastos fijos.</p>
          ) : (
            <ul className="fixed-expense-list">
              {fixedRows.map((row) => {
                const Icon = row.category.icon
                return (
                  <li key={row.id} className="fixed-expense-row">
                    <span
                      className="fixed-expense-icon"
                      style={{
                        backgroundColor: hexToRgba(row.category.color, 0.14),
                        color: row.category.color,
                      }}
                      aria-hidden="true"
                    >
                      <Icon size={16} strokeWidth={2.2} />
                    </span>
                    <span className="fixed-expense-name">{row.category.label}</span>
                    <strong className="fixed-expense-amount">
                      {formatCurrency(row.amount, 'COP')}
                    </strong>
                    <button
                      type="button"
                      className="mini-icon-btn"
                      onClick={() => openFixedExpenseSheet(row)}
                      aria-label={`Editar gasto fijo ${row.category.label}`}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="mini-icon-btn is-danger"
                      onClick={() => void onDeleteFixedExpense(row.id)}
                      aria-label={`Eliminar gasto fijo ${row.category.label}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {fixedRows.length > 0 ? (
            <div className="fixed-expense-total">
              <span>Total fijo mensual</span>
              <strong>
                {formatCurrency(
                  fixedRows.reduce((sum, row) => sum + row.amount, 0),
                  'COP',
                )}
              </strong>
            </div>
          ) : null}
        </section>

        {/* Categorías personalizadas */}
        <section className="card settings-card category-manager" aria-labelledby="categories-title">
          <div className="card-head">
            <div>
              <h2 id="categories-title" className="card-title">
                <span className="title-icon">
                  <Tags size={17} aria-hidden="true" />
                </span>
                Categorías
              </h2>

            </div>
            <button
              type="button"
              className="btn btn-soft btn-sm category-add-btn"
              onClick={() => openCategorySheet(categoryType)}
            >
              <Plus size={15} aria-hidden="true" />
              Nueva
            </button>
          </div>

          <div className="segmented segmented-filter category-tabs" role="group" aria-label="Tipo de categorías">
            <button
              type="button"
              className={`seg-btn ${categoryType === 'expense' ? 'is-active is-dark' : ''}`.trim()}
              onClick={() => setCategoryType('expense')}
              aria-pressed={categoryType === 'expense'}
            >
              Gastos
            </button>
            <button
              type="button"
              className={`seg-btn ${categoryType === 'income' ? 'is-active is-dark' : ''}`.trim()}
              onClick={() => setCategoryType('income')}
              aria-pressed={categoryType === 'income'}
            >
              Ingresos
            </button>
          </div>

          {customForType.length === 0 ? (
            <p className="category-empty">
              Aún no tienes categorías propias de{' '}
              {categoryType === 'expense' ? 'gastos' : 'ingresos'}. Toca “Nueva” para crear la
              primera.
            </p>
          ) : (
            <ul className="custom-cat-list">
              {customForType.map((cat) => {
                const Icon = getCustomIcon(cat.icon)
                const used = categoryUsage(cat.id)
                return (
                  <li key={cat.id} className="custom-cat-row">
                    <span
                      className="tx-icon"
                      style={{
                        backgroundColor: hexToRgba(cat.color, 0.12),
                        color: cat.color,
                      }}
                      aria-hidden="true"
                    >
                      <Icon size={18} strokeWidth={2.2} />
                    </span>
                    <div className="custom-cat-info">
                      <strong>{cat.label}</strong>
                      <span>
                        {formatNumber(used)} {pluralize(used, 'movimiento', 'movimientos')}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="mini-icon-btn"
                      onClick={() => openCategorySheet(cat.type, cat)}
                      aria-label={`Editar categoría ${cat.label}`}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="mini-icon-btn is-danger"
                      onClick={() => setDeleteTarget(cat)}
                      aria-label={`Eliminar categoría ${cat.label}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          <details className="default-cats">
            <summary>
              Categorías por defecto ({builtInForType.length})
            </summary>
            <ul className="default-cat-grid">
              {builtInForType.map((cat) => {
                const Icon = cat.icon
                return (
                  <li key={cat.id} className="default-cat-chip">
                    <span
                      style={{
                        backgroundColor: hexToRgba(cat.color, 0.12),
                        color: cat.color,
                      }}
                      aria-hidden="true"
                    >
                      <Icon size={14} strokeWidth={2.2} />
                    </span>
                    {cat.label}
                  </li>
                )
              })}
            </ul>
          </details>

        </section>

        {/* Convertidor de monedas */}
        <ConverterCard
          settings={settings}
          online={online}
          ratesRefreshing={ratesRefreshing}
          onRefreshRates={onRefreshRates}
          onUpdateRates={onUpdateRates}
        />

        {/* Exportar a Excel */}
        <section className="export-card" aria-labelledby="export-title">
          <div className="export-head">
            <span className="export-icon" aria-hidden="true">
              <FileSpreadsheet size={26} />
            </span>
            <div>
              <h2 id="export-title">Exporta todo a Excel</h2>
            </div>
          </div>
          <div className="export-sheets" aria-label="Hojas del archivo Excel">
            {EXCEL_SHEETS.map((sheet) => (
              <span key={sheet} className="export-sheet-chip">
                {sheet}
              </span>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-lime btn-lg btn-block"
            onClick={onExportExcel}
            disabled={exporting}
          >
            {exporting ? (
              <LoaderCircle size={19} className="spin" aria-hidden="true" />
            ) : (
              <Download size={19} aria-hidden="true" />
            )}
            {exporting ? 'Preparando tu Excel…' : 'Exportar a Excel'}
          </button>
        </section>

        {/* Copia de seguridad */}
        <section className="card settings-card" aria-labelledby="backup-title">
          <div className="card-head">
            <div>
              <h2 id="backup-title" className="card-title">
                <span className="title-icon">
                  <ShieldCheck size={17} aria-hidden="true" />
                </span>
                Copia de seguridad
              </h2>

            </div>
          </div>
          <div className="backup-actions">
            <button type="button" className="btn btn-secondary" onClick={onExportBackup}>
              <FileDown size={17} aria-hidden="true" />
              Crear copia (.json)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp size={17} aria-hidden="true" />
              Restaurar copia
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) onImportFile(file)
                event.target.value = ''
              }}
            />
          </div>
        </section>

        {/* Almacenamiento */}
        <section className="card settings-card" aria-labelledby="storage-title">
          <div className="card-head">
            <div>
              <h2 id="storage-title" className="card-title">
                <span className="title-icon">
                  <HardDrive size={17} aria-hidden="true" />
                </span>
                Tus datos en este dispositivo
              </h2>
            </div>
          </div>
          <div className={`storage-status ${storageOk ? 'is-ok' : 'is-bad'}`}>
            <span className="storage-dot" aria-hidden="true" />
            <div>
              <strong>
                {storageOk
                  ? 'Tus datos están guardados localmente'
                  : 'No se pudo guardar en el almacenamiento del dispositivo'}
              </strong>
              <span>
                {formatNumber(count)} {pluralize(count, 'movimiento guardado', 'movimientos guardados')}
                {storageOk
                  ? storage.persisted
                    ? ' · Almacenamiento persistente activado'
                    : storage.localOk
                      ? ' · Copia local de respaldo activa'
                      : ' · Guardado en IndexedDB'
                  : ' · Exporta una copia antes de cerrar la app'}
              </span>
            </div>
          </div>
        </section>

        {/* Instalar en iPhone */}
        <section className="card settings-card" aria-labelledby="install-title">
          <div className="card-head">
            <div>
              <h2 id="install-title" className="card-title">
                <span className="title-icon">
                  <SquarePlus size={17} aria-hidden="true" />
                </span>
                {standalone ? 'App instalada' : 'Instala Ruta en tu iPhone'}
              </h2>

            </div>
          </div>

          {standalone ? (
            <div className="installed-banner">
              <BadgeCheck size={22} aria-hidden="true" />
              <div>
                <strong>Ruta instalada</strong>
              </div>
            </div>
          ) : (
            <>
              <ol className="install-steps">
                <li>
                  <span className="step-num" aria-hidden="true">
                    1
                  </span>
                  <div className="step-text">
                    <strong>Abre Ruta en Safari</strong>
                  </div>
                </li>
                <li>
                  <span className="step-num" aria-hidden="true">
                    2
                  </span>
                  <div className="step-text">
                    <strong>Toca Compartir</strong>
                  </div>
                  <span className="step-icon" aria-hidden="true">
                    <Share size={20} />
                  </span>
                </li>
                <li>
                  <span className="step-num" aria-hidden="true">
                    3
                  </span>
                  <div className="step-text">
                    <strong>Agregar a inicio</strong>
                  </div>
                  <span className="step-icon" aria-hidden="true">
                    <SquarePlus size={20} />
                  </span>
                </li>
              </ol>
            </>
          )}
        </section>

        {/* Zona de riesgo */}
        <section className="card danger-card" aria-labelledby="danger-title">
          <div>
            <h2 id="danger-title" className="card-title">
              <span className="title-icon title-icon-danger">
                <Trash2 size={16} aria-hidden="true" />
              </span>
              Borrar todos los datos
            </h2>
            <p className="card-sub">No se puede deshacer.</p>
          </div>
          <button type="button" className="btn btn-danger-outline" onClick={onClearAll}>
            <Trash2 size={16} aria-hidden="true" />
            Borrar todo
          </button>
        </section>

        <footer className="settings-footer">
          <span>Ruta 1.13.1</span>
        </footer>
      </div>

      {fixedExpenseSheet ? (
        <FixedExpenseSheet
          key={fixedExpenseSheet.key}
          categories={fixedExpenseSheet.categories}
          initial={fixedExpenseSheet.initial}
          onSubmit={handleFixedExpenseSubmit}
          onClose={() => setFixedExpenseSheet(null)}
        />
      ) : null}

      {categorySheet ? (
        <CategorySheet
          key={categorySheet.key}
          initialType={categorySheet.type}
          initial={categorySheet.initial}
          onSubmit={handleCategorySubmit}
          onClose={() => setCategorySheet(null)}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="¿Eliminar esta categoría?"
          icon={Trash2}
          tone="danger"
          confirmLabel="Eliminar categoría"
          busy={deletingCategory}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDeleteCategory}
          message={
            <p>
              {categoryUsage(deleteTarget.id) > 0 ? (
                <>
                  La categoría <strong>“{deleteTarget.label}”</strong> se usa en{' '}
                  <strong>
                    {formatNumber(categoryUsage(deleteTarget.id))}{' '}
                    {pluralize(categoryUsage(deleteTarget.id), 'movimiento', 'movimientos')}
                  </strong>
                  ; se moverán a <strong>“Otros”</strong> y luego se eliminará la categoría.
                </>
              ) : (
                <>
                  La categoría <strong>“{deleteTarget.label}”</strong> se eliminará de tus
                  categorías personalizadas.
                </>
              )}
            </p>
          }
        />
      ) : null}
    </div>
  )
}
