import { describe, it, expect } from 'vitest'
import { dayBalances, disciplineOf, noTradeStats } from './journal'
import type { NoTradeRow } from './journal'

const c = (date: string, pnl: number) => ({ trade_date: date, net_pnl: pnl })

describe('dayBalances', () => {
  const closed = [c('2026-01-02', 100), c('2026-01-03', -40)]
  const flows = [{ date: '2026-01-03', amount: 500 }]

  it('start and close balance for a day', () => {
    const b = dayBalances('2026-01-03', 1000, '2026-01-01', closed, flows)!
    expect(b.startBal).toBe(1100)
    expect(b.pnl).toBe(-40)
    expect(b.flow).toBe(500)
    expect(b.closeBal).toBe(1560)
  })
  it('day without activity carries the balance forward', () => {
    const b = dayBalances('2026-01-10', 1000, '2026-01-01', closed, flows)!
    expect(b.startBal).toBe(1560)
    expect(b.closeBal).toBe(1560)
    expect(b.pnl).toBe(0)
  })
  it('before account opening date there is no balance', () => {
    expect(dayBalances('2025-12-31', 1000, '2026-01-01', closed, flows)).toBeNull()
  })
})

describe('disciplineOf', () => {
  const t = (r: string | null) => ({ rules_followed: r })
  it('no trades', () => expect(disciplineOf([])).toBe('No trades'))
  it('all followed', () => expect(disciplineOf([t('Yes'), t('Yes')])).toBe('Followed'))
  it('partial', () => expect(disciplineOf([t('Yes'), t('Partially')])).toBe('Partial'))
  it('any No means broken', () => expect(disciplineOf([t('Yes'), t('No'), t('Partially')])).toBe('Broken'))
  it('unrated trades', () => expect(disciplineOf([t(null)])).toBe('Not rated'))
})

describe('noTradeStats', () => {
  const r = (d: string, reason: string): NoTradeRow => ({
    id: d, no_trade_date: d, reason, custom_reason: null, notes: null,
  })
  it('counts month, year and reasons', () => {
    const rows = [
      r('2026-01-05', 'Market Sideways'),
      r('2026-01-09', 'Market Sideways'),
      r('2026-03-02', 'Other'),
      r('2025-12-31', 'Other'),
    ]
    const s = noTradeStats(rows, 2026, '2026-01')
    expect(s.month).toBe(2)
    expect(s.year).toBe(3)
    expect(s.total).toBe(4)
    expect(s.byReason.find((x) => x.reason === 'Market Sideways')?.count).toBe(2)
  })
})