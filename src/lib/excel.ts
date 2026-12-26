import type { Settings, Transaction } from '../types'
import {
  categoryMonthRows,
  categoryTotals,
  completeMonthlySeries,
  sortTransactionsAsc,
  summarize,
  type MonthSummary,
} from './calc'
import {
  domainLabel,
  getCategory,
  paymentLabel,
  resolveCategoryForTransaction,
} from './categories'
import { formatDateTime, monthShortYear, toDateKey } from './dates'
import { formatNumber } from './format'

type WS = any
type Row = Record<string, unknown>

export const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const FONT = 'Calibri'
const C = {
  ink: 'FF14201B',
  inkSoft: 'FF31453B',
  lime: 'FFC6F432',
  limeSoft: 'FFEFF8D3',
  bg: 'FFF4F5F0',
  white: 'FFFFFFFF',
  muted: 'FF6B7872',
  line: 'FFE4E8E1',
  soft: 'FFF3F5F0',
  zebra: 'FFFAFBF8',
  income: 'FF0E8F63',
  expense: 'FFD64545',
  amber: 'FFB26A00',
}

const MONEY_FMT = '"$ "#,##0;[Red]-"$ "#,##0'
const INT_FMT = '#,##0'
const DEC_FMT = '#,##0.0'
const PCT_FMT = '0.0%'
const DATE_FMT = 'dd/mm/yyyy'

const solid = (argb: string) => ({
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb },
})

function paintRange(ws: WS, row: number, fromCol: number, toCol: number, argb: string) {
  for (let col = fromCol; col <= toCol; col++) {
    ws.getCell(row, col).fill = solid(argb)
  }
}

function titleBlock(ws: WS, title: string, subtitle: string, lastCol: number) {
  paintRange(ws, 1, 1, lastCol, C.ink)
  ws.mergeCells(1, 1, 1, lastCol)
  const titleCell = ws.getCell(1, 1)
  titleCell.value = title
  titleCell.font = { name: FONT, size: 20, bold: true, color: { argb: C.white } }
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  ws.getRow(1).height = 44

  paintRange(ws, 2, 1, lastCol, C.soft)
  ws.mergeCells(2, 1, 2, lastCol)
  const subCell = ws.getCell(2, 1)
  subCell.value = subtitle
  subCell.font = { name: FONT, size: 10, color: { argb: C.muted } }
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  ws.getRow(2).height = 24

  // Franja fina de marca
  paintRange(ws, 3, 1, lastCol, C.lime)
  ws.getRow(3).height = 4
}

function sectionTitle(ws: WS, row: number, title: string, lastCol: number) {
  paintRange(ws, row, 1, lastCol, C.soft)
  ws.mergeCells(row, 1, row, lastCol)
  const c = ws.getCell(row, 1)
  c.value = title
  c.font = { name: FONT, size: 11, bold: true, color: { argb: C.ink } }
  c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  ws.getRow(row).height = 25
}

function headerCell(ws: WS, row: number, col: number, label: string) {
  const c = ws.getCell(row, col)
  c.value = label
  c.font = { name: FONT, size: 10, bold: true, color: { argb: C.white } }
  c.fill = solid(C.ink)
  c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  c.border = {
    bottom: { style: 'thin', color: { argb: C.ink } },
  }
}

function headerRow(ws: WS, row: number, labels: string[]) {
  labels.forEach((label, index) => headerCell(ws, row, index + 1, label))
  ws.getRow(row).height = 30
}

interface DataCellOptions {
  numFmt?: string
  align?: 'left' | 'right' | 'center'
  bold?: boolean
  italic?: boolean
  color?: string
  size?: number
  wrap?: boolean
  fill?: string
}

function dataCell(
  ws: WS,
  row: number,
  col: number,
  value: unknown,
  opts: DataCellOptions = {},
) {
  const c = ws.getCell(row, col)
  c.value = value
  c.font = {
    name: FONT,
    size: opts.size ?? 10,
    bold: opts.bold ?? false,
    italic: opts.italic ?? false,
    color: { argb: opts.color ?? C.ink },
  }
  c.alignment = {
    vertical: 'middle',
    horizontal: opts.align ?? 'left',
    wrapText: opts.wrap ?? false,
  }
  if (opts.numFmt) c.numFmt = opts.numFmt
  if (opts.fill) c.fill = solid(opts.fill)
  c.border = { bottom: { style: 'thin', color: { argb: C.line } } }
}

