import type { ExchangeRates } from '../types'
import { roundRate } from './currencies'

export interface FetchedRates {
  rates: ExchangeRates
  /** Fecha ISO de la última publicación de la fuente (o del momento de consulta). */
  updatedAt: string
  /** Nombre corto de la fuente pública usada. */
  source: string
}

interface RateEndpoint {
  url: string
  source: string
}

/**
 * Fuentes públicas gratuitas con CORS habilitado. Se intentan en orden:
 * si una falla o no responde a tiempo, se pasa a la siguiente.
 */
export const RATE_ENDPOINTS: RateEndpoint[] = [
  { url: 'https://open.er-api.com/v6/latest/USD', source: 'open.er-api.com' },
  { url: 'https://api.exchangerate-api.com/v4/latest/USD', source: 'exchangerate-api.com' },
  {
    url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
    source: 'currency-api',
  },
]

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function positiveNumber(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}

function payloadDate(data: Record<string, unknown>): string | null {
  if (typeof data.time_last_update_unix === 'number' && Number.isFinite(data.time_last_update_unix)) {
    const d = new Date(data.time_last_update_unix * 1000)
    if (!Number.isNaN(d.getTime())) return d.toISOString()
  }
  if (typeof data.time_last_update_utc === 'string') {
    const d = new Date(data.time_last_update_utc)
    if (!Number.isNaN(d.getTime())) return d.toISOString()
  }
  if (typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
    const d = new Date(`${data.date}T12:00:00.000Z`)
    if (!Number.isNaN(d.getTime())) return d.toISOString()
  }
  return null
}

/**
 * Interpreta la respuesta de cualquiera de las fuentes soportadas.
 * Todas se normalizan a: cuántos COP vale 1 USD y cuántos COP vale 1 CAD.
 */
export function parseRatesPayload(data: unknown, source: string): FetchedRates | null {
  if (!isRecord(data)) return null

  let cop: number | null = null
  let cad: number | null = null
  if (isRecord(data.rates)) {
    cop = positiveNumber(data.rates.COP)
    cad = positiveNumber(data.rates.CAD)
  } else if (isRecord(data.usd)) {
    cop = positiveNumber(data.usd.cop)
    cad = positiveNumber(data.usd.cad)
  }
  if (cop === null || cad === null) return null

  const usdCop = roundRate(cop)
  const cadCop = roundRate(cop / cad)
  if (!(usdCop > 0) || !(cadCop > 0) || usdCop > 1_000_000 || cadCop > 1_000_000) return null

  return {
    rates: { usdCop, cadCop },
    updatedAt: payloadDate(data) ?? new Date().toISOString(),
    source,
  }
}

/** Consulta las tasas públicas actuales; lanza un error si todas las fuentes fallan. */
export async function fetchExchangeRates(signal?: AbortSignal): Promise<FetchedRates> {
  let lastError: unknown = null
  for (const endpoint of RATE_ENDPOINTS) {
    if (signal?.aborted) break
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    const onAbort = () => controller.abort()
    signal?.addEventListener('abort', onAbort, { once: true })
    try {
      const response = await fetch(endpoint.url, {
        signal: controller.signal,
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data: unknown = await response.json()
      const parsed = parseRatesPayload(data, endpoint.source)
      if (!parsed) throw new Error('Respuesta de tasas inválida')
      return parsed
    } catch (error) {
      lastError = error
    } finally {
      clearTimeout(timeout)
      signal?.removeEventListener('abort', onAbort)
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('No se pudieron obtener las tasas de cambio')
}
