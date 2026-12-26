import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchExchangeRates, parseRatesPayload } from '../rates'

describe('tasas de cambio públicas', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('interpreta la respuesta de open.er-api.com (v6)', () => {
    const parsed = parseRatesPayload(
      {
        result: 'success',
        base_code: 'USD',
        time_last_update_unix: 1798243351,
        rates: { USD: 1, COP: 3427.81749, CAD: 1.434862 },
      },
      'open.er-api.com',
    )
    expect(parsed).not.toBeNull()
    expect(parsed?.rates).toEqual({ usdCop: 3427.8175, cadCop: 2388.9527 })
    expect(parsed?.source).toBe('open.er-api.com')
    expect(parsed?.updatedAt).toBe(new Date(1798243351 * 1000).toISOString())
  })

  it('interpreta exchangerate-api v4 y currency-api', () => {
    const v4 = parseRatesPayload(
      { base: 'USD', date: '2026-12-26', rates: { COP: 4000, CAD: 1.3793103448 } },
      'exchangerate-api.com',
    )
    expect(v4?.rates).toEqual({ usdCop: 4000, cadCop: 2900 })
    expect(v4?.updatedAt).toBe('2026-12-26T12:00:00.000Z')

    const fawaz = parseRatesPayload(
      { date: '2026-12-26', usd: { cop: 3402.77145666, cad: 1.43409517 } },
      'currency-api',
    )
    expect(fawaz?.rates).toEqual({ usdCop: 3402.7715, cadCop: 2372.7654 })
    expect(fawaz?.source).toBe('currency-api')
  })

  it('rechaza respuestas incompletas o inválidas', () => {
    expect(parseRatesPayload(null, 'x')).toBeNull()
    expect(parseRatesPayload({ rates: { COP: 4000 } }, 'x')).toBeNull()
    expect(parseRatesPayload({ rates: { COP: 0, CAD: 1 } }, 'x')).toBeNull()
    expect(parseRatesPayload({ rates: { COP: -10, CAD: 1 } }, 'x')).toBeNull()
    expect(parseRatesPayload({ usd: { cop: 'abc', cad: 1 } }, 'x')).toBeNull()
  })

  it('usa la siguiente fuente pública si la primera falla', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('sin red'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          base: 'USD',
          date: '2026-12-26',
          rates: { COP: 4000, CAD: 1.3793103448 },
        }),
      })
    vi.stubGlobal('fetch', fetchMock)
    const result = await fetchExchangeRates()
    expect(result.source).toBe('exchangerate-api.com')
    expect(result.rates).toEqual({ usdCop: 4000, cadCop: 2900 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('falla si ninguna fuente responde', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await expect(fetchExchangeRates()).rejects.toThrow('offline')
  })
})
