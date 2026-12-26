import type {
  CurrencyCode,
  CustomAccount,
  CustomCategory,
  Settings,
  Transaction,
} from '../types'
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
  paymentLabel,
  resolveCategoryForTransaction,
} from './categories'
import {
  CURRENCY_CODES,
  convertCurrency,
  currencyMeta,
  formatCurrency,
  toCop,
  txCurrency,
} from './currencies'
import {
  accountBalances,
  accountForPaymentMethod,
  accountName,
  accountTotals,
  allAccounts,
  isAccountId,
} from './accounts'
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
const MONEY_FMT_USD = '"US$ "#,##0.00;[Red]-"US$ "#,##0.00'
const MONEY_FMT_CAD = '"CA$ "#,##0.00;[Red]-"CA$ "#,##0.00'

function moneyFmt(currency: CurrencyCode): string {
  if (currency === 'USD') return MONEY_FMT_USD
  if (currency === 'CAD') return MONEY_FMT_CAD
  return MONEY_FMT
}
const INT_FMT = '#,##0'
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
  const rates = settings.exchangeRates
  const rateNote = `1 USD = ${formatCurrency(rates.usdCop, 'COP')} · 1 CAD = ${formatCurrency(rates.cadCop, 'COP')}`
  return `${who}Generado el ${now} · ${movements} · 7 hojas: Resumen, Movimientos, Uber, Mensual, Categorías, Monedas y Cuentas · Resumen convertido a COP (${rateNote})`
}

