import type { TradeRow } from './trades'
import type { Closed } from './stats'
import { round } from './calc'

export const NO_TRADE_REASONS = [
  'No Valid Trading Setup',
  'Market Sideways',
  'High Volatility / News Event',
  'Personal Reason',
  'Risk Management / Capital Protection',
  'Planned Trading Holiday',
  'Other',
] as const

export type NoTradeRow = {
  id: string
  no_trade_date: string
  reason: string
  custom_reason: string | null
  notes: string | null
}
export type JournalRow = { id: string; journal_date: string; notes: string | null }
export type Flow = { date: string; amount: number }
export type Discipline = 'No trades' | 'Not rated' | 'Followed' | 'Partial' | 'Broken'

/** Divasachi discipline status tya divashichya trades madhun (rules_followed) */
export function disciplineOf(trades: Pick<TradeRow, 'rules_followed'>[]): Discipline {
  if (trades.length === 0) return 'No trades'
  const rated = trades.filter((t) => t.rules_followed)
  if (rated.length === 0) return 'Not rated'
  if (rated.some((t) => t.rules_followed === 'No')) return 'Broken'
  if (rated.some((t) => t.rules_followed === 'Partially')) return 'Partial'
  return 'Followed'
}

/**
 * Divasachi starting ani closing balance.
 * Starting = divasachya aadhi paryant (Starting balance + deposits/withdrawals + closed P&L).
 * Closing = starting + tya divasacha closed P&L + tya divasache deposits/withdrawals.
 * Account opening date chya aadhicha divas -> null.
 */
export function dayBalances(
  date: string,
  start: number,
  openingDate: string | null | undefined,
  closed: Pick<Closed, 'trade_date' | 'net_pnl'>[],
  flows: Flow[]
) {
  if (openingDate && date < openingDate) return null
  let before = start
  let pnl = 0
  let flow = 0
  for (const t of closed) {
    if (t.trade_date < date) before += t.net_pnl
    else if (t.trade_date === date) pnl += t.net_pnl
  }
  for (const f of flows) {
    if (f.date < date) before += f.amount
    else if (f.date === date) flow += f.amount
  }
  return {
    startBal: round(before, 2),
    pnl: round(pnl, 2),
    flow: round(flow, 2),
    closeBal: round(before + pnl + flow, 2),
  }
}

export function noTradeStats(rows: NoTradeRow[], year: number, ym: string) {
  const yearRows = rows.filter((r) => r.no_trade_date.startsWith(`${year}-`))
  return {
    month: rows.filter((r) => r.no_trade_date.startsWith(ym)).length,
    year: yearRows.length,
    total: rows.length,
    byReason: NO_TRADE_REASONS.map((reason) => ({
      reason,
      count: yearRows.filter((r) => r.reason === reason).length,
    })),
  }
}