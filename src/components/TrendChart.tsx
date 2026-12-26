import { useLayoutEffect, useRef, useState } from 'react'
import type { MonthSummary } from '../lib/calc'
import type { CurrencyCode } from '../types'
import { monthLabelCapitalized, monthShort } from '../lib/dates'
import { formatAxisCurrency, formatCurrency } from '../lib/currencies'

interface TrendChartProps {
  series: MonthSummary[]
  currency?: CurrencyCode
}

function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 100_000
  const exponent = Math.pow(10, Math.floor(Math.log10(value)))
  const fraction = value / exponent
  let nice: number
  if (fraction <= 1) nice = 1
  else if (fraction <= 2) nice = 2
  else if (fraction <= 4) nice = 4
  else if (fraction <= 5) nice = 5
  else nice = 10
  return nice * exponent
}

/**
 * Barras agrupadas de ingresos vs. gastos por mes. Mide el ancho real del
 * contenedor para que los textos conserven su tamaño en iPhone y escritorio.
 */
export function TrendChart({ series, currency = 'COP' }: TrendChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(560)

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = () => {
      const measured = Math.round(el.getBoundingClientRect().width)
      if (measured > 0) setWidth(Math.max(280, measured))
    }
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const compact = width < 460
  const height = compact ? 224 : 264
  const pad = {
    top: 14,
    right: 8,
    bottom: 34,
    left: compact ? 50 : 58,
  }
  const plotW = Math.max(100, width - pad.left - pad.right)
  const plotH = height - pad.top - pad.bottom
  const maxData = Math.max(1, ...series.map((m) => Math.max(m.income, m.expenses)))
  const maxValue = niceCeil(maxData)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxValue * t))
  const count = Math.max(1, series.length)
  const groupW = plotW / count
  const barW = Math.min(24, Math.max(8, groupW * 0.2))
  const barGap = Math.min(9, Math.max(4, groupW * 0.065))
  const selectedIndex = count - 1

  const ariaSummary = series
    .map(
      (m) =>
        `${monthLabelCapitalized(m.month)}: ingresos ${formatCurrency(m.income, currency)}, gastos ${formatCurrency(m.expenses, currency)}`,
    )
    .join('. ')

  return (
    <div className="trend-chart" ref={wrapRef}>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Ingresos y gastos por mes. ${ariaSummary}`}
      >
        {series.map((_, index) => {
          if (index !== selectedIndex) return null
          const x = pad.left + index * groupW + 2
          return (
            <rect
              key="highlight"
              x={x}
              y={pad.top - 6}
              width={Math.max(groupW - 4, 0)}
              height={plotH + 6}
              rx={12}
              className="trend-highlight"
            />
          )
        })}

        {ticks.map((tick, index) => {
          const y = pad.top + plotH - (tick / maxValue) * plotH
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                className={index === 0 ? 'trend-axis' : 'trend-grid'}
                strokeWidth={1}
                strokeDasharray={index === 0 ? undefined : '3 5'}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize={compact ? 9.5 : 10.5}
                fontWeight={500}
                className="trend-tick-label"
              >
                {formatAxisCurrency(tick, currency)}
              </text>
            </g>
          )
        })}

        {series.map((m, index) => {
          const center = pad.left + index * groupW + groupW / 2
          const incomeH = m.income > 0 ? Math.max(3, (m.income / maxValue) * plotH) : 0
          const expenseH = m.expenses > 0 ? Math.max(3, (m.expenses / maxValue) * plotH) : 0
          const baseY = pad.top + plotH
          const incomeX = center - barGap / 2 - barW
          const expenseX = center + barGap / 2
          const isSelected = index === selectedIndex
          return (
            <g key={m.month}>
              <title>
                {`${monthLabelCapitalized(m.month)} · Ingresos ${formatCurrency(m.income, currency)} · Gastos ${formatCurrency(m.expenses, currency)} · Balance ${formatCurrency(m.balance, currency)}`}
              </title>
              {m.income > 0 ? (
                <rect
                  x={incomeX}
                  y={baseY - incomeH}
                  width={barW}
                  height={incomeH}
                  rx={Math.min(5, barW / 2)}
                  className="trend-bar-income"
                />
              ) : null}
              {m.expenses > 0 ? (
                <rect
                  x={expenseX}
                  y={baseY - expenseH}
                  width={barW}
                  height={expenseH}
                  rx={Math.min(5, barW / 2)}
                  className="trend-bar-expense"
                />
              ) : null}
              <text
                x={center}
                y={height - 11}
                textAnchor="middle"
                fontSize={compact ? 10.5 : 11.5}
                fontWeight={isSelected ? 800 : 500}
                className={`trend-month-label ${isSelected ? 'is-selected' : ''}`.trim()}
              >
                {monthShort(m.month)}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function TrendLegend() {
  return (
    <div className="trend-legend" aria-hidden="true">
      <span className="legend-item">
        <span className="legend-dot income" />
        Ingresos
      </span>
      <span className="legend-item">
        <span className="legend-dot expense" />
        Gastos
      </span>
    </div>
  )
}
