import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAccount } from '../context/AccountContext'
import ActivityCalendar from '../components/ActivityCalendar'
import { fmtMoney, pnlColor, today } from '../lib/format'
import type { TradeRow } from '../lib/trades'
import {
  buildDayMap, closedOf, computeStats, dailySeries, equityCurve, monthSummary, monthlySeries,
} from '../lib/stats'

type Summary = { current_balance: number }
type Loaded = {
  trades: TradeRow[]
  strategies: { id: string; name: string }[]
  flows: { date: string; amount: number }[]
  noTradeDates: string[]
  summary: Summary | null
}

const C = { profit: '#22c55e', loss: '#ef4444', accent: '#6366f1', grid: '#1e2a45', tick: '#94a3b8' }
const tip = {
  contentStyle: { background: '#0e1525', border: '1px solid #1e2a45', borderRadius: 12, fontSize: 12 },
  labelStyle: { color: '#94a3b8' },
}
const axis = { tick: { fill: C.tick, fontSize: 11 }, stroke: C.grid }

type Tone = 'profit' | 'loss' | 'neutral'
const toneOf = (n: number | null | undefined): Tone => (n == null || n === 0 ? 'neutral' : n > 0 ? 'profit' : 'loss')
const toneClass: Record<Tone, string> = { profit: 'text-profit', loss: 'text-loss', neutral: 'text-slate-100' }

