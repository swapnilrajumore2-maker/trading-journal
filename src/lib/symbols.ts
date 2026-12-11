import type { SymbolSpec } from './calc'

export type SymbolRow = {
  id: string
  broker_id: string | null
  symbol: string
  market_type: 'Forex' | 'Gold' | 'Custom'
  contract_size: number
  standard_lot_size: number
  pip_size: number
  tick_size: number
  tick_value: number | null
  min_lot: number
  lot_step: number
  price_decimals: number
  account_currency: string
}

/** Database row -> calculation engine cha SymbolSpec */
export function toSpec(r: SymbolRow): SymbolSpec {
  return {
    symbol: r.symbol,
    contractSize: Number(r.contract_size),
    pipSize: Number(r.pip_size),
    tickSize: Number(r.tick_size),
    tickValue: r.tick_value == null ? null : Number(r.tick_value),
    minLot: Number(r.min_lot),
    lotStep: Number(r.lot_step),
    priceDecimals: Number(r.price_decimals),
  }
}