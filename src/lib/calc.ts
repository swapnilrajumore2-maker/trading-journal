export type Direction = 'Long' | 'Short'

export type SymbolSpec = {
  symbol: string
  contractSize: number
  pipSize: number
  tickSize: number
  tickValue: number | null // 1 lot cha 1 tick cha value, account currency (USD) madhe
  minLot: number
  lotStep: number
  priceDecimals: number
}

export class CalcError extends Error {}

const EPS = 1e-9

export function round(n: number, decimals = 2): number {
  const f = 10 ** decimals
  return Math.round((n + Number.EPSILON) * f) / f
}

function tickValueOf(spec: SymbolSpec): number {
  const missing: string[] = []
  if (!(spec.contractSize > 0)) missing.push('contract size')
  if (!(spec.pipSize > 0)) missing.push('pip size')
  if (!(spec.tickSize > 0)) missing.push('tick size')
  if (spec.tickValue == null || !(spec.tickValue > 0)) missing.push('tick value')
  if (missing.length > 0) {
    throw new CalcError(
      `${spec.symbol}: ${missing.join(', ')} set nahi. Settings -> Symbol Specifications madhe configure kara.`
    )
  }
  return spec.tickValue as number
}

/** Price movement tumchya baju ne: Long = exit - entry, Short = entry - exit */
export function priceMove(direction: Direction, entry: number, exit: number): number {
  return direction === 'Long' ? exit - entry : entry - exit
}

/** Money (account currency) for a price move on given lots */
function moneyForMove(spec: SymbolSpec, move: number, lots: number): number {
  const tickValue = tickValueOf(spec)
  const ticks = round(move / spec.tickSize, 6)
  return ticks * tickValue * lots
}

export function pips(spec: SymbolSpec, direction: Direction, entry: number, exit: number): number {
  tickValueOf(spec)
  return round(priceMove(direction, entry, exit) / spec.pipSize, 1)
}

export function grossPnl(
  spec: SymbolSpec,
  direction: Direction,
  entry: number,
  exit: number,
  lots: number
): number {
  return round(moneyForMove(spec, priceMove(direction, entry, exit), lots), 2)
}

/** fees ani swap donhi "kharch" mhanun taka (positive = kharch, negative = credit) */
export function netPnl(gross: number, fees: number, swap: number): number {
  return round(gross - fees - swap, 2)
}

export function validateLots(spec: SymbolSpec, lots: number): void {
  if (!(lots > 0)) throw new CalcError('Lot size 0 peksha jast pahije.')
  if (lots < spec.minLot - EPS) {
    throw new CalcError(`${spec.symbol} cha minimum lot ${spec.minLot} ahe.`)
  }
  const steps = lots / spec.lotStep
  if (Math.abs(steps - Math.round(steps)) > 1e-6) {
    throw new CalcError(`${spec.symbol} cha lot step ${spec.lotStep} ahe. Lot size tya pramane taka.`)
  }
}

export function validateLevels(
  direction: Direction,
  entry: number,
  stopLoss: number | null,
  takeProfit: number | null
): void {
  if (stopLoss != null) {
    if (direction === 'Long' && !(stopLoss < entry)) {
      throw new CalcError('Long trade madhe Stop Loss entry price peksha khali pahije.')
    }
    if (direction === 'Short' && !(stopLoss > entry)) {
      throw new CalcError('Short trade madhe Stop Loss entry price peksha var pahije.')
    }
  }
  if (takeProfit != null) {
    if (direction === 'Long' && !(takeProfit > entry)) {
      throw new CalcError('Long trade madhe Take Profit entry price peksha var pahije.')
    }
    if (direction === 'Short' && !(takeProfit < entry)) {
      throw new CalcError('Short trade madhe Take Profit entry price peksha khali pahije.')
    }
  }
}

export function plannedRiskAmount(
  spec: SymbolSpec,
  entry: number,
  stopLoss: number,
  lots: number
): number {
  return round(moneyForMove(spec, Math.abs(entry - stopLoss), lots), 2)
}

