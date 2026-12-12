import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { dayName, fmtMoney, pnlColor } from '../lib/format'
import type { PartialExitRow, TradeRow } from '../lib/trades'
import ScreenshotManager from './ScreenshotManager'

function D({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div>
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`text-sm font-medium ${className}`}>{children ?? '—'}</div>
    </div>
  )
}

const dt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—')
const v = (x: number | string | null | undefined) => (x == null || x === '' ? '—' : x)

export default function TradeDetail({
  trade, strategyName, onClose,
}: { trade: TradeRow; strategyName: string; onClose: () => void }) {
  const [partials, setPartials] = useState<PartialExitRow[]>([])

  useEffect(() => {
    supabase
      .from('partial_exits')
      .select('*')
      .eq('trade_id', trade.id)
      .order('exit_time')
      .then(({ data }) => setPartials((data ?? []) as PartialExitRow[]))
  }, [trade.id])

  const closed = trade.status === 'Closed'

  return (
    <div className="fixed inset-0 z-50 bg-black/70 overflow-y-auto" onClick={onClose}>
      <div className="min-h-full grid place-items-center p-4">
        <div className="card w-full max-w-3xl p-5 md:p-6" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">
                {trade.symbol}{' '}
                <span className={trade.direction === 'Long' ? 'text-profit' : 'text-loss'}>{trade.direction}</span>
              </h2>
              <p className="text-sm text-slate-400">
                {trade.trade_date} · {dayName(trade.trade_date)} · {trade.status}
              </p>
            </div>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-white">
              <X size={20} />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-5">
            <D label="Market">{trade.market_type}</D>
            <D label="Session">{v(trade.trading_session)}</D>
            <D label="Timeframe">{v(trade.timeframe)}</D>
            <D label="Strategy">{strategyName || '—'}</D>
            <D label="Entry time">{dt(trade.entry_time)}</D>
            <D label="Entry price">{trade.entry_price}</D>
            <D label="Stop loss">{v(trade.stop_loss)}</D>
            <D label="Take profit">{v(trade.take_profit)}</D>
            <D label="Lot size">{trade.lot_size}</D>
            <D label="Planned risk">{trade.planned_risk_amount == null ? '—' : fmtMoney(Number(trade.planned_risk_amount))}</D>
            <D label="Risk %">{trade.risk_percent == null ? '—' : `${trade.risk_percent}%`}</D>
            <D label="Planned RR">{trade.planned_rr == null ? '—' : `1 : ${trade.planned_rr}`}</D>
          </div>

          {closed && (
            <>
              <div className="my-5 border-t border-line" />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <D label="Exit time">{dt(trade.exit_time)}</D>
                <D label="Final exit price">{v(trade.exit_price)}</D>
                <D label="Exit reason">{v(trade.exit_reason)}</D>
                <D label="Gross P&L" className={pnlColor(Number(trade.gross_pnl))}>{fmtMoney(trade.gross_pnl == null ? null : Number(trade.gross_pnl), true)}</D>
                <D label="Fees">{fmtMoney(Number(trade.commission))}</D>
                <D label="Swap">{fmtMoney(Number(trade.swap))}</D>
                <D label="Net P&L" className={pnlColor(Number(trade.net_pnl))}>{fmtMoney(trade.net_pnl == null ? null : Number(trade.net_pnl), true)}</D>
                <D label="Actual R" className={pnlColor(Number(trade.r_multiple))}>{trade.r_multiple == null ? '—' : `${trade.r_multiple}R`}</D>
                <D label="Pips / points">{v(trade.pips)}</D>
                <D label="Starting balance">{fmtMoney(trade.starting_balance == null ? null : Number(trade.starting_balance))}</D>
                <D label="Closing balance">{fmtMoney(trade.closing_balance == null ? null : Number(trade.closing_balance))}</D>
              </div>
            </>
          )}

          {partials.length > 0 && (
            <>
              <div className="my-5 border-t border-line" />
              <h3 className="text-sm font-semibold mb-2">Partial exits</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[460px]">
                  <thead>
                    <tr className="text-left text-xs text-slate-400">
                      <th className="py-1">Price</th>
                      <th>Lots</th>
                      <th>Gross</th>
                      <th>Fees</th>
                      <th>Swap</th>
                      <th>Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partials.map((p) => (
                      <tr key={p.id} className="border-t border-line/60">
                        <td className="py-1.5">{p.exit_price}</td>
                        <td>{p.closed_lots}</td>
                        <td className={pnlColor(Number(p.gross_pnl))}>{fmtMoney(Number(p.gross_pnl))}</td>
                        <td>{fmtMoney(Number(p.fees))}</td>
                        <td>{fmtMoney(Number(p.swap))}</td>
                        <td className={pnlColor(Number(p.net_pnl))}>{fmtMoney(Number(p.net_pnl))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="my-5 border-t border-line" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <D label="Rules followed">{v(trade.rules_followed)}</D>
            <D label="Entry quality">{trade.entry_quality == null ? '—' : `${trade.entry_quality} / 5`}</D>
            <D label="Emotional state">{v(trade.emotional_state)}</D>
          </div>
          <div className="space-y-3 mt-4">
            <D label="Mistakes">{trade.mistakes?.length ? trade.mistakes.join(', ') : '—'}</D>
            <D label="Lessons learned">{v(trade.lessons_learned)}</D>
            <D label="Notes">{v(trade.notes)}</D>
          </div>

          <div className="my-5 border-t border-line" />
          <h3 className="text-sm font-semibold mb-3">Screenshots</h3>
          <ScreenshotManager tradeId={trade.id} />
        </div>
      </div>
    </div>
  )
}