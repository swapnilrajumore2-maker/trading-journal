import { describe, it, expect } from 'vitest'
import {
  CalcError, grossPnl, netPnl, pips, plannedRiskAmount, plannedRR,
  riskPercent, summarizeTrade, validateLevels, validateLots,
} from './calc'
import type { SymbolSpec } from './calc'

const gold: SymbolSpec = {
  symbol: 'XAUUSD', contractSize: 100, pipSize: 0.1, tickSize: 0.01,
  tickValue: 1, minLot: 0.01, lotStep: 0.01, priceDecimals: 2,
}
const eur: SymbolSpec = {
  symbol: 'EURUSD', contractSize: 100000, pipSize: 0.0001, tickSize: 0.00001,
  tickValue: 1, minLot: 0.01, lotStep: 0.01, priceDecimals: 5,
}
const jpy: SymbolSpec = {
  symbol: 'USDJPY', contractSize: 100000, pipSize: 0.01, tickSize: 0.001,
  tickValue: null, minLot: 0.01, lotStep: 0.01, priceDecimals: 3,
}

describe('P&L', () => {
  it('gold long profit', () => {
    expect(grossPnl(gold, 'Long', 2000, 2010, 1)).toBe(1000)
    expect(pips(gold, 'Long', 2000, 2010)).toBe(100)
  })
  it('gold long loss on 0.1 lot', () => {
    expect(grossPnl(gold, 'Long', 2000, 1990, 0.1)).toBe(-100)
  })
  it('gold short loss', () => {
    expect(grossPnl(gold, 'Short', 2000, 2010, 1)).toBe(-1000)
  })
  it('eurusd short profit', () => {
    expect(grossPnl(eur, 'Short', 1.1, 1.095, 1)).toBe(500)
    expect(pips(eur, 'Short', 1.1, 1.095)).toBe(50)
  })
  it('net pnl subtracts fees and swap, credit swap adds', () => {
    expect(netPnl(100, 7, 3)).toBe(90)
    expect(netPnl(100, 7, -3)).toBe(96)
  })
  it('missing tick value throws instead of guessing', () => {
    expect(() => grossPnl(jpy, 'Long', 150, 151, 1)).toThrow(CalcError)
  })
})

describe('Risk and RR', () => {
  it('risk amount, risk percent and planned RR', () => {
    const risk = plannedRiskAmount(gold, 2000, 1995, 0.2)
    expect(risk).toBe(100)
    expect(riskPercent(risk, 5000)).toBe(2)
    expect(plannedRR(2000, 1995, 2010)).toBe(2)
  })
})

describe('Validation', () => {
  it('lot step and minimum lot', () => {
    expect(() => validateLots(gold, 0.015)).toThrow(CalcError)
    expect(() => validateLots(gold, 0.001)).toThrow(CalcError)
    expect(() => validateLots(gold, 0.05)).not.toThrow()
  })
  it('SL/TP on wrong side', () => {
    expect(() => validateLevels('Long', 2000, 2005, 2010)).toThrow(CalcError)
    expect(() => validateLevels('Short', 2000, 2005, 1990)).not.toThrow()
  })
})

describe('Partial exits', () => {
  it('partial + final exit, no double counting', () => {
    const s = summarizeTrade({
      spec: gold, direction: 'Long', entryPrice: 2000, lots: 1, stopLoss: 1990,
      partials: [{ price: 2010, lots: 0.5, fees: 5, swap: 0 }],
      finalExit: { price: 1995, fees: 5, swap: 0 },
    })
    expect(s.grossPnl).toBe(250)
    expect(s.netPnl).toBe(240)
    expect(s.closedLots).toBe(1)
    expect(s.remainingLots).toBe(0)
    expect(s.status).toBe('Closed')
    expect(s.weightedExitPrice).toBe(2002.5)
    expect(s.initialRisk).toBe(1000)
    expect(s.rMultiple).toBe(0.24)
  })
  it('only partial exit keeps trade open', () => {
    const s = summarizeTrade({
      spec: gold, direction: 'Long', entryPrice: 2000, lots: 1, stopLoss: 1990,
      partials: [{ price: 2010, lots: 0.4, fees: 0, swap: 0 }],
      finalExit: null,
    })
    expect(s.netPnl).toBe(400)
    expect(s.remainingLots).toBe(0.6)
    expect(s.status).toBe('Open')
  })
  it('over-closing is rejected', () => {
    expect(() =>
      summarizeTrade({
        spec: gold, direction: 'Long', entryPrice: 2000, lots: 1, stopLoss: null,
        partials: [
          { price: 2010, lots: 0.6, fees: 0, swap: 0 },
          { price: 2012, lots: 0.6, fees: 0, swap: 0 },
        ],
        finalExit: null,
      })
    ).toThrow(CalcError)
  })
})