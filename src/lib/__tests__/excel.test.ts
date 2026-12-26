import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import type { Settings, Transaction } from '../../types'
import { EXCEL_SHEETS, buildWorkbook, excelFilename, XLSX_MIME } from '../excel'

const SETTINGS: Settings = {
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
}

const TXS: Transaction[] = [
  {
    id: 'u1', type: 'income', amount: 185000, currency: 'COP', date: '2026-12-23', category: 'uber_viajes', description: 'Turno de la mañana',
    paymentMethod: 'transferencia', source: 'uber',
    createdAt: '2026-12-23T15:00:00.000Z', updatedAt: '2026-12-23T15:00:00.000Z',
  },
  {
    id: 'o1', type: 'income', amount: 620000, currency: 'COP', date: '2026-12-15', category: 'salario', description: 'Quincena',
    paymentMethod: 'transferencia', source: 'other',
    createdAt: '2026-12-15T15:00:00.000Z', updatedAt: '2026-12-15T15:00:00.000Z',
  },
  {
    id: 'g1', type: 'expense', amount: 45000, currency: 'COP', date: '2026-12-23', category: 'gasolina', description: 'Tanqueada',
    paymentMethod: 'efectivo', scope: 'work',
    createdAt: '2026-12-23T15:10:00.000Z', updatedAt: '2026-12-23T15:10:00.000Z',
  },
  {
    id: 'g2', type: 'expense', amount: 750000, currency: 'COP', date: '2026-12-20', category: 'arriendo', description: 'Arriendo diciembre',
    paymentMethod: 'transferencia', scope: 'personal',
    createdAt: '2026-12-20T15:00:00.000Z', updatedAt: '2026-12-20T15:00:00.000Z',
  },
  {
    id: 'u2', type: 'income', amount: 410000, currency: 'COP', date: '2026-11-28', category: 'uber_viajes', description: 'Turno de noviembre',
    paymentMethod: 'transferencia', source: 'uber',
    createdAt: '2026-11-28T15:00:00.000Z', updatedAt: '2026-11-28T15:00:00.000Z',
  },
  {
    id: 'g3', type: 'expense', amount: 38000, currency: 'COP', date: '2026-11-10', category: 'gasolina', description: 'Tanqueada',
    paymentMethod: 'efectivo', scope: 'work',
    createdAt: '2026-11-10T15:00:00.000Z', updatedAt: '2026-11-10T15:00:00.000Z',
  },
]

async function roundTrip(transactions: Transaction[], settings: Settings = SETTINGS) {
  const wb = new ExcelJS.Workbook()
  buildWorkbook(wb, transactions, settings)
  const buffer = await wb.xlsx.writeBuffer()
  expect(buffer.byteLength).toBeGreaterThan(5000)
  const wb2 = new ExcelJS.Workbook()
  await wb2.xlsx.load(buffer)
  return wb2
}

function valuesOf(ws: ExcelJS.Worksheet, row: number): unknown[] {
  const out: unknown[] = []
  for (let c = 1; c <= ws.columnCount; c++) {
    const v = ws.getCell(row, c).value
    if (v && typeof v === 'object' && 'formula' in v) out.push(`=${(v as { formula: string }).formula}`)
    else if (v instanceof Date) out.push(v.toISOString().slice(0, 10))
    else out.push(v)
  }
  return out
}

function findRow(ws: ExcelJS.Worksheet, col: number, value: string): number {
  for (let r = 1; r <= ws.rowCount; r++) {
    if (ws.getCell(r, col).value === value) return r
  }
  return -1
}

