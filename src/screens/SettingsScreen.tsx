import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  BadgeCheck,
  Check,
  Download,
  FileDown,
  FileSpreadsheet,
  FileUp,
  HardDrive,
  LoaderCircle,
  Palette,
  Share,
  ShieldCheck,
  SquarePlus,
  Trash2,
  User,
} from 'lucide-react'
import type { Settings, StorageInfo, ThemeName, Transaction } from '../types'
import { isIOS, isStandalone } from '../lib/delivery'
import { formatNumber, pluralize } from '../lib/format'
import { AmountInput } from '../components/AmountInput'

interface SettingsScreenProps {
  transactions: Transaction[]
  settings: Settings
  storage: StorageInfo
  exporting: boolean
  onSaveSettings: (next: Settings) => Promise<void>
  onThemeChange: (theme: ThemeName) => Promise<void> | void
  onExportExcel: () => void
  onExportBackup: () => void
  onImportFile: (file: File) => void
  onClearAll: () => void
}

const EXCEL_SHEETS = ['Resumen', 'Movimientos', 'Uber', 'Mensual', 'Categorías']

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
  onSaveSettings,
  onThemeChange,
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

  const ios = isIOS()
  const standalone = isStandalone()
  const count = transactions.length
  const storageOk = storage.idbOk || storage.localOk

  return (
    <div className="screen">
      <header className="page-head">
        <div>
          <p className="page-eyebrow">Ajustes</p>
          <h1 className="page-title">A tu medida</h1>
          <p className="page-sub">
            Personaliza tus metas, exporta tus cuentas y cuida tus datos.
          </p>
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
              <p className="card-sub">
                Elige el tema de Ruta. Se aplica al instante y se guarda en este dispositivo.
              </p>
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
              <p className="card-sub">
                Personaliza el saludo y define límites a tu medida. Todo es opcional.
              </p>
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
              <p className="field-hint">Opcional. Lo comparamos con todos tus gastos del mes.</p>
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
              <p className="field-hint">Opcional. Seguimiento de tus ingresos de Uber.</p>
            </div>
          </div>

          <div className="settings-save-row">
            <span className={`settings-save-hint ${dirty ? 'is-dirty' : ''}`.trim()}>
              {dirty
                ? 'Tienes cambios sin guardar.'
                : 'Preferencias guardadas en este dispositivo.'}
            </span>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!dirty || saving}
            >
              {saving ? 'Guardando…' : 'Guardar preferencias'}
            </button>
          </div>
        </form>

        {/* Exportar a Excel */}
        <section className="export-card" aria-labelledby="export-title">
          <div className="export-head">
            <span className="export-icon" aria-hidden="true">
              <FileSpreadsheet size={26} />
            </span>
            <div>
              <h2 id="export-title">Exporta todo a Excel</h2>
              <p>
                Descarga un archivo .xlsx real, con estilos, filtros y cinco hojas listas para
                revisar o compartir con tu contador.
              </p>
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
          <p className="export-note">
            Incluye todos los meses registrados. Se genera en tu dispositivo; en iPhone podrás
            compartirlo o guardarlo en Archivos.
          </p>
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
              <p className="card-sub">
                Guarda un archivo con todos tus movimientos y preferencias para restaurarlo
                cuando quieras o pasarlo a otro dispositivo.
              </p>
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
          <p className="backup-note">
            La copia es privada: incluye tus montos y notas. Al restaurar, se reemplazan los
            datos actuales por los del archivo.
          </p>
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
          <p className="backup-note">
            Ruta no usa servidores ni cuentas: todo vive en tu navegador. Si borras los datos
            del sitio o desinstalas la app, se perderán; por eso te recomendamos crear una
            copia de seguridad de vez en cuando.
          </p>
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
              {!standalone ? (
                <p className="card-sub">
                  {ios
                    ? 'Para usarla como app, funciona sin conexión y se abre a pantalla completa:'
                    : 'En tu iPhone, ábrela en Safari y agrégala a la pantalla de inicio:'}
                </p>
              ) : null}
            </div>
          </div>

          {standalone ? (
            <div className="installed-banner">
              <BadgeCheck size={22} aria-hidden="true" />
              <div>
                <strong>¡Listo! Ya estás usando Ruta como app instalada.</strong>
                <span>Se abre a pantalla completa y sigue funcionando sin conexión.</span>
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
                    <p>Si llegaste desde otra app, copia el enlace y ábrelo en Safari.</p>
                  </div>
                </li>
                <li>
                  <span className="step-num" aria-hidden="true">
                    2
                  </span>
                  <div className="step-text">
                    <strong>Toca el botón Compartir</strong>
                    <p>Es el cuadrado con la flecha hacia arriba en la barra de Safari.</p>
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
                    <strong>Elige “Agregar a inicio”</strong>
                    <p>Confirma con “Agregar”. Ruta quedará como una app en tu pantalla de inicio.</p>
                  </div>
                  <span className="step-icon" aria-hidden="true">
                    <SquarePlus size={20} />
                  </span>
                </li>
              </ol>
              <p className="backup-note">
                En Chrome o Edge de computador también puedes instalarla desde el ícono de
                instalación de la barra de direcciones. Ruta necesita HTTPS para instalarse en
                iPhone.
              </p>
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
            <p className="card-sub">
              Elimina todos tus movimientos y preferencias de este dispositivo. Esta acción no
              se puede deshacer.
            </p>
          </div>
          <button type="button" className="btn btn-danger-outline" onClick={onClearAll}>
            <Trash2 size={16} aria-hidden="true" />
            Borrar todo
          </button>
        </section>

        <footer className="settings-footer">
          <span>Ruta 1.2.1</span>
          <span aria-hidden="true">·</span>
          <span>Hecho para tu día a día</span>
        </footer>
      </div>
    </div>
  )
}