function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function excelDate(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00.000Z`)
}

function rowFill(index: number): string {
  return index % 2 === 1 ? C.zebra : C.white
}

function emptyMessage(ws: WS, row: number, lastCol: number, message: string) {
  paintRange(ws, row, 1, lastCol, C.white)
  ws.mergeCells(row, 1, row, lastCol)
  const c = ws.getCell(row, 1)
  c.value = message
  c.font = { name: FONT, size: 10, italic: true, color: { argb: C.muted } }
  c.alignment = { vertical: 'middle', horizontal: 'center' }
  ws.getRow(row).height = 28
}

function totalLabelCell(ws: WS, row: number, label: string, fromCol: number, toCol: number) {
  paintRange(ws, row, fromCol, toCol, C.limeSoft)
  ws.mergeCells(row, fromCol, row, toCol)
  const c = ws.getCell(row, fromCol)
  c.value = label
  c.font = { name: FONT, size: 10, bold: true, color: { argb: C.ink } }
  c.alignment = { vertical: 'middle', horizontal: 'right' }
}

function totalValueCell(
  ws: WS,
  row: number,
  col: number,
  value: unknown,
  numFmt?: string,
  color: string = C.ink,
) {
  const c = ws.getCell(row, col)
  c.value = value
  c.fill = solid(C.limeSoft)
  c.font = { name: FONT, size: 10, bold: true, color: { argb: color } }
  c.alignment = { vertical: 'middle', horizontal: numFmt ? 'right' : 'center' }
  if (numFmt) c.numFmt = numFmt
  c.border = { top: { style: 'thin', color: { argb: C.ink } } }
}

function styleTotalRow(ws: WS, row: number, lastCol: number, height = 24) {
  for (let col = 1; col <= lastCol; col++) {
    const c = ws.getCell(row, col)
    c.fill = solid(C.limeSoft)
    c.font = { name: FONT, size: 10, bold: true, color: { argb: C.ink } }
    c.border = { top: { style: 'thin', color: { argb: C.ink } } }
    c.alignment = { vertical: 'middle', horizontal: 'center' }
  }
  ws.getRow(row).height = height
}

function subtitleText(settings: Settings, count: number): string {
  const who = settings.userName ? `Reporte de ${settings.userName} · ` : ''
  const now = formatDateTime(new Date().toISOString())
  const movements = `${formatNumber(count)} ${count === 1 ? 'movimiento' : 'movimientos'}`
  return `${who}Generado el ${now} · ${movements} · 5 hojas: Resumen, Movimientos, Uber Moto, Mensual y Categorías`
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 1 · Resumen
// ─────────────────────────────────────────────────────────────────────
function buildResumen(wb: any, transactions: Transaction[], settings: Settings) {
  const ws = wb.addWorksheet('Resumen', {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws.properties.tabColor = { argb: C.ink }
  ws.columns = [
    { width: 34 },
    { width: 20 },
    { width: 24 },
    { width: 17 },
    { width: 18 },
  ]
  titleBlock(ws, 'Ruta · Reporte financiero', subtitleText(settings, transactions.length), 5)

  const all = summarize(transactions)
  let r = 5
  sectionTitle(ws, r, 'Indicadores generales · todos los meses', 5)
  r += 1
  ws.getRow(r).height = 22
  const headerLabels = ['Indicador', 'Valor', 'Detalle']
  headerCell(ws, r, 1, headerLabels[0])
  headerCell(ws, r, 2, headerLabels[1])
  ws.mergeCells(r, 3, r, 5)
  headerCell(ws, r, 3, headerLabels[2])
  r += 1

  const kpis: {
    label: string
    value: number | string
    fmt?: string
    note: string
    color?: string
    highlight?: boolean
  }[] = [
    { label: 'Total ingresos', value: all.income, fmt: MONEY_FMT, note: 'Ingresos Uber Moto + otros ingresos' },
    { label: 'Total gastos', value: all.expenses, fmt: MONEY_FMT, note: 'Gastos de trabajo + gastos personales' },
    {
      label: 'Balance neto',
      value: all.balance,
      fmt: MONEY_FMT,
      note: 'Total ingresos menos total gastos',
      color: all.balance < 0 ? C.expense : C.income,
      highlight: true,
    },
    { label: 'Ingresos Uber Moto', value: all.uberIncome, fmt: MONEY_FMT, note: 'Monto neto recibido por viajes, bonos y propinas' },
    { label: 'Otros ingresos', value: all.otherIncome, fmt: MONEY_FMT, note: 'Salario, negocio, ventas, préstamos, regalos u otros' },
    { label: 'Gastos de trabajo', value: all.workExpenses, fmt: MONEY_FMT, note: 'Gasolina, mantenimiento, peajes, SOAT, etc.' },
    { label: 'Gastos personales', value: all.personalExpenses, fmt: MONEY_FMT, note: 'Alimentación, arriendo, servicios, ocio, etc.' },
    {
      label: 'Ganancia real Uber Moto',
      value: all.uberRealProfit,
      fmt: MONEY_FMT,
      note: 'Ingresos Uber Moto menos gastos de trabajo',
      color: all.uberRealProfit < 0 ? C.expense : C.income,
      highlight: true,
    },
    { label: 'Viajes Uber Moto', value: all.uberTrips, fmt: INT_FMT, note: 'Total de viajes registrados' },
    {
      label: 'Ingreso promedio por viaje',
      value: all.uberTrips > 0 ? Math.round(all.uberPerTrip) : '—',
      fmt: all.uberTrips > 0 ? MONEY_FMT : undefined,
      note: 'Ingresos Uber Moto ÷ viajes registrados',
    },
    { label: 'Horas conectado', value: all.uberHours, fmt: DEC_FMT, note: 'Horas registradas en tus ingresos Uber Moto' },
    {
      label: 'Ingreso promedio por hora',
      value: all.uberHours > 0 ? Math.round(all.uberPerHour) : '—',
      fmt: all.uberHours > 0 ? MONEY_FMT : undefined,
      note: 'Ingresos Uber Moto ÷ horas registradas',
    },
    {
      label: 'Tasa de ahorro',
      value: all.income > 0 ? all.savingsRate / 100 : '—',
      fmt: all.income > 0 ? PCT_FMT : undefined,
      note: 'Balance neto ÷ total ingresos',
      color: all.savingsRate < 0 ? C.expense : C.ink,
    },
    { label: 'Movimientos registrados', value: all.count, fmt: INT_FMT, note: 'Ingresos y gastos incluidos en este reporte' },
  ]

  kpis.forEach((kpi, idx) => {
    const fill = kpi.highlight ? C.limeSoft : rowFill(idx)
    paintRange(ws, r, 1, 5, fill)
    dataCell(ws, r, 1, kpi.label, { bold: true, fill })
    dataCell(ws, r, 2, kpi.value, {
      numFmt: kpi.fmt,
      align: 'right',
      bold: true,
      color: kpi.color ?? C.ink,
      fill,
    })
    ws.mergeCells(r, 3, r, 5)
    dataCell(ws, r, 3, kpi.note, { color: C.muted, size: 9.5, fill })
    ws.getCell(r, 3).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
    ws.getRow(r).height = 21
    r += 1
  })

  r += 1
  const expenseTotals = categoryTotals(transactions, 'expense')
  sectionTitle(ws, r, `Gastos por categoría · todos los meses (${formatNumber(expenseTotals.length)} categorías)`, 5)
  r += 1
  headerRow(ws, r, ['Categoría', 'Ámbito', 'Total (COP)', '% del gasto', 'Movimientos'])
  r += 1
  if (expenseTotals.length === 0) {
    emptyMessage(ws, r, 5, 'Sin gastos registrados.')
    r += 1
  } else {
    expenseTotals.forEach((item, idx) => {
      const fill = rowFill(idx)
      paintRange(ws, r, 1, 5, fill)
      dataCell(ws, r, 1, item.category.label, { bold: true, fill })
      dataCell(ws, r, 2, item.category.scope === 'work' ? 'Trabajo · Uber Moto' : 'Personal', { fill, color: C.muted })
      dataCell(ws, r, 3, item.total, { numFmt: MONEY_FMT, align: 'right', fill })
      dataCell(ws, r, 4, item.pct / 100, { numFmt: PCT_FMT, align: 'center', fill })
      dataCell(ws, r, 5, item.count, { numFmt: INT_FMT, align: 'center', fill })
      r += 1
    })
    totalLabelCell(ws, r, 'TOTAL GASTOS', 1, 2)
    totalValueCell(ws, r, 3, all.expenses, MONEY_FMT)
    totalValueCell(ws, r, 4, all.expenses > 0 ? 1 : 0, PCT_FMT)
    totalValueCell(ws, r, 5, expenseTotals.reduce((sum, x) => sum + x.count, 0), INT_FMT)
    ws.getRow(r).height = 24
    r += 1
  }

  r += 1
  const incomeTotals = categoryTotals(transactions, 'income')
  sectionTitle(ws, r, `Ingresos por categoría · todos los meses (${formatNumber(incomeTotals.length)} categorías)`, 5)
  r += 1
  headerRow(ws, r, ['Categoría', 'Origen', 'Total (COP)', '% del ingreso', 'Movimientos'])
  r += 1
  if (incomeTotals.length === 0) {
    emptyMessage(ws, r, 5, 'Sin ingresos registrados.')
  } else {
    incomeTotals.forEach((item, idx) => {
      const fill = rowFill(idx)
      paintRange(ws, r, 1, 5, fill)
      dataCell(ws, r, 1, item.category.label, { bold: true, fill })
      dataCell(ws, r, 2, item.category.source === 'uber' ? 'Uber Moto' : 'Otro ingreso', { fill, color: C.muted })
      dataCell(ws, r, 3, item.total, { numFmt: MONEY_FMT, align: 'right', fill })
      dataCell(ws, r, 4, item.pct / 100, { numFmt: PCT_FMT, align: 'center', fill })
      dataCell(ws, r, 5, item.count, { numFmt: INT_FMT, align: 'center', fill })
      r += 1
    })
    totalLabelCell(ws, r, 'TOTAL INGRESOS', 1, 2)
    totalValueCell(ws, r, 3, all.income, MONEY_FMT)
    totalValueCell(ws, r, 4, all.income > 0 ? 1 : 0, PCT_FMT)
    totalValueCell(ws, r, 5, incomeTotals.reduce((sum, x) => sum + x.count, 0), INT_FMT)
    ws.getRow(r).height = 24
  }
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 2 · Movimientos
// ─────────────────────────────────────────────────────────────────────
function buildMovimientos(wb: any, transactions: Transaction[]) {
  const ws = wb.addWorksheet('Movimientos', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws.properties.tabColor = { argb: C.income }
  ws.columns = [
    { width: 12 },
    { width: 11 },
    { width: 10 },
    { width: 21 },
    { width: 40 },
    { width: 16 },
    { width: 22 },
    { width: 16 },
    { width: 9 },
    { width: 9 },
    { width: 18 },
  ]
  titleBlock(
    ws,
    'Movimientos',
    `Todos los ingresos y gastos en orden cronológico · ${formatNumber(transactions.length)} registros · Montos en pesos colombianos (COP)`,
    11,
  )

  const headers = [
    'Fecha',
    'Mes',
    'Tipo',
    'Categoría',
    'Descripción',
    'Método de pago',
    'Origen / Ámbito',
    'Monto (COP)',
    'Viajes',
    'Horas',
    'Registrado',
  ]
  headerRow(ws, 4, headers)

  const sorted = sortTransactionsAsc(transactions)
  const startRow = 5
  if (sorted.length === 0) {
    emptyMessage(ws, startRow, 11, 'Sin movimientos registrados.')
    return
  }

  sorted.forEach((tx, idx) => {
    const r = startRow + idx
    const fill = rowFill(idx)
    const category = resolveCategoryForTransaction(tx)
    const isIncome = tx.type === 'income'
    paintRange(ws, r, 1, 11, fill)
    dataCell(ws, r, 1, excelDate(tx.date), { numFmt: DATE_FMT, align: 'center', fill })
    dataCell(ws, r, 2, monthShortYear(tx.date.slice(0, 7)), { align: 'center', fill, color: C.muted })
    dataCell(ws, r, 3, isIncome ? 'Ingreso' : 'Gasto', {
      align: 'center',
      bold: true,
      fill,
      color: isIncome ? C.income : C.expense,
    })
    dataCell(ws, r, 4, category.label, { fill })
    dataCell(ws, r, 5, cleanText(tx.description) || '—', { fill, wrap: true, color: tx.description ? C.ink : C.muted })
    dataCell(ws, r, 6, paymentLabel(tx.paymentMethod), { fill })
    dataCell(ws, r, 7, domainLabel(tx), { fill, color: C.muted })
    dataCell(ws, r, 8, tx.amount, {
      numFmt: MONEY_FMT,
      align: 'right',
      bold: true,
      fill,
      color: isIncome ? C.income : C.ink,
    })
    dataCell(ws, r, 9, tx.trips ?? '', { numFmt: INT_FMT, align: 'center', fill })
    dataCell(ws, r, 10, tx.hours ?? '', { numFmt: tx.hours ? DEC_FMT : undefined, align: 'center', fill })
    dataCell(ws, r, 11, formatDateTime(tx.createdAt), { align: 'center', fill, color: C.muted, size: 9.5 })
  })

  const totalRowIndex = startRow + sorted.length
  const lastDataRow = totalRowIndex - 1
  const allTotals = summarize(transactions)
  const sumAmounts = sorted.reduce((sum, tx) => sum + tx.amount, 0)
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: lastDataRow, column: 11 } }
  styleTotalRow(ws, totalRowIndex, 11)
  totalLabelCell(ws, totalRowIndex, 'TOTAL', 1, 7)
  totalValueCell(
    ws,
    totalRowIndex,
    8,
    { formula: `SUM(H${startRow}:H${lastDataRow})`, result: sumAmounts },
    MONEY_FMT,
  )
  totalValueCell(
    ws,
    totalRowIndex,
    9,
    { formula: `SUM(I${startRow}:I${lastDataRow})`, result: allTotals.uberTrips },
    INT_FMT,
  )
  totalValueCell(
    ws,
    totalRowIndex,
    10,
    { formula: `SUM(J${startRow}:J${lastDataRow})`, result: allTotals.uberHours },
    DEC_FMT,
  )
  totalValueCell(ws, totalRowIndex, 11, '')
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 3 · Uber Moto
// ─────────────────────────────────────────────────────────────────────
function buildUber(wb: any, transactions: Transaction[]) {
  const ws = wb.addWorksheet('Uber Moto', {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws.properties.tabColor = { argb: C.lime }
  ws.columns = [
    { width: 13 },
    { width: 20 },
    { width: 36 },
    { width: 16 },
    { width: 16 },
    { width: 9 },
    { width: 9 },
    { width: 18 },
  ]
  titleBlock(
    ws,
    'Uber Moto · Detalle y rentabilidad',
    'Ingresos Uber Moto, gastos de trabajo y ganancia real · Montos en pesos colombianos (COP)',
    8,
  )

  const uberIncomeTxs = sortTransactionsAsc(
    transactions.filter((t) => t.type === 'income' && t.source === 'uber'),
  )
  const workExpenseTxs = sortTransactionsAsc(
    transactions.filter((t) => t.type === 'expense' && t.scope === 'work'),
  )
  const all = summarize(transactions)
  const margin = all.uberIncome > 0 ? (all.uberRealProfit / all.uberIncome) * 100 : 0

  let r = 5
  sectionTitle(ws, r, 'Indicadores Uber Moto · todos los meses', 8)
  r += 1
  const kpis: { label: string; value: number | string; fmt?: string; color?: string; highlight?: boolean }[] = [
    { label: 'Ingresos Uber Moto', value: all.uberIncome, fmt: MONEY_FMT, color: C.income },
    { label: 'Viajes realizados', value: all.uberTrips, fmt: INT_FMT },
    {
      label: 'Ingreso promedio por viaje',
      value: all.uberTrips > 0 ? Math.round(all.uberPerTrip) : '—',
      fmt: all.uberTrips > 0 ? MONEY_FMT : undefined,
    },
    { label: 'Horas conectado', value: all.uberHours, fmt: DEC_FMT },
    {
      label: 'Ingreso promedio por hora',
      value: all.uberHours > 0 ? Math.round(all.uberPerHour) : '—',
      fmt: all.uberHours > 0 ? MONEY_FMT : undefined,
    },
    { label: 'Gastos de trabajo', value: all.workExpenses, fmt: MONEY_FMT },
    {
      label: 'Ganancia real Uber Moto',
      value: all.uberRealProfit,
      fmt: MONEY_FMT,
      color: all.uberRealProfit < 0 ? C.expense : C.income,
      highlight: true,
    },
    {
      label: 'Margen real',
      value: all.uberIncome > 0 ? margin / 100 : '—',
      fmt: all.uberIncome > 0 ? PCT_FMT : undefined,
      color: margin < 0 ? C.expense : C.ink,
      highlight: true,
    },
  ]
  kpis.forEach((kpi, idx) => {
    const fill = kpi.highlight ? C.limeSoft : rowFill(idx)
    paintRange(ws, r, 1, 8, fill)
    ws.mergeCells(r, 1, r, 3)
    dataCell(ws, r, 1, kpi.label, { bold: true, fill })
    ws.mergeCells(r, 4, r, 5)
    dataCell(ws, r, 4, kpi.value, {
      numFmt: kpi.fmt,
      align: 'right',
      bold: true,
      color: kpi.color ?? C.ink,
      fill,
    })
    ws.getRow(r).height = 21
    r += 1
  })

  r += 1
  sectionTitle(ws, r, `Ingresos Uber Moto · ${formatNumber(uberIncomeTxs.length)} ${uberIncomeTxs.length === 1 ? 'registro' : 'registros'}`, 8)
  r += 1
  headerRow(ws, r, [
    'Fecha',
    'Categoría',
    'Descripción',
    'Método de pago',
    'Monto neto (COP)',
    'Viajes',
    'Horas',
    'Promedio por viaje',
  ])
  r += 1
  if (uberIncomeTxs.length === 0) {
    emptyMessage(ws, r, 8, 'Sin ingresos Uber Moto registrados.')
    r += 1
  } else {
    const tableStart = r
    uberIncomeTxs.forEach((tx, idx) => {
      const fill = rowFill(idx)
      const cat = getCategory(tx.category)
      paintRange(ws, r, 1, 8, fill)
      dataCell(ws, r, 1, excelDate(tx.date), { numFmt: DATE_FMT, align: 'center', fill })
      dataCell(ws, r, 2, cat.label, { fill })
      dataCell(ws, r, 3, cleanText(tx.description) || '—', { fill, color: tx.description ? C.ink : C.muted, wrap: true })
      dataCell(ws, r, 4, paymentLabel(tx.paymentMethod), { fill })
      dataCell(ws, r, 5, tx.amount, { numFmt: MONEY_FMT, align: 'right', bold: true, color: C.income, fill })
      dataCell(ws, r, 6, tx.trips ?? '', { numFmt: INT_FMT, align: 'center', fill })
      dataCell(ws, r, 7, tx.hours ?? '', { numFmt: tx.hours ? DEC_FMT : undefined, align: 'center', fill })
      dataCell(ws, r, 8, tx.trips ? Math.round(tx.amount / tx.trips) : '—', {
        numFmt: tx.trips ? MONEY_FMT : undefined,
        align: 'right',
        fill,
        color: tx.trips ? C.ink : C.muted,
      })
      r += 1
    })
    const tableEnd = r - 1
    styleTotalRow(ws, r, 8)
    totalLabelCell(ws, r, 'TOTAL INGRESOS UBER MOTO', 1, 4)
    totalValueCell(
      ws,
      r,
      5,
      { formula: `SUM(E${tableStart}:E${tableEnd})`, result: all.uberIncome },
      MONEY_FMT,
      C.income,
    )
    totalValueCell(
      ws,
      r,
      6,
      { formula: `SUM(F${tableStart}:F${tableEnd})`, result: all.uberTrips },
      INT_FMT,
    )
    totalValueCell(
      ws,
      r,
      7,
      { formula: `SUM(G${tableStart}:G${tableEnd})`, result: all.uberHours },
      DEC_FMT,
    )
    totalValueCell(
      ws,
      r,
      8,
      all.uberTrips > 0 ? Math.round(all.uberPerTrip) : '—',
      all.uberTrips > 0 ? MONEY_FMT : undefined,
    )
    r += 1
  }

  r += 1
  sectionTitle(ws, r, `Gastos de trabajo (Uber Moto) · ${formatNumber(workExpenseTxs.length)} ${workExpenseTxs.length === 1 ? 'registro' : 'registros'}`, 8)
  r += 1
  headerRow(ws, r, ['Fecha', 'Categoría', 'Descripción', 'Método de pago', 'Monto (COP)'])
  r += 1
  if (workExpenseTxs.length === 0) {
    emptyMessage(ws, r, 8, 'Sin gastos de trabajo registrados.')
  } else {
    const tableStart = r
    workExpenseTxs.forEach((tx, idx) => {
      const fill = rowFill(idx)
      const cat = getCategory(tx.category)
      paintRange(ws, r, 1, 5, fill)
      dataCell(ws, r, 1, excelDate(tx.date), { numFmt: DATE_FMT, align: 'center', fill })
      dataCell(ws, r, 2, cat.label, { fill })
      dataCell(ws, r, 3, cleanText(tx.description) || '—', { fill, color: tx.description ? C.ink : C.muted, wrap: true })
      dataCell(ws, r, 4, paymentLabel(tx.paymentMethod), { fill })
      dataCell(ws, r, 5, tx.amount, { numFmt: MONEY_FMT, align: 'right', bold: true, fill })
      r += 1
    })
    const tableEnd = r - 1
    styleTotalRow(ws, r, 5)
    totalLabelCell(ws, r, 'TOTAL GASTOS DE TRABAJO', 1, 4)
    totalValueCell(
      ws,
      r,
      5,
      { formula: `SUM(E${tableStart}:E${tableEnd})`, result: all.workExpenses },
      MONEY_FMT,
    )
  }
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 4 · Mensual
// ─────────────────────────────────────────────────────────────────────
function buildMensual(wb: any, transactions: Transaction[]) {
  const ws = wb.addWorksheet('Mensual', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws.properties.tabColor = { argb: C.inkSoft }
  ws.columns = [
    { width: 12 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
    { width: 16 },
    { width: 16 },
    { width: 17 },
    { width: 17 },
    { width: 19 },
    { width: 9 },
    { width: 9 },
    { width: 17 },
    { width: 17 },
  ]
  titleBlock(
    ws,
    'Resumen mensual',
    'Comparativo mes a mes de todos tus ingresos, gastos y rendimiento Uber Moto · Montos en COP',
    13,
  )
  headerRow(ws, 4, [
    'Mes',
    'Ingresos',
    'Gastos',
    'Balance',
    'Ingresos Uber',
    'Otros ingresos',
    'Gastos trabajo',
    'Gastos personales',
    'Ganancia real Uber',
    'Viajes',
    'Horas',
    'Promedio por viaje',
    'Promedio por hora',
  ])
  const series: MonthSummary[] = completeMonthlySeries(transactions)
  let r = 5
  if (series.length === 0) {
    emptyMessage(ws, r, 13, 'Sin movimientos registrados.')
    return
  }

  series.forEach((m, idx) => {
    const fill = rowFill(idx)
    paintRange(ws, r, 1, 13, fill)
    dataCell(ws, r, 1, monthShortYear(m.month), { bold: true, align: 'center', fill })
    dataCell(ws, r, 2, m.income, { numFmt: MONEY_FMT, align: 'right', fill, color: C.income })
    dataCell(ws, r, 3, m.expenses, { numFmt: MONEY_FMT, align: 'right', fill, color: C.expense })
    dataCell(ws, r, 4, m.balance, {
      numFmt: MONEY_FMT,
      align: 'right',
      bold: true,
      fill,
      color: m.balance < 0 ? C.expense : C.income,
    })
    dataCell(ws, r, 5, m.uberIncome, { numFmt: MONEY_FMT, align: 'right', fill })
    dataCell(ws, r, 6, m.otherIncome, { numFmt: MONEY_FMT, align: 'right', fill })
    dataCell(ws, r, 7, m.workExpenses, { numFmt: MONEY_FMT, align: 'right', fill })
    dataCell(ws, r, 8, m.personalExpenses, { numFmt: MONEY_FMT, align: 'right', fill })
    dataCell(ws, r, 9, m.uberRealProfit, {
      numFmt: MONEY_FMT,
      align: 'right',
      bold: true,
      fill,
      color: m.uberRealProfit < 0 ? C.expense : C.income,
    })
    dataCell(ws, r, 10, m.uberTrips, { numFmt: INT_FMT, align: 'center', fill })
    dataCell(ws, r, 11, m.uberHours, { numFmt: DEC_FMT, align: 'center', fill })
    dataCell(ws, r, 12, m.uberTrips > 0 ? Math.round(m.uberPerTrip) : '—', {
      numFmt: m.uberTrips > 0 ? MONEY_FMT : undefined,
      align: 'right',
      fill,
      color: m.uberTrips > 0 ? C.ink : C.muted,
    })
    dataCell(ws, r, 13, m.uberHours > 0 ? Math.round(m.uberPerHour) : '—', {
      numFmt: m.uberHours > 0 ? MONEY_FMT : undefined,
      align: 'right',
      fill,
      color: m.uberHours > 0 ? C.ink : C.muted,
    })
    r += 1
  })

  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: r - 1, column: 13 } }
  const totals = summarize(transactions)
  styleTotalRow(ws, r, 13)
  totalLabelCell(ws, r, 'TOTAL', 1, 1)
  totalValueCell(ws, r, 2, totals.income, MONEY_FMT)
  totalValueCell(ws, r, 3, totals.expenses, MONEY_FMT)
  totalValueCell(ws, r, 4, totals.balance, MONEY_FMT, totals.balance < 0 ? C.expense : C.income)
  totalValueCell(ws, r, 5, totals.uberIncome, MONEY_FMT)
  totalValueCell(ws, r, 6, totals.otherIncome, MONEY_FMT)
  totalValueCell(ws, r, 7, totals.workExpenses, MONEY_FMT)
  totalValueCell(ws, r, 8, totals.personalExpenses, MONEY_FMT)
  totalValueCell(ws, r, 9, totals.uberRealProfit, MONEY_FMT, totals.uberRealProfit < 0 ? C.expense : C.income)
  totalValueCell(ws, r, 10, totals.uberTrips, INT_FMT)
  totalValueCell(ws, r, 11, totals.uberHours, DEC_FMT)
  totalValueCell(ws, r, 12, totals.uberTrips > 0 ? Math.round(totals.uberPerTrip) : '—', totals.uberTrips > 0 ? MONEY_FMT : undefined)
  totalValueCell(ws, r, 13, totals.uberHours > 0 ? Math.round(totals.uberPerHour) : '—', totals.uberHours > 0 ? MONEY_FMT : undefined)
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 5 · Categorías
// ─────────────────────────────────────────────────────────────────────
function buildCategorias(wb: any, transactions: Transaction[]) {
  const ws = wb.addWorksheet('Categorías', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws.properties.tabColor = { argb: C.amber }
  ws.columns = [
    { width: 12 },
    { width: 11 },
    { width: 23 },
    { width: 24 },
    { width: 12 },
    { width: 16 },
    { width: 17 },
  ]
  titleBlock(
    ws,
    'Categorías por mes',
    'Detalle mensual de ingresos y gastos agrupado por categoría · Montos en COP · Porcentaje sobre el total del mismo tipo en el mes',
    7,
  )
  headerRow(ws, 4, [
    'Mes',
    'Tipo',
    'Ámbito / Origen',
    'Categoría',
    'Movimientos',
    'Total (COP)',
    '% del tipo en el mes',
  ])
  const rows = categoryMonthRows(transactions)
  let r = 5
  if (rows.length === 0) {
    emptyMessage(ws, r, 7, 'Sin movimientos registrados.')
    return
  }

  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + rows.length, column: 7 } }
  rows.forEach((item, idx) => {
    const fill = rowFill(idx)
    const isIncome = item.type === 'income'
    paintRange(ws, r, 1, 7, fill)
    dataCell(ws, r, 1, item.monthLabel, { align: 'center', bold: true, fill })
    dataCell(ws, r, 2, isIncome ? 'Ingreso' : 'Gasto', {
      align: 'center',
      bold: true,
      fill,
      color: isIncome ? C.income : C.expense,
    })
    dataCell(ws, r, 3, item.domain, { fill, color: C.muted })
    dataCell(ws, r, 4, item.category, { fill })
    dataCell(ws, r, 5, item.count, { numFmt: INT_FMT, align: 'center', fill })
    dataCell(ws, r, 6, item.total, {
      numFmt: MONEY_FMT,
      align: 'right',
      bold: true,
      fill,
      color: isIncome ? C.income : C.ink,
    })
    dataCell(ws, r, 7, item.pct / 100, { numFmt: PCT_FMT, align: 'center', fill })
    r += 1
  })
}

export function buildWorkbook(
  workbook: any,
  transactions: Transaction[],
  settings: Settings,
): void {
  workbook.creator = 'Ruta · Finanzas Uber Moto'
  workbook.lastModifiedBy = 'Ruta'
  workbook.created = new Date()
  workbook.modified = new Date()
  workbook.title = 'Reporte financiero Ruta'
  workbook.subject = 'Ingresos, gastos y rentabilidad Uber Moto'
  workbook.description =
    'Reporte generado localmente por Ruta. Montos en pesos colombianos (COP).'
  workbook.keywords = 'finanzas, uber moto, ingresos, gastos, contabilidad'
  workbook.calcProperties.fullCalcOnLoad = true

  buildResumen(workbook, transactions, settings)
  buildMovimientos(workbook, transactions)
  buildUber(workbook, transactions)
  buildMensual(workbook, transactions)
  buildCategorias(workbook, transactions)
}

export function excelFilename(date: Date = new Date()): string {
  return `Ruta_Finanzas_${toDateKey(date)}.xlsx`
}

export interface ExcelFile {
  blob: Blob
  filename: string
}

/** Genera el archivo .xlsx real (5 hojas con estilos y filtros). */
export async function createExcelFile(
  transactions: Transaction[],
  settings: Settings,
): Promise<ExcelFile> {
  const mod: Row = (await import('exceljs')) as unknown as Row
  const ExcelJS = (mod.default ?? mod) as Row
  const WorkbookCtor = ExcelJS.Workbook as new () => any
  const workbook = new WorkbookCtor()
  buildWorkbook(workbook, transactions, settings)
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer as ArrayBuffer], { type: XLSX_MIME })
  return { blob, filename: excelFilename() }
}

/** Resumen corto de hojas para la UI. */
export const EXCEL_SHEETS = [
  'Resumen',
  'Movimientos',
  'Uber Moto',
  'Mensual',
  'Categorías',
] as const
