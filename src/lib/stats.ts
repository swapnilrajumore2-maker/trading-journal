import type { TradeRow } from './trades'
import { round } from './calc'

export type Closed = TradeRow & { net_pnl: number }
export type Best = { name: string; pnl: number; trades: number }
export type DayInfo = { pnl: number; closed: number; open: number; noTrade: boolean }

export type Stats = {
  totalTrades: number
  openTrades: number
  closedCount: number
  wins: number
  losses: number
  breakeven: number
  winRate: number | null
  lossRate: number | null
  netPnl: number
  todayPnl: number
  grossProfit: number
  grossLoss: number
  profitFactor: number | null
  avgWin: number | null
  avgLoss: number | null
  avgR: number | null
  maxDrawdown: number
  maxDrawdownPct: number | null
  maxWinStreak: number
  maxLossStreak: number
  curWinStreak: number
  curLossStreak: number
  bestSession: Best | null
  bestSymbol: Best | null
  bestStrategy: Best | null
}

/** Fakt Closed trades (realized). Open trades kadhihi P&L madhe dhartlya jat nahit. */
export function closedOf(trades: TradeRow[]): Closed[] {
  return trades
    .filter((t) => t.status === 'Closed' && t.net_pnl != null)
    .map((t) => ({ ...t, net_pnl: Number(t.net_pnl) }))
    .sort((a, b) => a.trade_date.localeCompare(b.trade_date))
}

const sum = (arr: Closed[]) => arr.reduce((a, t) => a + t.net_pnl, 0)

function best(closed: Closed[], keyOf: (t: Closed) => string | null): Best | null {
  const m = new Map<string, { pnl: number; trades: number }>()
  for (const t of closed) {
    const k = keyOf(t)
    if (!k) continue
    const cur = m.get(k) ?? { pnl: 0, trades: 0 }
    cur.pnl += t.net_pnl
    cur.trades += 1
    m.set(k, cur)
  }
  let top: Best | null = null
  for (const [name, v] of m) {
    if (!top || v.pnl > top.pnl) top = { name, pnl: round(v.pnl, 2), trades: v.trades }
  }
  return top
}

export function computeStats(
  trades: TradeRow[],
  opts: { startingBalance: number; today: string; strategyNames: Map<string, string> }
): Stats {
  const closed = closedOf(trades)
  const n = closed.length
  const winners = closed.filter((t) => t.net_pnl > 0)
  const losers = closed.filter((t) => t.net_pnl < 0)
  const grossProfit = round(sum(winners), 2)
  const grossLoss = round(Math.abs(sum(losers)), 2)

  const rs = closed.filter((t) => t.r_multiple != null).map((t) => Number(t.r_multiple))

  // Drawdown: trade equity (starting balance + closed P&L). Deposits/withdrawals dhartle jat nahit.
  let equity = opts.startingBalance
  let peak = equity
  let maxDd = 0
  let maxDdPct: number | null = null
  // Streaks (breakeven donhi streak todto)
  let maxWin = 0
  let maxLoss = 0
  let curWin = 0
  let curLoss = 0

  for (const t of closed) {
    equity += t.net_pnl
    if (equity > peak) peak = equity
    const dd = peak - equity
    if (dd > maxDd) {
      maxDd = dd
      maxDdPct = peak > 0 ? round((dd / peak) * 100, 2) : null
    }
    if (t.net_pnl > 0) {
      curWin += 1
      curLoss = 0
    } else if (t.net_pnl < 0) {
      curLoss += 1
      curWin = 0
    } else {
      curWin = 0
      curLoss = 0
    }
    if (curWin > maxWin) maxWin = curWin
    if (curLoss > maxLoss) maxLoss = curLoss
  }

  return {
    totalTrades: trades.length,
    openTrades: trades.filter((t) => t.status === 'Open').length,
    closedCount: n,
    wins: winners.length,
    losses: losers.length,
    breakeven: n - winners.length - losers.length,
    winRate: n > 0 ? round((winners.length / n) * 100, 1) : null,
    lossRate: n > 0 ? round((losers.length / n) * 100, 1) : null,
    netPnl: round(sum(closed), 2),
    todayPnl: round(sum(closed.filter((t) => t.trade_date === opts.today)), 2),
    grossProfit,
    grossLoss,
    profitFactor: grossLoss > 0 ? round(grossProfit / grossLoss, 2) : null,
    avgWin: winners.length > 0 ? round(sum(winners) / winners.length, 2) : null,
    avgLoss: losers.length > 0 ? round(sum(losers) / losers.length, 2) : null,
    avgR: rs.length > 0 ? round(rs.reduce((a, b) => a + b, 0) / rs.length, 2) : null,
    maxDrawdown: round(maxDd, 2),
    maxDrawdownPct: maxDdPct,
    maxWinStreak: maxWin,
    maxLossStreak: maxLoss,
    curWinStreak: curWin,
    curLossStreak: curLoss,
    bestSession: best(closed, (t) => t.trading_session),
    bestSymbol: best(closed, (t) => t.symbol),
    bestStrategy: best(closed, (t) => (t.strategy_id ? opts.strategyNames.get(t.strategy_id) ?? null : null)),
  }
}

