import { useId, useState, type FormEvent } from 'react'
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  CircleAlert,
  Pencil,
  RefreshCw,
  X,
} from 'lucide-react'
import type { CurrencyCode, ExchangeRates, Settings } from '../types'
import {
  CURRENCY_CODES,
  amountToInputValue,
  convertCurrency,
  currencyMeta,
  formatCurrency,
  formatRateLine,
  formatRateValue,
  parseCurrencyAmount,
  rebaseAmountValue,
} from '../lib/currencies'
import { formatDateTime } from '../lib/dates'
import { AmountInput } from './AmountInput'
import { Sheet } from './Sheet'

interface ConverterCardProps {
  settings: Settings
  online: boolean
  ratesRefreshing: boolean
  onRefreshRates: () => Promise<boolean>
  onUpdateRates: (rates: ExchangeRates) => Promise<boolean>
}

interface RatesSheetProps {
  rates: ExchangeRates
  onSubmit: (rates: ExchangeRates) => Promise<boolean>
  onClose: () => void
}

function RatesSheet({ rates, onSubmit, onClose }: RatesSheetProps) {
  const titleId = useId()
  const baseId = useId()
  const [usdRaw, setUsdRaw] = useState(amountToInputValue(rates.usdCop, 'USD'))
  const [cadRaw, setCadRaw] = useState(amountToInputValue(rates.cadCop, 'USD'))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const usdCop = parseCurrencyAmount(usdRaw, 'USD')
    const cadCop = parseCurrencyAmount(cadRaw, 'USD')
    if (!(usdCop > 0) || !(cadCop > 0)) {
      setError('Escribe una tasa mayor a 0 para cada moneda.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const saved = await onSubmit({ usdCop, cadCop })
      if (!saved) setError('No se pudieron guardar las tasas. Intenta de nuevo.')
      else onClose()
    } catch {
      setError('No se pudieron guardar las tasas. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="rates-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Conversión</p>
          <h2 id={titleId} className="sheet-title">
            Tasas de cambio
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <form className="tx-form" onSubmit={handleSubmit} noValidate>
        <div className="sheet-body tx-body">
          <p className="field-hint rates-help">
            Las tasas se actualizan automáticamente desde una fuente pública cuando hay
            conexión. Si no hay conexión, se mantienen las últimas guardadas. También puedes
            editarlas manualmente aquí; se usan para el total general, las equivalencias y el
            convertidor.
          </p>
          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-usd`}>
              1 dólar americano (USD) = ? pesos colombianos
            </label>
            <div className="rate-input-row">
              <span className="rate-prefix">1 USD =</span>
              <AmountInput
                id={`${baseId}-usd`}
                compact
                value={usdRaw}
                onChange={(raw) => {
                  setUsdRaw(raw)
                  if (error) setError(null)
                }}
                ariaLabel="Pesos colombianos por un dólar americano"
                decimals={2}
              />
              <span className="rate-suffix">COP</span>
            </div>
          </div>
          <div className="form-block">
            <label className="field-label" htmlFor={`${baseId}-cad`}>
              1 dólar canadiense (CAD) = ? pesos colombianos
            </label>
            <div className="rate-input-row">
              <span className="rate-prefix">1 CAD =</span>
              <AmountInput
                id={`${baseId}-cad`}
                compact
                value={cadRaw}
                onChange={(raw) => {
                  setCadRaw(raw)
                  if (error) setError(null)
                }}
                ariaLabel="Pesos colombianos por un dólar canadiense"
                decimals={2}
              />
              <span className="rate-suffix">COP</span>
            </div>
          </div>
        </div>
        <div className="sheet-footer tx-footer">
          {error ? (
            <p className="form-error" role="alert">
              <CircleAlert size={16} aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}
          <div className="tx-footer-actions">
            <button type="submit" className="btn btn-primary btn-save" disabled={saving}>
              <Check size={18} aria-hidden="true" />
              {saving ? 'Guardando…' : 'Guardar tasas'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

/** Convertidor de monedas COP/USD/CAD con tasas públicas y edición manual. */
export function ConverterCard({
  settings,
  online,
  ratesRefreshing,
  onRefreshRates,
  onUpdateRates,
}: ConverterCardProps) {
  const rates = settings.exchangeRates
  const [ratesOpen, setRatesOpen] = useState(false)
  const [convAmount, setConvAmount] = useState('100')
  const [convFrom, setConvFrom] = useState<CurrencyCode>('USD')
  const [convTo, setConvTo] = useState<CurrencyCode>('COP')

  const convValue = parseCurrencyAmount(convAmount, convFrom)
  const convResult = convertCurrency(convValue, convFrom, convTo, rates)

  const changeConvFrom = (next: CurrencyCode) => {
    setConvAmount((prev) => rebaseAmountValue(prev, convFrom, next))
    setConvFrom(next)
  }

  const swapCurrencies = () => {
    setConvAmount((prev) => rebaseAmountValue(prev, convFrom, convTo))
    setConvFrom(convTo)
    setConvTo(convFrom)
  }

  return (
    <>
      <section className="card converter-card" aria-labelledby="converter-title">
        <div className="card-head">
          <div>
            <h2 id="converter-title" className="card-title">
              <span className="title-icon">
                <ArrowLeftRight size={17} aria-hidden="true" />
              </span>
              Convertidor de monedas
            </h2>
            <p className="card-sub">Calcula equivalencias entre COP, USD y CAD.</p>
          </div>
          <div className="converter-actions">
            <button
              type="button"
              className="text-btn converter-refresh"
              onClick={() => void onRefreshRates()}
              disabled={ratesRefreshing}
            >
              <RefreshCw
                size={13}
                className={ratesRefreshing ? 'is-spinning' : undefined}
                aria-hidden="true"
              />
              {ratesRefreshing ? 'Actualizando…' : 'Actualizar'}
            </button>
            <button
              type="button"
              className="text-btn converter-edit-rates"
              onClick={() => setRatesOpen(true)}
            >
              <Pencil size={13} aria-hidden="true" />
              Editar tasas
            </button>
          </div>
        </div>

        <div className="converter-amount">
          <label className="field-label" htmlFor="converter-amount-input">
            Monto a convertir
          </label>
          <AmountInput
            id="converter-amount-input"
            compact
            value={convAmount}
            onChange={setConvAmount}
            ariaLabel="Monto a convertir"
            decimals={convFrom === 'COP' ? 0 : 2}
            symbol={currencyMeta(convFrom).symbol}
          />
        </div>

        <div className="converter-row">
          <div className="converter-select-field">
            <label className="field-label" htmlFor="converter-from">
              De
            </label>
            <div className="select-wrap">
              <select
                id="converter-from"
                className="input select-input"
                value={convFrom}
                onChange={(event) => changeConvFrom(event.target.value as CurrencyCode)}
              >
                {CURRENCY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code} · {currencyMeta(code).symbol}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="select-caret" aria-hidden="true" />
            </div>
          </div>
          <button
            type="button"
            className="icon-btn converter-swap"
            onClick={swapCurrencies}
            aria-label="Invertir monedas"
          >
            <ArrowLeftRight size={17} aria-hidden="true" />
          </button>
          <div className="converter-select-field">
            <label className="field-label" htmlFor="converter-to">
              A
            </label>
            <div className="select-wrap">
              <select
                id="converter-to"
                className="input select-input"
                value={convTo}
                onChange={(event) => setConvTo(event.target.value as CurrencyCode)}
              >
                {CURRENCY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code} · {currencyMeta(code).symbol}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="select-caret" aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="converter-result" aria-live="polite">
          <span>{formatCurrency(convValue, convFrom)} =</span>
          <strong>{formatCurrency(convResult, convTo)}</strong>
          <small>{formatRateLine(convFrom, convTo, rates)}</small>
        </div>

        <div className="converter-rates-line">
          <span>1 USD = {formatRateValue(rates.usdCop, 'COP')}</span>
          <span>1 CAD = {formatRateValue(rates.cadCop, 'COP')}</span>
        </div>
        <p className="rates-status" role="status">
          {!online
            ? 'Sin conexión: se usan las últimas tasas guardadas.'
            : ratesRefreshing
              ? 'Consultando tasas públicas…'
              : settings.exchangeRatesUpdatedAt
                ? settings.exchangeRatesSource === 'manual'
                  ? `Tasas editadas manualmente: ${formatDateTime(settings.exchangeRatesUpdatedAt)}`
                  : `Tasas actualizadas: ${formatDateTime(settings.exchangeRatesUpdatedAt)} · ${
                      settings.exchangeRatesSource ?? 'fuente pública'
                    }`
                : 'Tasas guardadas; aún no se han actualizado.'}
        </p>
      </section>

      {ratesOpen ? (
        <RatesSheet
          rates={rates}
          onSubmit={onUpdateRates}
          onClose={() => setRatesOpen(false)}
        />
      ) : null}
    </>
  )
}
