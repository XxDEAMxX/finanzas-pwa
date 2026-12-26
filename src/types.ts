export type TxType = 'income' | 'expense'
export type CurrencyCode = 'COP' | 'USD' | 'CAD'
export type CurrencyFilter = CurrencyCode | 'ALL'
export type ThemeName = 'light' | 'dark' | 'pink'
export type IncomeSource = 'uber' | 'other'
export type ExpenseScope = 'personal' | 'work'
export type PaymentMethod =
  | 'efectivo'
  | 'nu'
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
  /** Cuenta donde entra o sale el dinero (fija o personalizada). */
  accountId?: AccountId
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

export type FixedAccountId = 'cash' | 'nu' | 'nequi' | 'daviplata' | 'banco' | 'otro'
export type AccountId = string
export type AccountKind = 'cash' | 'account'

export interface CustomAccount {
  id: string
  name: string
  kind: AccountKind
  icon: string
  color: string
}

export interface AccountTransfer {
  id: string
  fromAccountId: AccountId
  toAccountId: AccountId
  amount: number
  currency: CurrencyCode
  date: string
  note: string
  createdAt: string
}

export interface AccountAdjustment {
  id: string
  accountId: AccountId
  /** Positivo si sube el saldo, negativo si baja. */
  amount: number
  currency: CurrencyCode
  date: string
  note: string
  createdAt: string
}

export interface FixedExpense {
  id: string
  /** Categoría de gasto (por defecto o personalizada). */
  categoryId: string
  /** Monto mensual planificado en pesos colombianos (COP). */
  amount: number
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
  /** Movimientos de dinero entre cuentas (no son ingresos ni gastos). */
  accountTransfers: AccountTransfer[]
  /** Ajustes de saldo de una cuenta (para fijar el dinero real disponible). */
  accountAdjustments: AccountAdjustment[]
  /** Cuentas creadas por el usuario (plataformas o billeteras propias). */
  customAccounts: CustomAccount[]
  /** Gastos fijos mensuales planificados por categoría (montos en COP). */
  fixedExpenses: FixedExpense[]
}

export interface BackupFile {
  app: 'ruta'
  kind: 'backup'
  version: 1
  exportedAt: string
  settings: Settings
  transactions: Transaction[]
}

export type Tab = 'home' | 'movements' | 'accounts' | 'insights' | 'settings'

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