/** Convierte los movimientos a COP para los reportes agregados. */
function toCopTransactions(transactions: Transaction[], settings: Settings): Transaction[] {
  const rates = settings.exchangeRates
  return transactions.map((tx) => {
    const currency = txCurrency(tx)
    if (currency === 'COP') return tx
    return {
      ...tx,
      amount: convertCurrency(tx.amount, currency, 'COP', rates),
      currency: 'COP',
    }
  })
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 1 · Resumen
// ─────────────────────────────────────────────────────────────────────
function buildResumen(
  wb: any,
  transactions: Transaction[],
  settings: Settings,
  customCategories: CustomCategory[],
) {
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
    { label: 'Total ingresos', value: all.income, fmt: MONEY_FMT, note: 'Ingresos de Uber + otros ingresos' },
    { label: 'Total gastos', value: all.expenses, fmt: MONEY_FMT, note: 'Gastos de trabajo + gastos personales' },
    {
      label: 'Balance neto',
      value: all.balance,
      fmt: MONEY_FMT,
      note: 'Total ingresos menos total gastos',
      color: all.balance < 0 ? C.expense : C.income,
      highlight: true,
    },
    { label: 'Ingresos Uber', value: all.uberIncome, fmt: MONEY_FMT, note: 'Monto neto recibido en la categoría Uber' },
    { label: 'Otros ingresos', value: all.otherIncome, fmt: MONEY_FMT, note: 'Salario, negocio, ventas, préstamos, regalos u otros' },
    { label: 'Gastos de trabajo', value: all.workExpenses, fmt: MONEY_FMT, note: 'Gasolina, mantenimiento, peajes, SOAT, etc.' },
    { label: 'Gastos personales', value: all.personalExpenses, fmt: MONEY_FMT, note: 'Alimentación, arriendo, servicios, ocio, etc.' },
    {
      label: 'Ganancia real Uber',
      value: all.uberRealProfit,
      fmt: MONEY_FMT,
      note: 'Ingresos de Uber menos gastos de trabajo',
      color: all.uberRealProfit < 0 ? C.expense : C.income,
      highlight: true,
    },
    { label: 'Viajes Uber', value: all.uberTrips, fmt: INT_FMT, note: 'Cada ingreso de la categoría Uber cuenta como un viaje' },
    {
      label: 'Ingreso promedio por viaje',
      value: all.uberTrips > 0 ? Math.round(all.uberPerTrip) : '—',
      fmt: all.uberTrips > 0 ? MONEY_FMT : undefined,
      note: 'Ingresos de Uber ÷ viajes (ingresos de Uber)',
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
  const expenseTotals = categoryTotals(transactions, 'expense', customCategories)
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
      dataCell(ws, r, 2, item.category.scope === 'work' ? 'Trabajo · Uber' : 'Personal', { fill, color: C.muted })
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
  const incomeTotals = categoryTotals(transactions, 'income', customCategories)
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
      dataCell(ws, r, 2, item.category.source === 'uber' ? 'Uber' : 'Otro ingreso', { fill, color: C.muted })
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
function buildMovimientos(
  wb: any,
  transactions: Transaction[],
  customCategories: CustomCategory[],
  customAccounts: CustomAccount[],
) {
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
    { width: 38 },
    { width: 16 },
    { width: 22 },
    { width: 10 },
    { width: 18 },
    { width: 18 },
  ]
  titleBlock(
    ws,
    'Movimientos',
    `Todos los ingresos y gastos en orden cronológico · ${formatNumber(transactions.length)} registros · Cada monto en su moneda original (COP, USD o CAD)`,
    10,
  )
  headerRow(ws, 4, [
    'Fecha',
    'Mes',
    'Tipo',
    'Categoría',
    'Descripción',
    'Cuenta',
    'Origen / Ámbito',
    'Moneda',
    'Monto',
    'Registrado',
  ])

  const sorted = sortTransactionsAsc(transactions)
  const startRow = 5
  if (sorted.length === 0) {
    emptyMessage(ws, startRow, 10, 'Sin movimientos registrados.')
    return
  }

  sorted.forEach((tx, idx) => {
    const r = startRow + idx
    const fill = rowFill(idx)
    const category = resolveCategoryForTransaction(tx, customCategories)
    const isIncome = tx.type === 'income'
    const currency = txCurrency(tx)
    paintRange(ws, r, 1, 10, fill)
    dataCell(ws, r, 1, excelDate(tx.date), { numFmt: DATE_FMT, align: 'center', fill })
    dataCell(ws, r, 2, monthShortYear(tx.date.slice(0, 7)), { align: 'center', fill, color: C.muted })
    dataCell(ws, r, 3, isIncome ? 'Ingreso' : 'Gasto', {
      align: 'center',
      bold: true,
      fill,
      color: isIncome ? C.income : C.expense,
    })
    dataCell(ws, r, 4, category.label, { fill })
    dataCell(ws, r, 5, cleanText(tx.description) || '—', {
      fill,
      wrap: true,
      color: tx.description ? C.ink : C.muted,
    })
    const accountId =
      tx.accountId && isAccountId(tx.accountId, customAccounts)
        ? tx.accountId
        : accountForPaymentMethod(tx.paymentMethod)
    dataCell(ws, r, 6, accountName(accountId, customAccounts), { fill })
    dataCell(ws, r, 7, domainLabel(tx), { fill, color: C.muted })
    dataCell(ws, r, 8, currency, { align: 'center', bold: true, fill })
    dataCell(ws, r, 9, tx.amount, {
      numFmt: moneyFmt(currency),
      align: 'right',
      bold: true,
      fill,
      color: isIncome ? C.income : C.ink,
    })
    dataCell(ws, r, 10, formatDateTime(tx.createdAt), { align: 'center', fill, color: C.muted, size: 9.5 })
  })

  const lastDataRow = startRow + sorted.length - 1
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: lastDataRow, column: 10 } }

  // Totales separados por moneda: nunca se suman montos de divisas distintas.
  let totalRow = lastDataRow + 1
  for (const code of CURRENCY_CODES) {
    const currencyTxs = sorted.filter((tx) => txCurrency(tx) === code)
    if (currencyTxs.length === 0) continue
    const sum = currencyTxs.reduce((acc, tx) => acc + tx.amount, 0)
    styleTotalRow(ws, totalRow, 10)
    totalLabelCell(ws, totalRow, `TOTAL ${code} (${currencyTxs.length} ${currencyTxs.length === 1 ? 'movimiento' : 'movimientos'})`, 1, 7)
    totalValueCell(ws, totalRow, 8, code, undefined)
    totalValueCell(
      ws,
      totalRow,
      9,
      { formula: `SUMIF(H${startRow}:H${lastDataRow},"${code}",I${startRow}:I${lastDataRow})`, result: sum },
      moneyFmt(code),
    )
    totalValueCell(ws, totalRow, 10, '')
    totalRow += 1
  }
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 3 · Uber
// ─────────────────────────────────────────────────────────────────────
function buildUber(wb: any, transactions: Transaction[], customCategories: CustomCategory[]) {
  const ws = wb.addWorksheet('Uber', {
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
    { width: 10 },
    { width: 10 },
    { width: 18 },
  ]
  titleBlock(
    ws,
    'Uber · Detalle y rentabilidad',
    'Ingresos de Uber, gastos de trabajo y ganancia real · Cada ingreso de la categoría Uber cuenta como un viaje · Montos en COP',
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
  sectionTitle(ws, r, 'Indicadores de Uber · todos los meses', 8)
  r += 1
  const kpis: { label: string; value: number | string; fmt?: string; color?: string; highlight?: boolean }[] = [
    { label: 'Ingresos Uber', value: all.uberIncome, fmt: MONEY_FMT, color: C.income },
    { label: 'Viajes realizados', value: all.uberTrips, fmt: INT_FMT },
    {
      label: 'Ingreso promedio por viaje',
      value: all.uberTrips > 0 ? Math.round(all.uberPerTrip) : '—',
      fmt: all.uberTrips > 0 ? MONEY_FMT : undefined,
    },
    { label: 'Gastos de trabajo', value: all.workExpenses, fmt: MONEY_FMT },
    {
      label: 'Ganancia real Uber',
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
  sectionTitle(ws, r, `Ingresos de Uber · ${formatNumber(uberIncomeTxs.length)} ${uberIncomeTxs.length === 1 ? 'viaje' : 'viajes'}`, 8)
  r += 1
  headerRow(ws, r, ['Fecha', 'Categoría', 'Descripción', 'Método de pago', 'Monto neto (COP)'])
  r += 1
  if (uberIncomeTxs.length === 0) {
    emptyMessage(ws, r, 8, 'Sin ingresos de Uber registrados.')
    r += 1
  } else {
    const tableStart = r
    uberIncomeTxs.forEach((tx, idx) => {
      const fill = rowFill(idx)
      const cat = resolveCategoryForTransaction(tx, customCategories)
      paintRange(ws, r, 1, 5, fill)
      dataCell(ws, r, 1, excelDate(tx.date), { numFmt: DATE_FMT, align: 'center', fill })
      dataCell(ws, r, 2, cat.label, { fill })
      dataCell(ws, r, 3, cleanText(tx.description) || '—', { fill, color: tx.description ? C.ink : C.muted, wrap: true })
      dataCell(ws, r, 4, paymentLabel(tx.paymentMethod), { fill })
      dataCell(ws, r, 5, tx.amount, { numFmt: MONEY_FMT, align: 'right', bold: true, color: C.income, fill })
      r += 1
    })
    const tableEnd = r - 1
    styleTotalRow(ws, r, 5)
    totalLabelCell(ws, r, 'TOTAL INGRESOS DE UBER', 1, 4)
    totalValueCell(
      ws,
      r,
      5,
      { formula: `SUM(E${tableStart}:E${tableEnd})`, result: all.uberIncome },
      MONEY_FMT,
      C.income,
    )
    r += 1
  }

  r += 1
  sectionTitle(ws, r, `Gastos de trabajo (Uber) · ${formatNumber(workExpenseTxs.length)} ${workExpenseTxs.length === 1 ? 'registro' : 'registros'}`, 8)
  r += 1
  headerRow(ws, r, ['Fecha', 'Categoría', 'Descripción', 'Método de pago', 'Monto (COP)'])
  r += 1
  if (workExpenseTxs.length === 0) {
    emptyMessage(ws, r, 8, 'Sin gastos de trabajo registrados.')
  } else {
    const tableStart = r
    workExpenseTxs.forEach((tx, idx) => {
      const fill = rowFill(idx)
      const cat = resolveCategoryForTransaction(tx, customCategories)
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
    { width: 8 },
    { width: 18 },
  ]
  titleBlock(
    ws,
    'Resumen mensual',
    'Comparativo mes a mes de todos tus ingresos, gastos y rendimiento Uber · Cada ingreso de la categoría Uber cuenta como un viaje · Montos en COP',
    11,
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
    'Promedio por viaje',
  ])

  const series: MonthSummary[] = completeMonthlySeries(transactions)
  let r = 5
  if (series.length === 0) {
    emptyMessage(ws, r, 11, 'Sin movimientos registrados.')
    return
  }

  series.forEach((m, idx) => {
    const fill = rowFill(idx)
    paintRange(ws, r, 1, 11, fill)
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
    dataCell(ws, r, 11, m.uberTrips > 0 ? Math.round(m.uberPerTrip) : '—', {
      numFmt: m.uberTrips > 0 ? MONEY_FMT : undefined,
      align: 'right',
      fill,
      color: m.uberTrips > 0 ? C.ink : C.muted,
    })
    r += 1
  })

  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: r - 1, column: 11 } }
  const totals = summarize(transactions)
  styleTotalRow(ws, r, 11)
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
  totalValueCell(ws, r, 11, totals.uberTrips > 0 ? Math.round(totals.uberPerTrip) : '—', totals.uberTrips > 0 ? MONEY_FMT : undefined)
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 5 · Categorías
// ─────────────────────────────────────────────────────────────────────
function buildCategorias(wb: any, transactions: Transaction[], customCategories: CustomCategory[]) {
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
  const rows = categoryMonthRows(transactions, customCategories)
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

// ─────────────────────────────────────────────────────────────────────
// Hoja 6 · Monedas
// ─────────────────────────────────────────────────────────────────────
function buildMonedas(wb: any, transactions: Transaction[], settings: Settings) {
  const ws = wb.addWorksheet('Monedas', {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws.properties.tabColor = { argb: C.income }
  ws.columns = [
    { width: 30 },
    { width: 13 },
    { width: 19 },
    { width: 19 },
    { width: 19 },
    { width: 19 },
    { width: 21 },
  ]
  titleBlock(
    ws,
    'Monedas',
    'Tasas de cambio y totales por moneda · Total general convertido a pesos colombianos (COP)',
    7,
  )

  const rates = settings.exchangeRates
  let r = 5

  sectionTitle(ws, r, 'Tasas de cambio', 7)
  r += 1
  headerRow(ws, r, ['Par', 'Tasa', 'Equivalencia'])
  ws.mergeCells(r, 3, r, 7)
  r += 1
  const rateRows: { label: string; value: number; currency: CurrencyCode; note: string }[] = [
    {
      label: '1 dólar americano (USD) en COP',
      value: rates.usdCop,
      currency: 'COP',
      note: `1 USD = ${formatCurrency(rates.usdCop, 'COP')}`,
    },
    {
      label: '1 dólar canadiense (CAD) en COP',
      value: rates.cadCop,
      currency: 'COP',
      note: `1 CAD = ${formatCurrency(rates.cadCop, 'COP')}`,
    },
    {
      label: '1 dólar americano (USD) en CAD',
      value: convertCurrency(1, 'USD', 'CAD', rates),
      currency: 'CAD',
      note: `1 USD = ${formatCurrency(convertCurrency(1, 'USD', 'CAD', rates), 'CAD')}`,
    },
    {
      label: '1 dólar canadiense (CAD) en USD',
      value: convertCurrency(1, 'CAD', 'USD', rates),
      currency: 'USD',
      note: `1 CAD = ${formatCurrency(convertCurrency(1, 'CAD', 'USD', rates), 'USD')}`,
    },
  ]
  rateRows.forEach((row, idx) => {
    const fill = rowFill(idx)
    paintRange(ws, r, 1, 7, fill)
    dataCell(ws, r, 1, row.label, { bold: true, fill })
    dataCell(ws, r, 2, row.value, { numFmt: moneyFmt(row.currency), align: 'right', bold: true, fill })
    ws.mergeCells(r, 3, r, 7)
    dataCell(ws, r, 3, row.note, { color: C.muted, fill })
    r += 1
  })

  r += 1
  sectionTitle(ws, r, 'Movimientos por moneda · todos los meses', 7)
  r += 1
  headerRow(ws, r, ['Moneda', 'Ingresos', 'Gastos', 'Balance', 'Equivalente en COP'])
  ws.mergeCells(r, 5, r, 7)
  r += 1
  let totalBalanceCop = 0
  CURRENCY_CODES.forEach((code, idx) => {
    const meta = currencyMeta(code)
    const currencyTxs = transactions.filter((tx) => txCurrency(tx) === code)
    const summary = summarize(currencyTxs)
    const balanceCop = toCop(summary.balance, code, rates)
    totalBalanceCop += balanceCop
    const fill = rowFill(idx)
    paintRange(ws, r, 1, 7, fill)
    dataCell(ws, r, 1, `${code} · ${meta.name}`, { bold: true, fill })
    dataCell(ws, r, 2, summary.income, { numFmt: moneyFmt(code), align: 'right', fill, color: C.income })
    dataCell(ws, r, 3, summary.expenses, { numFmt: moneyFmt(code), align: 'right', fill, color: C.expense })
    dataCell(ws, r, 4, summary.balance, {
      numFmt: moneyFmt(code),
      align: 'right',
      bold: true,
      fill,
      color: summary.balance < 0 ? C.expense : C.income,
    })
    ws.mergeCells(r, 5, r, 7)
    dataCell(ws, r, 5, balanceCop, {
      numFmt: MONEY_FMT,
      align: 'right',
      fill,
      color: C.muted,
    })
    r += 1
  })
  styleTotalRow(ws, r, 7)
  totalLabelCell(ws, r, 'TOTAL GENERAL (en COP)', 1, 4)
  ws.mergeCells(r, 5, r, 7)
  totalValueCell(ws, r, 5, Math.round(totalBalanceCop), MONEY_FMT)
  ws.getCell(r, 5).alignment = { vertical: 'middle', horizontal: 'right' }
}

// ─────────────────────────────────────────────────────────────────────
// Hoja 7 · Cuentas
// ─────────────────────────────────────────────────────────────────────
function buildCuentas(wb: any, transactions: Transaction[], settings: Settings) {
  const ws = wb.addWorksheet('Cuentas', {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ws.properties.tabColor = { argb: C.amber }
  ws.columns = [
    { width: 26 },
    { width: 14 },
    { width: 12 },
    { width: 18 },
    { width: 18 },
    { width: 30 },
    { width: 18 },
  ]
  titleBlock(
    ws,
    'Cuentas y transferencias',
    'Saldos en efectivo y en cuentas (Nu, Nequi, Daviplata, Banco y Otro), transferencias y ajustes · Total general convertido a COP',
    7,
  )

  const rates = settings.exchangeRates
  const balances = accountBalances(
    transactions,
    settings.accountTransfers,
    settings.accountAdjustments,
    settings.customAccounts,
  )
  const totals = accountTotals(balances, 'COP', rates, settings.customAccounts)
  let r = 5

  sectionTitle(ws, r, 'Saldos por cuenta', 7)
  r += 1
  headerRow(ws, r, ['Cuenta', 'Tipo', 'Moneda', 'Saldo', 'Equivalente en COP'])
  ws.mergeCells(r, 5, r, 7)
  r += 1
  let idx = 0
  for (const account of allAccounts(settings.customAccounts)) {
    const nonzero = CURRENCY_CODES.filter((code) => balances[account.id][code] !== 0)
    const codes = nonzero.length > 0 ? nonzero : (['COP'] as CurrencyCode[])
    for (const code of codes) {
      const fill = rowFill(idx++)
      paintRange(ws, r, 1, 7, fill)
      dataCell(ws, r, 1, account.name, { bold: true, fill })
      dataCell(ws, r, 2, account.kind === 'cash' ? 'Físico' : 'Cuenta', { fill, color: C.muted })
      dataCell(ws, r, 3, code, { align: 'center', fill })
      dataCell(ws, r, 4, balances[account.id][code], {
        numFmt: moneyFmt(code),
        align: 'right',
        bold: true,
        fill,
      })
      ws.mergeCells(r, 5, r, 7)
      dataCell(ws, r, 5, toCop(balances[account.id][code], code, rates), {
        numFmt: MONEY_FMT,
        align: 'right',
        fill,
        color: C.muted,
      })
      r += 1
    }
  }

  const totalRows: [string, number][] = [
    ['TOTAL EN FÍSICO (COP)', totals.cashDisplay],
    ['TOTAL EN CUENTAS (COP)', totals.accountsDisplay],
    ['TOTAL GENERAL (COP)', totals.totalDisplay],
  ]
  for (const [label, value] of totalRows) {
    styleTotalRow(ws, r, 7)
    totalLabelCell(ws, r, label, 1, 4)
    ws.mergeCells(r, 5, r, 7)
    totalValueCell(ws, r, 5, value, MONEY_FMT)
    ws.getCell(r, 5).alignment = { vertical: 'middle', horizontal: 'right' }
    r += 1
  }

  r += 1
  sectionTitle(
    ws,
    r,
    `Transferencias entre cuentas · ${formatNumber(settings.accountTransfers.length)} ${
      settings.accountTransfers.length === 1 ? 'registro' : 'registros'
    }`,
    7,
  )
  r += 1
  headerRow(ws, r, ['Fecha', 'Desde', 'Hacia', 'Moneda', 'Monto', 'Nota', 'Registrado'])
  r += 1
  if (settings.accountTransfers.length === 0) {
    emptyMessage(ws, r, 7, 'Sin transferencias registradas.')
    r += 1
  } else {
    const sorted = [...settings.accountTransfers].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1
      return a.createdAt < b.createdAt ? 1 : -1
    })
    sorted.forEach((transfer, i) => {
      const fill = rowFill(i)
      paintRange(ws, r, 1, 7, fill)
      dataCell(ws, r, 1, excelDate(transfer.date), { numFmt: DATE_FMT, align: 'center', fill })
      dataCell(ws, r, 2, accountName(transfer.fromAccountId, settings.customAccounts), { fill })
      dataCell(ws, r, 3, accountName(transfer.toAccountId, settings.customAccounts), { fill })
      dataCell(ws, r, 4, transfer.currency, { align: 'center', fill })
      dataCell(ws, r, 5, transfer.amount, {
        numFmt: moneyFmt(transfer.currency),
        align: 'right',
        bold: true,
        fill,
      })
      dataCell(ws, r, 6, cleanText(transfer.note) || '—', {
        fill,
        color: transfer.note ? C.ink : C.muted,
      })
      dataCell(ws, r, 7, formatDateTime(transfer.createdAt), {
        align: 'center',
        fill,
        color: C.muted,
        size: 9.5,
      })
      r += 1
    })
  }

  r += 1
  sectionTitle(
    ws,
    r,
    `Ajustes de saldo · ${formatNumber(settings.accountAdjustments.length)} ${
      settings.accountAdjustments.length === 1 ? 'registro' : 'registros'
    }`,
    7,
  )
  r += 1
  headerRow(ws, r, ['Fecha', 'Cuenta', 'Moneda', 'Monto', 'Nota', 'Registrado'])
  ws.mergeCells(r, 6, r, 7)
  r += 1
  if (settings.accountAdjustments.length === 0) {
    emptyMessage(ws, r, 7, 'Sin ajustes de saldo registrados.')
  } else {
    const sorted = [...settings.accountAdjustments].sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1
      return a.createdAt < b.createdAt ? 1 : -1
    })
    sorted.forEach((adjustment, i) => {
      const fill = rowFill(i)
      paintRange(ws, r, 1, 7, fill)
      dataCell(ws, r, 1, excelDate(adjustment.date), { numFmt: DATE_FMT, align: 'center', fill })
      dataCell(ws, r, 2, accountName(adjustment.accountId, settings.customAccounts), { fill })
      dataCell(ws, r, 3, adjustment.currency, { align: 'center', fill })
      dataCell(ws, r, 4, adjustment.amount, {
        numFmt: moneyFmt(adjustment.currency),
        align: 'right',
        bold: true,
        fill,
        color: adjustment.amount < 0 ? C.expense : C.income,
      })
      dataCell(ws, r, 5, cleanText(adjustment.note) || '—', {
        fill,
        color: adjustment.note ? C.ink : C.muted,
      })
      ws.mergeCells(r, 6, r, 7)
      dataCell(ws, r, 6, formatDateTime(adjustment.createdAt), {
        align: 'center',
        fill,
        color: C.muted,
        size: 9.5,
      })
      r += 1
    })
  }
}

export function buildWorkbook(
  workbook: any,
  transactions: Transaction[],
  settings: Settings,
): void {
  workbook.creator = 'Ruta · Finanzas personales'
  workbook.lastModifiedBy = 'Ruta'
  workbook.created = new Date()
  workbook.modified = new Date()
  workbook.title = 'Reporte financiero Ruta'
  workbook.subject = 'Ingresos, gastos, rendimiento Uber, monedas y cuentas'
  workbook.description =
    'Reporte generado localmente por Ruta. Movimientos en su moneda original; resúmenes convertidos a COP.'
  workbook.keywords = 'finanzas personales, uber, ingresos, gastos, contabilidad'
  workbook.calcProperties.fullCalcOnLoad = true

  const custom = settings.customCategories ?? []
  const copTransactions = toCopTransactions(transactions, settings)
  buildResumen(workbook, copTransactions, settings, custom)
  buildMovimientos(workbook, transactions, custom, settings.customAccounts)
  buildUber(workbook, copTransactions, custom)
  buildMensual(workbook, copTransactions)
  buildCategorias(workbook, copTransactions, custom)
  buildMonedas(workbook, transactions, settings)
  buildCuentas(workbook, transactions, settings)
}

export function excelFilename(date: Date = new Date()): string {
  return `Ruta_Finanzas_${toDateKey(date)}.xlsx`
}

export interface ExcelFile {
  blob: Blob
  filename: string
}

/** Genera el archivo .xlsx real (7 hojas con estilos y filtros). */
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
  'Uber',
  'Mensual',
  'Categorías',
  'Monedas',
  'Cuentas',
] as const