function Metric({ label, value, sub, tone = 'neutral' }: { label: string; value: string; sub?: string; tone?: Tone }) {
  return (
    <div className="card p-4 min-w-0">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`text-xl font-semibold mt-1 truncate ${toneClass[tone]}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-500 mt-1 truncate">{sub}</div>}
    </div>
  )
}

function ChartCard({ title, sub, empty, children }: { title: string; sub?: string; empty: boolean; children: ReactNode }) {
  return (
    <div className="card p-5 min-w-0">
      <div className="mb-3">
        <h3 className="font-semibold">{title}</h3>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
      <div className="h-64">
        {empty ? (
          <div className="h-full grid place-items-center text-sm text-slate-500 border border-dashed border-line rounded-xl">
            Closed trades add kelyavar chart disel
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {children as React.ReactElement}
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { account } = useAccount()
  const accountId = account?.id
  const startBalance = Number(account?.starting_balance ?? 0)

  const [data, setData] = useState<Loaded | null>(null)
  const [error, setError] = useState('')
  const now = new Date()
  const [cal, setCal] = useState({ y: now.getFullYear(), m: now.getMonth() })

  useEffect(() => {
    if (!accountId) return
    let cancelled = false
    ;(async () => {
      const [t, s, d, n, sum] = await Promise.all([
        supabase.from('trades').select('*').order('trade_date', { ascending: true }).order('created_at', { ascending: true }).limit(5000),
        supabase.from('strategies').select('id,name'),
        supabase.from('deposits_withdrawals').select('type,amount,transaction_date').eq('account_id', accountId),
        supabase.from('no_trade_days').select('no_trade_date'),
        supabase.rpc('get_account_summary', { p_account_id: accountId }),
      ])
      if (cancelled) return
      const firstError = t.error ?? s.error ?? d.error ?? n.error ?? sum.error
      if (firstError) setError(firstError.message)
      setData({
        trades: (t.data ?? []) as TradeRow[],
        strategies: (s.data ?? []) as { id: string; name: string }[],
        flows: (d.data ?? []).map((x) => ({
          date: x.transaction_date as string,
          amount: (x.type === 'Deposit' ? 1 : -1) * Number(x.amount),
        })),
        noTradeDates: (n.data ?? []).map((x) => x.no_trade_date as string),
        summary: (sum.data as Summary | null) ?? null,
      })
    })()
    return () => {
      cancelled = true
    }
  }, [accountId])

  const view = useMemo(() => {
    if (!data) return null
    const names = new Map(data.strategies.map((s) => [s.id, s.name]))
    const closed = closedOf(data.trades)
    const stats = computeStats(data.trades, { startingBalance: startBalance, today: today(), strategyNames: names })
    const curve = equityCurve(closed, data.flows, startBalance)
    const daily = dailySeries(closed, 30).map((p) => ({
      date: p.date,
      profit: p.pnl > 0 ? p.pnl : null,
      loss: p.pnl < 0 ? p.pnl : null,
    }))
    const monthly = monthlySeries(closed, 12).map((p) => ({
      month: p.month,
      profit: p.pnl > 0 ? p.pnl : null,
      loss: p.pnl < 0 ? p.pnl : null,
    }))
    const dayMap = buildDayMap(data.trades, data.noTradeDates)
    const recent = data.trades.slice(-8).reverse()
    return { stats, curve, daily, monthly, dayMap, recent }
  }, [data, startBalance])

  if (!data || !view) {
    return <div className="text-slate-400">{error || 'Loading...'}</div>
  }

  const { stats: s, curve, daily, monthly, dayMap, recent } = view
  const ym = `${cal.y}-${String(cal.m + 1).padStart(2, '0')}`
  const ms = monthSummary(data.trades, data.noTradeDates, ym)
  const curveUp = curve.length > 1 && curve[curve.length - 1].balance >= curve[0].balance
  const curveColor = curveUp ? C.profit : C.loss
  const bestSub = (b: { pnl: number; trades: number } | null) =>
    b ? `${fmtMoney(b.pnl, true)} · ${b.trades} trade${b.trades > 1 ? 's' : ''}` : 'Closed trades nahit'
  const pf = s.profitFactor != null ? String(s.profitFactor) : s.grossProfit > 0 ? '∞' : '—'

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-400 mt-1">{account?.account_name}</p>
        </div>
        <Link to="/add-trade" className="btn-primary inline-flex items-center gap-2">
          <Plus size={16} /> Add trade
        </Link>
      </div>

      {error && <div className="text-sm text-loss mt-3">{error}</div>}

      {data.trades.length === 0 && (
        <div className="card mt-6 p-8 text-center">
          <h2 className="text-lg font-semibold">Ajun kontahi trade nahi</h2>
          <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
            Pahili trade add kara. Balance, win rate, equity curve ani baki sagle metrics aapoaap disatil.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 mt-6">
        <Metric label="Current balance" value={fmtMoney(data.summary ? Number(data.summary.current_balance) : null)} sub="Closed trades pramane" />
        <Metric label="Today's closed P&L" value={fmtMoney(s.todayPnl, true)} tone={toneOf(s.todayPnl)} />
        <Metric label="Total net profit / loss" value={fmtMoney(s.netPnl, true)} tone={toneOf(s.netPnl)} />
        <Metric label="Total trades" value={String(s.totalTrades)} sub={`${s.closedCount} closed · ${s.openTrades} open`} />
        <Metric label="Winning trades" value={String(s.wins)} tone={s.wins > 0 ? 'profit' : 'neutral'} />
        <Metric label="Losing trades" value={String(s.losses)} tone={s.losses > 0 ? 'loss' : 'neutral'} />
        <Metric label="Win rate" value={s.winRate == null ? '—' : `${s.winRate}%`} sub={`${s.wins} / ${s.closedCount} closed`} tone={s.winRate == null ? 'neutral' : s.winRate >= 50 ? 'profit' : 'loss'} />
        <Metric label="Loss rate" value={s.lossRate == null ? '—' : `${s.lossRate}%`} tone={s.lossRate == null ? 'neutral' : s.lossRate > 50 ? 'loss' : 'neutral'} />
        <Metric label="Profit factor" value={pf} sub="Gross profit / gross loss" tone={s.profitFactor == null ? 'neutral' : s.profitFactor >= 1 ? 'profit' : 'loss'} />
        <Metric label="Average winning trade" value={s.avgWin == null ? '—' : fmtMoney(s.avgWin, true)} tone={s.avgWin == null ? 'neutral' : 'profit'} />
        <Metric label="Average losing trade" value={s.avgLoss == null ? '—' : fmtMoney(s.avgLoss)} tone={s.avgLoss == null ? 'neutral' : 'loss'} />
        <Metric label="Average R multiple" value={s.avgR == null ? '—' : `${s.avgR}R`} tone={toneOf(s.avgR)} />
        <Metric
          label="Maximum drawdown"
          value={s.maxDrawdown > 0 ? fmtMoney(-s.maxDrawdown) : '$0.00'}
          sub={s.maxDrawdownPct == null ? 'Peak pasun' : `${s.maxDrawdownPct}% of peak`}
          tone={s.maxDrawdown > 0 ? 'loss' : 'neutral'}
        />
        <Metric label="Consecutive wins" value={String(s.maxWinStreak)} sub={`Sadhya: ${s.curWinStreak}`} tone={s.maxWinStreak > 0 ? 'profit' : 'neutral'} />
        <Metric label="Consecutive losses" value={String(s.maxLossStreak)} sub={`Sadhya: ${s.curLossStreak}`} tone={s.maxLossStreak > 0 ? 'loss' : 'neutral'} />
        <Metric label="Best trading session" value={s.bestSession?.name ?? '—'} sub={bestSub(s.bestSession)} tone={toneOf(s.bestSession?.pnl)} />
        <Metric label="Best performing symbol" value={s.bestSymbol?.name ?? '—'} sub={bestSub(s.bestSymbol)} tone={toneOf(s.bestSymbol?.pnl)} />
        <Metric label="Best performing strategy" value={s.bestStrategy?.name ?? '—'} sub={bestSub(s.bestStrategy)} tone={toneOf(s.bestStrategy?.pnl)} />
        <Metric label="Total no trade days" value={String(data.noTradeDates.length)} sub="Sarva velcha" />
      </div>

      <div className="grid xl:grid-cols-2 gap-4 mt-6">
        <ChartCard title="Account equity curve" sub="Starting balance + deposits/withdrawals + closed P&L" empty={curve.length < 2}>
          <AreaChart data={curve} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={curveColor} stopOpacity={0.35} />
                <stop offset="100%" stopColor={curveColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" {...axis} minTickGap={30} />
            <YAxis {...axis} domain={['auto', 'auto']} width={60} tickFormatter={(v) => `$${Math.round(Number(v))}`} />
            <Tooltip {...tip} formatter={(v) => [fmtMoney(Number(v)), 'Balance']} />
            <Area type="monotone" dataKey="balance" stroke={curveColor} strokeWidth={2} fill="url(#eq)" />
          </AreaChart>
        </ChartCard>

        <ChartCard title="Daily P&L" sub="Shevtche 30 trading divas" empty={daily.length === 0}>
          <BarChart data={daily} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" {...axis} tickFormatter={(d: string) => d.slice(5)} minTickGap={20} />
            <YAxis {...axis} width={60} tickFormatter={(v) => `$${Math.round(Number(v))}`} />
            <Tooltip {...tip} formatter={(v) => fmtMoney(Number(v), true)} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            <ReferenceLine y={0} stroke={C.grid} />
            <Bar dataKey="profit" name="Profit" stackId="d" fill={C.profit} radius={[3, 3, 0, 0]} />
            <Bar dataKey="loss" name="Loss" stackId="d" fill={C.loss} radius={[0, 0, 3, 3]} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Monthly performance" sub="Shevtche 12 mahine" empty={monthly.length === 0}>
          <BarChart data={monthly} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" {...axis} />
            <YAxis {...axis} width={60} tickFormatter={(v) => `$${Math.round(Number(v))}`} />
            <Tooltip {...tip} formatter={(v) => fmtMoney(Number(v), true)} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            <ReferenceLine y={0} stroke={C.grid} />
            <Bar dataKey="profit" name="Profit" stackId="m" fill={C.profit} radius={[3, 3, 0, 0]} />
            <Bar dataKey="loss" name="Loss" stackId="m" fill={C.loss} radius={[0, 0, 3, 3]} />
          </BarChart>
        </ChartCard>

        <div className="card p-5 min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Recent trades</h3>
            <Link to="/trades" className="text-sm text-accent hover:brightness-125">View all</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[420px]">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-line">
                  <th className="py-2">Date</th>
                  <th>Symbol</th>
                  <th>Dir</th>
                  <th>R</th>
                  <th className="text-right">Net P&amp;L</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 && (
                  <tr><td className="py-6 text-center text-slate-500" colSpan={5}>Ajun kontahi trade nahi</td></tr>
                )}
                {recent.map((t) => (
                  <tr key={t.id} className="border-b border-line/60 last:border-0">
                    <td className="py-2 whitespace-nowrap">{t.trade_date}</td>
                    <td className="font-medium">{t.symbol}</td>
                    <td className={t.direction === 'Long' ? 'text-profit' : 'text-loss'}>{t.direction}</td>
                    <td className={pnlColor(Number(t.r_multiple))}>{t.r_multiple == null ? '—' : `${t.r_multiple}R`}</td>
                    <td className={`text-right font-medium ${pnlColor(Number(t.net_pnl))}`}>
                      {t.status === 'Closed' ? fmtMoney(Number(t.net_pnl), true) : <span className="text-sky-400 text-xs">Open</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-4 mt-4">
        <div className="card p-5 min-w-0">
          <h3 className="font-semibold mb-3">Trading activity calendar</h3>
          <ActivityCalendar year={cal.y} month={cal.m} days={dayMap} onChange={(y, m) => setCal({ y, m })} />
        </div>

        <div className="card p-5 h-fit">
          <h3 className="font-semibold">Monthly trading summary</h3>
          <p className="text-xs text-slate-500 mb-3">
            {new Date(cal.y, cal.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </p>
          {[
            ['Trading days', String(ms.tradingDays), ''],
            ['No trade days', String(ms.noTradeDays), ''],
            ['Total trades', String(ms.trades), ''],
            ['Winning trades', String(ms.wins), 'text-profit'],
            ['Losing trades', String(ms.losses), 'text-loss'],
            ['Win rate', ms.winRate == null ? '—' : `${ms.winRate}%`, ''],
            ['Net P&L', fmtMoney(ms.netPnl, true), pnlColor(ms.netPnl)],
          ].map(([label, value, cls]) => (
            <div key={label} className="flex items-center justify-between py-1.5 text-sm border-b border-line/50 last:border-0">
              <span className="text-slate-400">{label}</span>
              <span className={`font-medium ${cls}`}>{value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}