/** Equity curve: Start + deposits/withdrawals + closed P&L (date-wise). Shevatcha point = current balance. */
export function equityCurve(
  closed: Closed[],
  flows: { date: string; amount: number }[],
  start: number
): { date: string; balance: number }[] {
  const delta = new Map<string, number>()
  for (const t of closed) delta.set(t.trade_date, (delta.get(t.trade_date) ?? 0) + t.net_pnl)
  for (const f of flows) delta.set(f.date, (delta.get(f.date) ?? 0) + f.amount)
  const dates = Array.from(delta.keys()).sort()
  if (dates.length === 0) return []
  let bal = start
  const pts = [{ date: 'Start', balance: round(start, 2) }]
  for (const d of dates) {
    bal += delta.get(d) ?? 0
    pts.push({ date: d, balance: round(bal, 2) })
  }
  return pts
}

export function dailySeries(closed: Closed[], last = 30): { date: string; pnl: number }[] {
  const m = new Map<string, number>()
  for (const t of closed) m.set(t.trade_date, (m.get(t.trade_date) ?? 0) + t.net_pnl)
  return Array.from(m.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-last)
    .map(([date, pnl]) => ({ date, pnl: round(pnl, 2) }))
}

export function monthlySeries(closed: Closed[], last = 12): { month: string; pnl: number; trades: number }[] {
  const m = new Map<string, { pnl: number; trades: number }>()
  for (const t of closed) {
    const k = t.trade_date.slice(0, 7)
    const cur = m.get(k) ?? { pnl: 0, trades: 0 }
    cur.pnl += t.net_pnl
    cur.trades += 1
    m.set(k, cur)
  }
  return Array.from(m.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-last)
    .map(([month, v]) => ({ month, pnl: round(v.pnl, 2), trades: v.trades }))
}

export function buildDayMap(trades: TradeRow[], noTradeDates: string[]): Map<string, DayInfo> {
  const m = new Map<string, DayInfo>()
  const get = (d: string) => {
    let x = m.get(d)
    if (!x) {
      x = { pnl: 0, closed: 0, open: 0, noTrade: false }
      m.set(d, x)
    }
    return x
  }
  for (const t of trades) {
    const x = get(t.trade_date)
    if (t.status === 'Closed' && t.net_pnl != null) {
      x.pnl = round(x.pnl + Number(t.net_pnl), 2)
      x.closed += 1
    } else {
      x.open += 1
    }
  }
  for (const d of noTradeDates) get(d).noTrade = true
  return m
}

export function monthSummary(trades: TradeRow[], noTradeDates: string[], ym: string) {
  const inMonth = trades.filter((t) => t.trade_date.startsWith(ym))
  const closed = closedOf(inMonth)
  const wins = closed.filter((t) => t.net_pnl > 0).length
  const losses = closed.filter((t) => t.net_pnl < 0).length
  return {
    tradingDays: new Set(inMonth.map((t) => t.trade_date)).size,
    noTradeDays: noTradeDates.filter((d) => d.startsWith(ym)).length,
    trades: inMonth.length,
    wins,
    losses,
    netPnl: round(sum(closed), 2),
    winRate: closed.length > 0 ? round((wins / closed.length) * 100, 1) : null,
  }
}