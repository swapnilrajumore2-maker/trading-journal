import { describe, it, expect } from 'vitest'
import { computeStats } from './stats'
import type { TradeRow } from './trades'

let seq = 0
const t = (pnl: number | null, extra: Partial<TradeRow> = {}): TradeRow =>
  ({
    id: String(++seq),
    trade_date: '2026-01-01',
    symbol: 'XAUUSD',
    market_type: 'Gold',
    direction: 'Long',
    status: (pnl == null ? 'Open' : 'Closed') as 'Open' | 'Closed',
    net_pnl: pnl,
    r_multiple: null,
    trading_session: null,
    strategy_id: null,
    ...extra,
  }) as TradeRow

const opts = (start = 1000) => ({ startingBalance: start, today: '2026-01-01', strategyNames: new Map<string, string>() })

describe('computeStats', () => {
  it('win rate and profit factor', () => {
    const s = computeStats([t(100), t(-50), t(100), t(-50)], opts())
    expect(s.winRate).toBe(50)
    expect(s.grossProfit).toBe(200)
    expect(s.grossLoss).toBe(100)
    expect(s.profitFactor).toBe(2)
    expect(s.netPnl).toBe(100)
    expect(s.avgWin).toBe(100)
    expect(s.avgLoss).toBe(-50)
  })

  it('max drawdown from running peak', () => {
    const s = computeStats([t(100), t(-300), t(50), t(-100), t(500)], opts(1000))
    expect(s.maxDrawdown).toBe(350)
    expect(s.maxDrawdownPct).toBe(31.82)
  })

  it('consecutive wins and losses', () => {
    const s = computeStats([t(10), t(20), t(30), t(-5), t(-5), t(10)], opts())
    expect(s.maxWinStreak).toBe(3)
    expect(s.maxLossStreak).toBe(2)
    expect(s.curWinStreak).toBe(1)
    expect(s.curLossStreak).toBe(0)
  })

  it('open trades never count as realized P&L', () => {
    const s = computeStats([t(100), t(null)], opts())
    expect(s.netPnl).toBe(100)
    expect(s.openTrades).toBe(1)
    expect(s.closedCount).toBe(1)
    expect(s.totalTrades).toBe(2)
  })

  it('no losses gives null profit factor, not infinity', () => {
    const s = computeStats([t(100), t(50)], opts())
    expect(s.profitFactor).toBeNull()
    expect(s.grossLoss).toBe(0)
  })
})