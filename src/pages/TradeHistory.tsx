import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import ConfirmDialog from '../components/ConfirmDialog'
import TradeDetail from '../components/TradeDetail'
import { fmtMoney, pnlColor } from '../lib/format'
import { SESSIONS, TIMEFRAMES } from '../lib/trades'
import type { TradeRow } from '../lib/trades'

type Filters = {
  q: string; from: string; to: string; symbol: string; market: string; direction: string
  strategy: string; timeframe: string; session: string; result: string; rules: string; status: string
}
const initial: Filters = {
  q: '', from: '', to: '', symbol: '', market: '', direction: '',
  strategy: '', timeframe: '', session: '', result: '', rules: '', status: '',
}

const PAGE = 25

function resultOf(t: TradeRow): 'Open' | 'Win' | 'Loss' | 'Breakeven' {
  if (t.status === 'Open') return 'Open'
  const n = Number(t.net_pnl)
  return n > 0 ? 'Win' : n < 0 ? 'Loss' : 'Breakeven'
}

const badge: Record<string, string> = {
  Win: 'bg-profit/15 text-profit',
  Loss: 'bg-loss/15 text-loss',
  Breakeven: 'bg-slate-500/20 text-slate-300',
  Open: 'bg-accent/20 text-accent',
}

export default function TradeHistory() {
  const [trades, setTrades] = useState<TradeRow[]>([])
  const [strategies, setStrategies] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [f, setF] = useState<Filters>(initial)
  const [page, setPage] = useState(0)
  const [viewing, setViewing] = useState<TradeRow | null>(null)
  const [toDelete, setToDelete] = useState<TradeRow | null>(null)

  const load = useCallback(async () => {
    const [t, s] = await Promise.all([
      supabase
        .from('trades')
        .select('*')
        .order('trade_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1000),
      supabase.from('strategies').select('id,name').order('name'),
    ])
    if (t.error) setError(t.error.message)
    setTrades((t.data ?? []) as TradeRow[])
    setStrategies((s.data ?? []) as { id: string; name: string }[])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const stratName = (id: string | null) => strategies.find((s) => s.id === id)?.name ?? ''
  const symbols = useMemo(() => Array.from(new Set(trades.map((t) => t.symbol))).sort(), [trades])

  function setFilter<K extends keyof Filters>(key: K, value: Filters[K]) {
    setF((old) => ({ ...old, [key]: value }))
    setPage(0)
  }

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase()
    return trades.filter((t) => {
      if (f.from && t.trade_date < f.from) return false
      if (f.to && t.trade_date > f.to) return false
      if (f.symbol && t.symbol !== f.symbol) return false
      if (f.market && t.market_type !== f.market) return false
      if (f.direction && t.direction !== f.direction) return false
      if (f.strategy && t.strategy_id !== f.strategy) return false
      if (f.timeframe && t.timeframe !== f.timeframe) return false
      if (f.session && t.trading_session !== f.session) return false
      if (f.result && resultOf(t) !== f.result) return false
      if (f.rules && t.rules_followed !== f.rules) return false
      if (f.status && t.status !== f.status) return false
      if (q) {
        const hay = [t.symbol, stratName(t.strategy_id), t.notes, t.lessons_learned, (t.mistakes ?? []).join(' ')]
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trades, f, strategies])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const slice = filtered.slice(page * PAGE, page * PAGE + PAGE)
  const closed = filtered.filter((t) => t.status === 'Closed')
  const net = closed.reduce((a, t) => a + Number(t.net_pnl ?? 0), 0)
  const wins = closed.filter((t) => Number(t.net_pnl) > 0).length

  async function removeTrade() {
    if (!toDelete) return
    const t = toDelete
    setToDelete(null)
    setError('')
    const { data: shots } = await supabase.from('trade_screenshots').select('storage_path').eq('trade_id', t.id)
    const paths = (shots ?? []).map((s) => s.storage_path as string)
    const { error: e } = await supabase.from('trades').delete().eq('id', t.id)
    if (e) return setError(e.message)
    if (paths.length > 0) await supabase.storage.from('trade-screenshots').remove(paths)
    load()
  }

  const sel = 'input text-sm py-2'

  if (loading) return <div className="text-slate-400">Loading...</div>

  if (trades.length === 0) {
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Trade History</h1>
        <div className="card mt-6 p-10 text-center">
          <h2 className="text-lg font-semibold">Ajun kontahi trade nahi</h2>
          <p className="text-sm text-slate-400 mt-2">Tumchi pahili trade add kara.</p>
          <Link to="/add-trade" className="btn-primary inline-flex items-center gap-2 mt-5">
            <Plus size={18} /> Add trade
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Trade History</h1>
        <Link to="/add-trade" className="btn-primary inline-flex items-center gap-2">
          <Plus size={16} /> Add trade
        </Link>
      </div>

      <div className="card p-4 mt-5">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <input className={`${sel} col-span-2`} placeholder="Search symbol, strategy, notes..." value={f.q} onChange={(e) => setFilter('q', e.target.value)} />
          <input className={sel} type="date" value={f.from} onChange={(e) => setFilter('from', e.target.value)} title="From" />
          <input className={sel} type="date" value={f.to} onChange={(e) => setFilter('to', e.target.value)} title="To" />
          <select className={sel} value={f.symbol} onChange={(e) => setFilter('symbol', e.target.value)}>
            <option value="">All symbols</option>
            {symbols.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className={sel} value={f.market} onChange={(e) => setFilter('market', e.target.value)}>
            <option value="">All markets</option>
            <option>Forex</option><option>Gold</option><option>Custom</option>
          </select>
          <select className={sel} value={f.direction} onChange={(e) => setFilter('direction', e.target.value)}>
            <option value="">Long / Short</option>
            <option>Long</option><option>Short</option>
          </select>
          <select className={sel} value={f.strategy} onChange={(e) => setFilter('strategy', e.target.value)}>
            <option value="">All strategies</option>
            {strategies.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select className={sel} value={f.timeframe} onChange={(e) => setFilter('timeframe', e.target.value)}>
            <option value="">All timeframes</option>
            {TIMEFRAMES.map((x) => <option key={x}>{x}</option>)}
          </select>
          <select className={sel} value={f.session} onChange={(e) => setFilter('session', e.target.value)}>
            <option value="">All sessions</option>
            {SESSIONS.map((x) => <option key={x}>{x}</option>)}
          </select>
          <select className={sel} value={f.result} onChange={(e) => setFilter('result', e.target.value)}>
            <option value="">Win / Loss</option>
            <option value="Win">Winning</option>
            <option value="Loss">Losing</option>
            <option value="Breakeven">Breakeven</option>
          </select>
          <select className={sel} value={f.rules} onChange={(e) => setFilter('rules', e.target.value)}>
            <option value="">Rules followed?</option>
            <option value="Yes">Followed (Yes)</option>
            <option value="Partially">Partially</option>
            <option value="No">Not followed (No)</option>
          </select>
          <select className={sel} value={f.status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">Open / Closed</option>
            <option>Open</option><option>Closed</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-sm">
          <div className="text-slate-400">
            {filtered.length} trades · {closed.length} closed · {wins} wins · Net{' '}
            <span className={`font-semibold ${pnlColor(net)}`}>{fmtMoney(net, true)}</span>
          </div>
          <button onClick={() => { setF(initial); setPage(0) }} className="text-accent hover:brightness-125">
            Clear filters
          </button>
        </div>
      </div>

      {error && <div className="text-sm text-loss mt-3">{error}</div>}

      <div className="card overflow-x-auto mt-4">
        <table className="w-full text-sm min-w-[1040px]">
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-line">
              <th className="p-3">Date</th>
              <th className="p-3">Symbol</th>
              <th className="p-3">Dir</th>
              <th className="p-3">Entry</th>
              <th className="p-3">Exit</th>
              <th className="p-3">Lots</th>
              <th className="p-3">Risk %</th>
              <th className="p-3">Plan RR</th>
              <th className="p-3">Actual R</th>
              <th className="p-3">Net P&amp;L</th>
              <th className="p-3">Result</th>
              <th className="p-3">Rules</th>
              <th className="p-3 w-28"></th>
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 && (
              <tr><td className="p-6 text-center text-slate-400" colSpan={13}>Ya filters la match honari trade nahi.</td></tr>
            )}
            {slice.map((t) => {
              const res = resultOf(t)
              return (
                <tr
                  key={t.id}
                  onClick={() => setViewing(t)}
                  className="border-b border-line/60 last:border-0 hover:bg-panel2/60 cursor-pointer"
                >
                  <td className="p-3 whitespace-nowrap">{t.trade_date}</td>
                  <td className="p-3 font-medium">{t.symbol}</td>
                  <td className={`p-3 ${t.direction === 'Long' ? 'text-profit' : 'text-loss'}`}>{t.direction}</td>
                  <td className="p-3">{t.entry_price}</td>
                  <td className="p-3">{t.exit_price ?? '—'}</td>
                  <td className="p-3">{t.lot_size}</td>
                  <td className="p-3">{t.risk_percent == null ? '—' : `${t.risk_percent}%`}</td>
                  <td className="p-3">{t.planned_rr == null ? '—' : `1:${t.planned_rr}`}</td>
                  <td className={`p-3 ${pnlColor(Number(t.r_multiple))}`}>{t.r_multiple == null ? '—' : `${t.r_multiple}R`}</td>
                  <td className={`p-3 font-medium ${pnlColor(Number(t.net_pnl))}`}>
                    {t.status === 'Closed' ? fmtMoney(Number(t.net_pnl), true) : '—'}
                  </td>
                  <td className="p-3">
                    <span className={`text-xs px-2 py-1 rounded-full ${badge[res]}`}>{res}</span>
                  </td>
                  <td className="p-3">{t.rules_followed ?? '—'}</td>
                  <td className="p-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setViewing(t)} className="p-2 text-slate-400 hover:text-white" title="View">
                        <Eye size={15} />
                      </button>
                      <Link to={`/trades/${t.id}/edit`} className="p-2 text-slate-400 hover:text-white" title="Edit">
                        <Pencil size={15} />
                      </Link>
                      <button onClick={() => setToDelete(t)} className="p-2 text-slate-400 hover:text-loss" title="Delete">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4 text-sm">
          <button disabled={page === 0} onClick={() => setPage(page - 1)} className="px-3 py-1.5 rounded-lg border border-line disabled:opacity-40">
            Previous
          </button>
          <span className="text-slate-400">Page {page + 1} / {pages}</span>
          <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="px-3 py-1.5 rounded-lg border border-line disabled:opacity-40">
            Next
          </button>
        </div>
      )}

      {viewing && (
        <TradeDetail trade={viewing} strategyName={stratName(viewing.strategy_id)} onClose={() => setViewing(null)} />
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Trade delete karaychi?"
        message={`${toDelete?.symbol ?? ''} (${toDelete?.trade_date ?? ''}) chi trade, tiche partial exits ani screenshots kayamche kaDhle jatil. Account balance aapoaap punha calculate hoil.`}
        onConfirm={removeTrade}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}