describe('reporte Excel', () => {
  it('genera un .xlsx con las 7 hojas esperadas y metadatos', async () => {
    const wb = await roundTrip(TXS)
    expect(wb.worksheets.map((w) => w.name)).toEqual([...EXCEL_SHEETS])
    expect(EXCEL_SHEETS).toEqual(['Resumen', 'Movimientos', 'Uber', 'Mensual', 'Categorías', 'Monedas', 'Cuentas'])
    expect(wb.title).toBe('Reporte financiero Ruta')
    expect(wb.creator).toContain('Ruta')
    expect(XLSX_MIME).toContain('spreadsheetml')
    expect(excelFilename(new Date(2026, 11, 23))).toBe('Ruta_Finanzas_2026-12-23.xlsx')
  })

  it('Resumen: cada ingreso de Uber cuenta como un viaje y no hay métricas de horas', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Resumen')!
    expect(ws.getCell('A1').value).toBe('Ruta · Reporte financiero')
    expect(String(ws.getCell('A2').value)).toContain('Reporte de Juan Pérez')
    expect(String(ws.getCell('A2').value)).toContain('6 movimientos')
    const byLabel = new Map<string, unknown>()
    for (let r = 7; r <= 20; r++) {
      const label = ws.getCell(r, 1).value
      if (typeof label === 'string') byLabel.set(label, ws.getCell(r, 2).value)
    }
    expect(byLabel.get('Total ingresos')).toBe(1215000)
    expect(byLabel.get('Total gastos')).toBe(833000)
    expect(byLabel.get('Balance neto')).toBe(382000)
    expect(byLabel.get('Ingresos Uber')).toBe(595000)
    expect(byLabel.get('Otros ingresos')).toBe(620000)
    expect(byLabel.get('Gastos de trabajo')).toBe(83000)
    expect(byLabel.get('Gastos personales')).toBe(750000)
    expect(byLabel.get('Ganancia real Uber')).toBe(512000)
    // Viajes = número de ingresos de Uber (u1 y u2), no una suma manual
    expect(byLabel.get('Viajes Uber')).toBe(2)
    expect(byLabel.get('Ingreso promedio por viaje')).toBe(Math.round(595000 / 2))
    expect(byLabel.has('Horas conectado')).toBe(false)
    expect(byLabel.has('Ingreso promedio por hora')).toBe(false)
    expect(byLabel.get('Movimientos registrados')).toBe(6)
    expect(ws.getCell('B7').numFmt).toContain('#,##0')
    const text: string[] = []
    for (let r = 18; r <= ws.rowCount; r++) {
      for (let c = 1; c <= 5; c++) {
        const v = ws.getCell(r, c).value
        if (v !== null && v !== undefined) text.push(String(v))
      }
    }
    expect(text.join(' | ')).toContain('Arriendo / Hogar')
    expect(text.join(' | ')).toContain('Gasolina')
    expect(text.join(' | ')).toContain('Salario')
  })

  it('Movimientos lista todo en orden cronológico sin columnas de viajes/horas', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Movimientos')!
    expect(valuesOf(ws, 4).slice(0, 10)).toEqual([
      'Fecha', 'Mes', 'Tipo', 'Categoría', 'Descripción', 'Cuenta', 'Origen / Ámbito', 'Moneda', 'Monto', 'Registrado',
    ])
    expect(valuesOf(ws, 5).slice(0, 9)).toEqual([
      '2026-11-10', 'nov 2026', 'Gasto', 'Gasolina', 'Tanqueada', 'Efectivo', 'Trabajo · Uber', 'COP', 38000,
    ])
    expect(valuesOf(ws, 6).slice(0, 9)).toEqual([
      '2026-11-28', 'nov 2026', 'Ingreso', 'Uber', 'Turno de noviembre', 'Banco', 'Uber', 'COP', 410000,
    ])
    expect(valuesOf(ws, 9).slice(0, 9)).toEqual([
      '2026-12-23', 'dic 2026', 'Ingreso', 'Uber', 'Turno de la mañana', 'Banco', 'Uber', 'COP', 185000,
    ])
    expect(valuesOf(ws, 10).slice(0, 4)).toEqual(['2026-12-23', 'dic 2026', 'Gasto', 'Gasolina'])
    // 10 columnas: sin Viajes ni Horas por fila
    expect(valuesOf(ws, 9)).toHaveLength(10)
    expect(valuesOf(ws, 9)).not.toContain(14)
    expect(valuesOf(ws, 9)).not.toContain(7.5)
    // Total separado por moneda (solo COP en estos datos)
    expect(valuesOf(ws, 11)[0]).toBe('TOTAL COP (6 movimientos)')
    expect(valuesOf(ws, 11)[7]).toBe('COP')
    expect(valuesOf(ws, 11)[8]).toBe('=SUMIF(H5:H10,"COP",I5:I10)')
    expect((ws.getCell('I11').value as { result: number }).result).toBe(2048000)
    expect(ws.autoFilter).toBe('A4:J10')
    expect(ws.views[0].state).toBe('frozen')
    expect(ws.views[0].showGridLines).toBe(false)
  })

  it('La hoja Uber cuenta viajes por registros y conserva gastos de trabajo', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Uber')!
    const tripsRow = findRow(ws, 1, 'Viajes realizados')
    expect(tripsRow).toBeGreaterThan(0)
    expect(ws.getCell(tripsRow, 4).value).toBe(2)
    const avgRow = findRow(ws, 1, 'Ingreso promedio por viaje')
    expect(ws.getCell(avgRow, 4).value).toBe(297500)
    expect(findRow(ws, 1, 'Horas conectado')).toBe(-1)
    expect(findRow(ws, 1, 'Ingreso promedio por hora')).toBe(-1)

    const flat: unknown[] = []
    for (let r = 1; r <= ws.rowCount; r++) {
      for (let c = 1; c <= 8; c++) {
        const v = ws.getCell(r, c).value
        if (v !== null && v !== undefined) flat.push(v)
      }
    }
    expect(flat).toContain('Uber · Detalle y rentabilidad')
    expect(flat).toContain(185000)
    expect(flat).toContain(410000)
    expect(flat).toContain(45000)
    expect(flat).toContain(38000)
    expect(flat).not.toContain(750000)
    const formulas = flat
      .filter((v) => typeof v === 'object' && v && 'formula' in v)
      .map((v) => (v as { formula: string }).formula)
    expect(formulas.some((f) => f.startsWith('SUM('))).toBe(true)
  })

  it('Mensual cuenta viajes por ingresos de Uber y elimina horas', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Mensual')!
    expect(valuesOf(ws, 4).slice(0, 11)).toEqual([
      'Mes', 'Ingresos', 'Gastos', 'Balance', 'Ingresos Uber', 'Otros ingresos',
      'Gastos trabajo', 'Gastos personales', 'Ganancia real Uber', 'Viajes', 'Promedio por viaje',
    ])
    expect(valuesOf(ws, 5).slice(0, 11)).toEqual([
      'nov 2026', 410000, 38000, 372000, 410000, 0, 38000, 0, 372000, 1, 410000,
    ])
    expect(valuesOf(ws, 6).slice(0, 11)).toEqual([
      'dic 2026', 805000, 795000, 10000, 185000, 620000, 45000, 750000, 140000, 1, 185000,
    ])
    const total = valuesOf(ws, 7)
    expect(total[0]).toBe('TOTAL')
    expect(total[1]).toBe(1215000)
    expect(total[2]).toBe(833000)
    expect(total[3]).toBe(382000)
    expect(total[4]).toBe(595000)
    expect(total[8]).toBe(512000)
    expect(total[9]).toBe(2)
    expect(total[10]).toBe(Math.round(595000 / 2))
    expect(total).toHaveLength(11)
    expect(ws.autoFilter).toBe('A4:K6')
  })

  it('Categorías agrupa por mes, tipo y categoría', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Categorías')!
    expect(valuesOf(ws, 5).slice(0, 5)).toEqual(['nov 2026', 'Gasto', 'Trabajo · Uber', 'Gasolina', 1])
    expect(ws.getCell('G5').numFmt).toBe('0.0%')
    expect(ws.getCell('G5').value).toBe(1)
    const flat = []
    for (let r = 5; r <= ws.rowCount; r++) flat.push(ws.getCell(r, 4).value)
    expect(flat).toEqual(expect.arrayContaining(['Arriendo / Hogar', 'Salario', 'Uber', 'Gasolina']))
    expect(ws.autoFilter).toBe(`A4:G${ws.rowCount}`)
  })

  it('Monedas: tasas, totales por moneda y total general convertido', async () => {
    const settings: Settings = {
      ...SETTINGS,
      exchangeRates: { usdCop: 4000, cadCop: 3000 },
    }
    const mixed: Transaction[] = [
      ...TXS,
      {
        id: 'usd1', type: 'income', amount: 100, currency: 'USD', date: '2026-12-24', category: 'salario', description: 'Pago USD',
        paymentMethod: 'transferencia', source: 'other',
        createdAt: '2026-12-24T15:00:00.000Z', updatedAt: '2026-12-24T15:00:00.000Z',
      },
      {
        id: 'cad1', type: 'expense', amount: 40.5, currency: 'CAD', date: '2026-12-24', category: 'ocio', description: 'Cena CAD',
        paymentMethod: 'tarjeta', scope: 'personal',
        createdAt: '2026-12-24T16:00:00.000Z', updatedAt: '2026-12-24T16:00:00.000Z',
      },
    ]
    const wb = await roundTrip(mixed, settings)
    const ws = wb.getWorksheet('Monedas')!
    expect(ws.getCell('A1').value).toBe('Monedas')
    const flat: unknown[] = []
    for (let r = 1; r <= ws.rowCount; r++) {
      for (let c = 1; c <= 7; c++) {
        const v = ws.getCell(r, c).value
        if (v !== null && v !== undefined) flat.push(v)
      }
    }
    expect(flat).toContain('USD · Dólar americano')
    expect(flat).toContain('CAD · Dólar canadiense')
    expect(flat).toContain('COP · Peso colombiano')
    expect(flat).toContain('TOTAL GENERAL (en COP)')
    const usdRow = findRow(ws, 1, 'USD · Dólar americano')
    expect(ws.getCell(usdRow, 2).value).toBe(100)
    expect(ws.getCell(usdRow, 3).value).toBe(0)
    expect(ws.getCell(usdRow, 4).value).toBe(100)
    expect(ws.getCell(usdRow, 5).value).toBe(400000)
    const cadRow = findRow(ws, 1, 'CAD · Dólar canadiense')
    expect(ws.getCell(cadRow, 2).value).toBe(0)
    expect(ws.getCell(cadRow, 3).value).toBe(40.5)
    expect(ws.getCell(cadRow, 4).value).toBe(-40.5)
    expect(ws.getCell(cadRow, 5).value).toBe(-121500)
    const copRow = findRow(ws, 1, 'COP · Peso colombiano')
    expect(ws.getCell(copRow, 4).value).toBe(382000)
    // Total general: 382.000 + 100*4000 - 40.5*3000 = 660.500
    const totalRow = findRow(ws, 1, 'TOTAL GENERAL (en COP)')
    expect(totalRow).toBeGreaterThan(0)
    expect(ws.getCell(totalRow, 5).value).toBe(660500)
    // Movimientos: el total en COP incluye la conversión de USD y CAD
    const mov = wb.getWorksheet('Movimientos')!
    const movFlat: unknown[] = []
    for (let r = 1; r <= mov.rowCount; r++) {
      for (let c = 1; c <= 10; c++) {
        const v = mov.getCell(r, c).value
        if (v !== null && v !== undefined) movFlat.push(v)
      }
    }
    expect(movFlat).toContain('USD')
    expect(movFlat).toContain('CAD')
    expect(movFlat).toContain(100)
    expect(movFlat).toContain(40.5)
    // Resumen convierte a COP: 1.215.000 + 100*4000 = 1.615.000; gastos 833.000 + 40.5*3000 = 954.500
    const resumen = wb.getWorksheet('Resumen')!
    expect(resumen.getCell('B7').value).toBe(1215000 + 400000)
    expect(resumen.getCell('B8').value).toBe(833000 + 121500)
  })

  it('Cuentas: saldos por cuenta, total en físico/cuentas, transferencias y ajustes', async () => {
    const settings: Settings = {
      ...SETTINGS,
      accountTransfers: [
        { id: 'tr_1', fromAccountId: 'cash', toAccountId: 'nu', amount: 50000, currency: 'COP', date: '2026-12-24', note: 'Paso a Nu', createdAt: '2026-12-24T12:00:00.000Z' },
      ],
      accountAdjustments: [
        { id: 'adj_1', accountId: 'cash', amount: 200000, currency: 'COP', date: '2026-12-01', note: 'Saldo inicial', createdAt: '2026-12-01T12:00:00.000Z' },
      ],
    }
    const txs: Transaction[] = [
      {
        id: 'nu1', type: 'income', amount: 300000, currency: 'COP', date: '2026-12-23', category: 'salario', description: 'Pago a Nu',
        paymentMethod: 'nu', source: 'other',
        createdAt: '2026-12-23T15:00:00.000Z', updatedAt: '2026-12-23T15:00:00.000Z',
      },
      {
        id: 'cash1', type: 'expense', amount: 20000, currency: 'COP', date: '2026-12-23', category: 'alimentacion', description: 'Almuerzo',
        paymentMethod: 'efectivo', scope: 'personal',
        createdAt: '2026-12-23T16:00:00.000Z', updatedAt: '2026-12-23T16:00:00.000Z',
      },
    ]
    const wb = await roundTrip(txs, settings)
    const ws = wb.getWorksheet('Cuentas')!
    expect(ws.getCell('A1').value).toBe('Cuentas y transferencias')
    const flat: unknown[] = []
    for (let r = 1; r <= ws.rowCount; r++) {
      for (let c = 1; c <= 7; c++) {
        const v = ws.getCell(r, c).value
        if (v !== null && v !== undefined) flat.push(v)
      }
    }
    expect(flat).toContain('Efectivo')
    expect(flat).toContain('Nu')
    expect(flat).toContain('TOTAL EN FÍSICO (COP)')
    expect(flat).toContain('TOTAL EN CUENTAS (COP)')
    expect(flat).toContain('TOTAL GENERAL (COP)')
    expect(flat).toContain('Paso a Nu')
    expect(flat).toContain('Saldo inicial')
    // Efectivo: 200.000 ajuste - 20.000 gasto - 50.000 transferencia = 130.000
    // Nu: 300.000 ingreso + 50.000 transferencia = 350.000
    const cashRow = findRow(ws, 1, 'Efectivo')
    expect(ws.getCell(cashRow, 4).value).toBe(130000)
    const nuRow = findRow(ws, 1, 'Nu')
    expect(ws.getCell(nuRow, 4).value).toBe(350000)
    const totalRow = findRow(ws, 1, 'TOTAL GENERAL (COP)')
    expect(ws.getCell(totalRow, 5).value).toBe(480000)
  })

  it('exporta un libro válido aunque no haya movimientos', async () => {
    const wb = await roundTrip([], SETTINGS)
    expect(wb.worksheets.map((w) => w.name)).toEqual([...EXCEL_SHEETS])
    const mov = wb.getWorksheet('Movimientos')!
    expect(String(mov.getCell('A5').value)).toContain('Sin movimientos registrados')
    expect(mov.autoFilter).toBeUndefined()
    expect(wb.getWorksheet('Resumen')!.getCell('B7').value).toBe(0)
    expect(String(wb.getWorksheet('Mensual')!.getCell('A5').value)).toContain('Sin movimientos registrados')
    expect(String(wb.getWorksheet('Categorías')!.getCell('A5').value)).toContain('Sin movimientos registrados')
    const uber = wb.getWorksheet('Uber')!
    expect(String(uber.getCell('A13').value ?? '')).not.toBe('')
  })
})
