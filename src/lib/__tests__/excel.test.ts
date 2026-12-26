import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import type { Settings, Transaction } from '../../types'
import { buildWorkbook, excelFilename, XLSX_MIME } from '../excel'
import { EXCEL_SHEETS } from '../excel'

const SETTINGS: Settings = { userName: 'Juan Pérez', monthlyBudget: 1200000, uberGoal: 1000000 }

const TXS: Transaction[] = [
  {
    id: 'u1', type: 'income', amount: 185000, date: '2026-12-23', category: 'uber_viajes', description: 'Turno de la mañana',
    paymentMethod: 'transferencia', source: 'uber', trips: 14, hours: 7.5,
    createdAt: '2026-12-23T15:00:00.000Z', updatedAt: '2026-12-23T15:00:00.000Z',
  },
  {
    id: 'o1', type: 'income', amount: 620000, date: '2026-12-15', category: 'salario', description: 'Quincena',
    paymentMethod: 'transferencia', source: 'other',
    createdAt: '2026-12-15T15:00:00.000Z', updatedAt: '2026-12-15T15:00:00.000Z',
  },
  {
    id: 'g1', type: 'expense', amount: 45000, date: '2026-12-23', category: 'gasolina', description: 'Tanqueada',
    paymentMethod: 'efectivo', scope: 'work',
    createdAt: '2026-12-23T15:10:00.000Z', updatedAt: '2026-12-23T15:10:00.000Z',
  },
  {
    id: 'g2', type: 'expense', amount: 750000, date: '2026-12-20', category: 'arriendo', description: 'Arriendo diciembre',
    paymentMethod: 'transferencia', scope: 'personal',
    createdAt: '2026-12-20T15:00:00.000Z', updatedAt: '2026-12-20T15:00:00.000Z',
  },
  {
    id: 'u2', type: 'income', amount: 410000, date: '2026-11-28', category: 'uber_viajes', description: 'Turno de noviembre',
    paymentMethod: 'transferencia', source: 'uber', trips: 30, hours: 16,
    createdAt: '2026-11-28T15:00:00.000Z', updatedAt: '2026-11-28T15:00:00.000Z',
  },
  {
    id: 'g3', type: 'expense', amount: 38000, date: '2026-11-10', category: 'gasolina', description: 'Tanqueada',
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

describe('reporte Excel', () => {
  it('genera un .xlsx con las 5 hojas esperadas y metadatos', async () => {
    const wb = await roundTrip(TXS)
    expect(wb.worksheets.map((w) => w.name)).toEqual([...EXCEL_SHEETS])
    expect(wb.title).toBe('Reporte financiero Ruta')
    expect(wb.creator).toContain('Ruta')
    expect(XLSX_MIME).toContain('spreadsheetml')
    expect(excelFilename(new Date(2026, 11, 23))).toBe('Ruta_Finanzas_2026-12-23.xlsx')
  })

  it('Resumen contiene los indicadores correctos', async () => {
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
    expect(byLabel.get('Ingresos Uber Moto')).toBe(595000)
    expect(byLabel.get('Otros ingresos')).toBe(620000)
    expect(byLabel.get('Gastos de trabajo')).toBe(83000)
    expect(byLabel.get('Gastos personales')).toBe(750000)
    expect(byLabel.get('Ganancia real Uber Moto')).toBe(512000)
    expect(byLabel.get('Viajes Uber Moto')).toBe(44)
    expect(byLabel.get('Ingreso promedio por viaje')).toBe(Math.round(595000 / 44))
    expect(byLabel.get('Horas conectado')).toBe(23.5)
    expect(byLabel.get('Ingreso promedio por hora')).toBe(Math.round(595000 / 23.5))
    expect(byLabel.get('Movimientos registrados')).toBe(6)
    // Formato de moneda aplicado
    expect(ws.getCell('B7').numFmt).toContain('#,##0')
    // Tablas de categorías
    const text = []
    for (let r = 20; r <= ws.rowCount; r++) {
      for (let c = 1; c <= 5; c++) {
        const v = ws.getCell(r, c).value
        if (v !== null && v !== undefined) text.push(String(v))
      }
    }
    expect(text.join(' | ')).toContain('Arriendo / Hogar')
    expect(text.join(' | ')).toContain('Gasolina')
    expect(text.join(' | ')).toContain('Salario')
  })

  it('Movimientos lista todo en orden cronológico con filtros y totales', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Movimientos')!
    expect(valuesOf(ws, 4).slice(0, 8)).toEqual([
      'Fecha', 'Mes', 'Tipo', 'Categoría', 'Descripción', 'Método de pago', 'Origen / Ámbito', 'Monto (COP)',
    ])
    // orden ascendente: 2026-11-10 primero, 2026-12-23 último
    expect(valuesOf(ws, 5).slice(0, 8)).toEqual([
      '2026-11-10', 'nov 2026', 'Gasto', 'Gasolina', 'Tanqueada', 'Efectivo', 'Trabajo · Uber Moto', 38000,
    ])
    expect(valuesOf(ws, 6).slice(0, 8)).toEqual([
      '2026-11-28', 'nov 2026', 'Ingreso', 'Viajes', 'Turno de noviembre', 'Transferencia', 'Uber Moto', 410000,
    ])
    expect(valuesOf(ws, 9).slice(0, 8)).toEqual([
      '2026-12-23', 'dic 2026', 'Ingreso', 'Viajes', 'Turno de la mañana', 'Transferencia', 'Uber Moto', 185000,
    ])
    expect(valuesOf(ws, 9)).toContain(14) // viajes
    expect(valuesOf(ws, 9)).toContain(7.5) // horas
    expect(valuesOf(ws, 10).slice(0, 4)).toEqual(['2026-12-23', 'dic 2026', 'Gasto', 'Gasolina'])
    // Fila de totales con fórmulas
    expect(valuesOf(ws, 11).slice(7, 10)).toEqual([
      '=SUM(H5:H10)', '=SUM(I5:I10)', '=SUM(J5:J10)',
    ])
    expect(ws.autoFilter).toBe('A4:K10')
    expect(ws.views[0].state).toBe('frozen')
    expect(ws.views[0].showGridLines).toBe(false)
  })

  it('Uber Moto separa ingresos Uber y gastos de trabajo', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Uber Moto')!
    const flat = []
    for (let r = 1; r <= ws.rowCount; r++) {
      for (let c = 1; c <= 8; c++) {
        const v = ws.getCell(r, c).value
        if (v !== null && v !== undefined) flat.push(v)
      }
    }
    expect(flat).toContain('Uber Moto · Detalle y rentabilidad')
    expect(flat).toContain(185000)
    expect(flat).toContain(410000)
    expect(flat).toContain(45000)
    expect(flat).toContain(38000)
    // No debe incluir gastos personales en la tabla de gastos de trabajo
    expect(flat).not.toContain(750000)
    // Totales con fórmulas
    const formulas = flat.filter((v) => typeof v === 'object' && v && 'formula' in v).map((v) => (v as { formula: string }).formula)
    expect(formulas.some((f) => f.startsWith('SUM('))).toBe(true)
  })

  it('Mensual rellena meses vacíos y suma totales', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Mensual')!
    // nov 2026, dic 2026, TOTAL
    expect(valuesOf(ws, 5).slice(0, 13)).toEqual([
      'nov 2026', 410000, 38000, 372000, 410000, 0, 38000, 0, 372000, 30, 16, 13667, 25625,
    ])
    expect(valuesOf(ws, 6).slice(0, 13)).toEqual([
      'dic 2026', 805000, 795000, 10000, 185000, 620000, 45000, 750000, 140000, 14, 7.5, 13214, 24667,
    ])
    const total = valuesOf(ws, 7)
    expect(total[0]).toBe('TOTAL')
    expect(total[1]).toBe(1215000)
    expect(total[2]).toBe(833000)
    expect(total[3]).toBe(382000)
    expect(total[4]).toBe(595000)
    expect(total[8]).toBe(512000)
    expect(total[9]).toBe(44)
    expect(total[11]).toBe(Math.round(595000 / 44))
    expect(total[12]).toBe(Math.round(595000 / 23.5))
    expect(ws.autoFilter).toBe('A4:M6')
  })

  it('Categorías agrupa por mes, tipo y categoría', async () => {
    const wb = await roundTrip(TXS)
    const ws = wb.getWorksheet('Categorías')!
    expect(valuesOf(ws, 5).slice(0, 5)).toEqual(['nov 2026', 'Gasto', 'Trabajo · Uber Moto', 'Gasolina', 1])
    expect(ws.getCell('G5').numFmt).toBe('0.0%')
    expect(ws.getCell('G5').value).toBe(1)
    const flat = []
    for (let r = 5; r <= ws.rowCount; r++) flat.push(ws.getCell(r, 4).value)
    expect(flat).toEqual(expect.arrayContaining(['Arriendo / Hogar', 'Salario', 'Viajes', 'Gasolina']))
    expect(ws.autoFilter).toBe(`A4:G${ws.rowCount}`)
  })

  it('exporta un libro válido aunque no haya movimientos', async () => {
    const wb = await roundTrip([], SETTINGS)
    expect(wb.worksheets.map((w) => w.name)).toEqual([...EXCEL_SHEETS])
    const mov = wb.getWorksheet('Movimientos')!
    expect(String(mov.getCell('A5').value)).toContain('Sin movimientos registrados')
    expect(mov.autoFilter).toBeUndefined()
    const resumen = wb.getWorksheet('Resumen')!
    expect(resumen.getCell('B7').value).toBe(0)
    const mensual = wb.getWorksheet('Mensual')!
    expect(String(mensual.getCell('A5').value)).toContain('Sin movimientos registrados')
    const categorias = wb.getWorksheet('Categorías')!
    expect(String(categorias.getCell('A5').value)).toContain('Sin movimientos registrados')
  })
})