export function riskPercent(riskAmount: number, balance: number): number {
  if (!(balance > 0)) throw new CalcError('Risk % sathi account balance 0 peksha jast pahije.')
  return round((riskAmount / balance) * 100, 2)
}

export function plannedRR(entry: number, stopLoss: number, takeProfit: number): number {
  const risk = Math.abs(entry - stopLoss)
  if (!(risk > 0)) throw new CalcError('Stop Loss entry price barobar nasava.')
  return round(Math.abs(takeProfit - entry) / risk, 2)
}

// ---------- Partial exits ----------

export type ExitLeg = { price: number; lots: number; fees: number; swap: number }
export type LegResult = ExitLeg & { gross: number; net: number; pips: number }

export type TradeInput = {
  spec: SymbolSpec
  direction: Direction
  entryPrice: number
  lots: number
  stopLoss: number | null
  partials: ExitLeg[]
  /** Shevatcha exit: ujvya rahilelya sagalya lots band karto */
  finalExit: { price: number; fees: number; swap: number } | null
}

export type TradeSummary = {
  legs: LegResult[]
  closedLots: number
  remainingLots: number
  status: 'Open' | 'Closed'
  weightedExitPrice: number | null
  grossPnl: number
  fees: number
  swap: number
  netPnl: number
  pips: number | null
  initialRisk: number | null
  rMultiple: number | null
}

export function summarizeTrade(t: TradeInput): TradeSummary {
  const { spec, direction, entryPrice, lots } = t
  validateLots(spec, lots)

  const partialLots = t.partials.reduce((s, p) => s + p.lots, 0)
  if (partialLots > lots + EPS) {
    throw new CalcError('Partial exits cha total lots, trade chya lot size peksha jast ahe.')
  }

  const legsIn: ExitLeg[] = [...t.partials]
  if (t.finalExit) {
    const remaining = round(lots - partialLots, 4)
    if (remaining <= EPS) {
      throw new CalcError('Sagale lots partial exits ne already band zale ahet.')
    }
    legsIn.push({ price: t.finalExit.price, lots: remaining, fees: t.finalExit.fees, swap: t.finalExit.swap })
  }

  const legs: LegResult[] = legsIn.map((l) => {
    const gross = grossPnl(spec, direction, entryPrice, l.price, l.lots)
    return {
      ...l,
      gross,
      net: netPnl(gross, l.fees, l.swap),
      pips: pips(spec, direction, entryPrice, l.price),
    }
  })

  const closedLots = round(legs.reduce((s, l) => s + l.lots, 0), 4)
  const remainingRaw = round(lots - closedLots, 4)
  const remainingLots = remainingRaw <= EPS ? 0 : remainingRaw

  const weightedExitPrice =
    closedLots > 0
      ? round(legs.reduce((s, l) => s + l.price * l.lots, 0) / closedLots, spec.priceDecimals)
      : null

  const sum = (f: (l: LegResult) => number) => round(legs.reduce((s, l) => s + f(l), 0), 2)
  const gross = sum((l) => l.gross)
  const fees = sum((l) => l.fees)
  const swap = sum((l) => l.swap)
  const net = sum((l) => l.net)

  const initialRisk = t.stopLoss != null ? plannedRiskAmount(spec, entryPrice, t.stopLoss, lots) : null
  const rMultiple = initialRisk && initialRisk > 0 ? round(net / initialRisk, 2) : null

  return {
    legs,
    closedLots,
    remainingLots,
    status: legs.length > 0 && remainingLots === 0 ? 'Closed' : 'Open',
    weightedExitPrice,
    grossPnl: gross,
    fees,
    swap,
    netPnl: net,
    pips: weightedExitPrice != null ? pips(spec, direction, entryPrice, weightedExitPrice) : null,
    initialRisk,
    rMultiple,
  }
}