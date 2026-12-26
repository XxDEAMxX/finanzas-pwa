export type TxType = 'income' | 'expense'
export type CurrencyCode = 'COP' | 'USD' | 'CAD'
export type ThemeName = 'light' | 'dark' | 'pink'
export type IncomeSource = 'uber' | 'other'
export type ExpenseScope = 'personal' | 'work'
export type PaymentMethod =
  | 'efectivo'
  | 'nequi'
  | 'daviplata'
  | 'transferencia'
  | 'tarjeta'
  | 'otro'

export interface Transaction {
  id: string
  type: TxType
  /** Monto en la moneda del movimiento (COP entero; USD/CAD con 2 decimales). */
  amount: number
  /** Moneda del movimiento. */
  currency: CurrencyCode
  /** Fecha local en formato YYYY-MM-DD. */
  date: string
  category: string
  description: string
  paymentMethod: PaymentMethod
  /** Solo ingresos: Uber u otro ingreso. */
  source?: IncomeSource
  /** Solo gastos: personal o del trabajo (Uber). */
  scope?: ExpenseScope
  createdAt: string
  updatedAt: string
}

export interface CustomCategory {
  id: string
  label: string
  type: TxType
  /** Clave del ícono elegido en CUSTOM_ICON_OPTIONS. */
  icon: string
  /** Color hexadecimal #RRGGBB. */
  color: string
}

export interface ExchangeRates {
  /** Pesos colombianos por 1 dólar americano. */
  usdCop: number
  /** Pesos colombianos por 1 dólar canadiense. */
  cadCop: number
}

export type SavingsMovementType = 'deposit' | 'withdrawal'

export interface SavingsAccount {
  id: string
  name: string
  currency: CurrencyCode
  initialBalance: number
  createdAt: string
}

export interface SavingsMovement {
  id: string
  accountId: string
  type: SavingsMovementType
  amount: number
  date: string
  note: string
  createdAt: string
}

export interface Settings {
  userName: string
  /** Presupuesto mensual de gastos totales. null = sin presupuesto. */
  monthlyBudget: number | null
  /** Meta mensual de ingresos de Uber. null = sin meta. */
  uberGoal: number | null
  /** Tema visual de la app. */
  theme: ThemeName
  /** Categorías creadas por el usuario (las de por defecto no se incluyen aquí). */
  customCategories: CustomCategory[]
  /** Tasas para convertir entre COP, USD y CAD (actualizadas o editadas). */
  exchangeRates: ExchangeRates
  /** Fecha ISO de la última actualización de tasas (automática o manual). */
  exchangeRatesUpdatedAt: string | null
  /** Origen de las tasas: fuente pública o 'manual'. */
  exchangeRatesSource: string | null
  /** Cuentas de ahorro por divisa. */
  savingsAccounts: SavingsAccount[]
  /** Abonos y retiros de las cuentas de ahorro. */
  savingsMovements: SavingsMovement[]
}

export interface BackupFile {
  app: 'ruta'
  kind: 'backup'
  version: 1
  exportedAt: string
  settings: Settings
  transactions: Transaction[]
}

export type Tab = 'home' | 'movements' | 'savings' | 'insights' | 'settings'

export type QuickAddKind = 'uber' | 'income' | 'expense'

export interface TxFormSeed {
  type: TxType
  currency?: CurrencyCode
  source?: IncomeSource
  scope?: ExpenseScope
  category?: string
  paymentMethod?: PaymentMethod
  date?: string
}

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastMessage {
  id: number
  message: string
  tone: 'success' | 'info' | 'error'
  action?: ToastAction
}

export interface StorageInfo {
  idbOk: boolean
  localOk: boolean
  persisted: boolean
  recovered: boolean
}
