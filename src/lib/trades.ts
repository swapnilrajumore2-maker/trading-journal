export const SESSIONS = ['Asian', 'London', 'New York']
export const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1H', '4H', 'Daily']
export const EXIT_REASONS = ['Take Profit Hit', 'Stop Loss Hit', 'Manual Exit', 'Trailing Stop', 'Other']
export const EMOTIONS = ['Confident', 'Fear', 'Greed', 'FOMO', 'Revenge Trading', 'Neutral']

export type TradeRow = {
  id: string
  account_id: string
  symbol_spec_id: string | null
  strategy_id: string | null
  trade_date: string
  symbol: string
  market_type: string
  trading_session: string | null
  timeframe: string | null
  direction: 'Long' | 'Short'
  status: 'Open' | 'Closed'
  entry_time: string | null
  entry_price: number
  stop_loss: number | null
  take_profit: number | null
  lot_size: number
  planned_risk_amount: number | null
  risk_percent: number | null
  planned_rr: number | null
  exit_time: string | null
  exit_price: number | null
  exit_reason: string | null
  gross_pnl: number | null
  commission: number
  swap: number
  net_pnl: number | null
  r_multiple: number | null
  pips: number | null
  starting_balance: number | null
  closing_balance: number | null
  rules_followed: string | null
  entry_quality: number | null
  emotional_state: string | null
  mistakes: string[]
  lessons_learned: string | null
  notes: string | null
}

export type PartialExitRow = {
  id: string
  trade_id: string
  exit_price: number
  exit_time: string | null
  closed_lots: number
  gross_pnl: number
  fees: number
  swap: number
  net_pnl: number
}