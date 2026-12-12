import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAccount } from '../context/AccountContext'
import {
  plannedRR, plannedRiskAmount, riskPercent, round, summarizeTrade, validateLevels, validateLots,
} from '../lib/calc'
import type { ExitLeg, TradeSummary } from '../lib/calc'
import { toSpec } from '../lib/symbols'
import type { SymbolRow } from '../lib/symbols'
import { fetchBalance } from '../lib/balance'
import ScreenshotManager from '../components/ScreenshotManager'
import { dayName, fmtMoney, fromLocalInput, pnlColor, toLocalInput, today } from '../lib/format'
import { EMOTIONS, EXIT_REASONS, SESSIONS, TIMEFRAMES } from '../lib/trades'
import type { PartialExitRow, TradeRow } from '../lib/trades'

type PartialForm = { key: string; price: string; time: string; lots: string; fees: string; swap: string }

type TradeForm = {
  trade_date: string
  symbol_spec_id: string
  market_type: string
  trading_session: string
  timeframe: string
  strategy_id: string
  direction: 'Long' | 'Short'
  status: 'Open' | 'Closed'
  entry_time: string
  entry_price: string
  stop_loss: string
  take_profit: string
  lots: string
  exit_time: string
  exit_price: string
  exit_reason: string
  fees: string
  swap: string
  partials: PartialForm[]
  rules_followed: string
  entry_quality: string
  emotional_state: string
  mistakes: string
  lessons: string
  notes: string
}

const blank = (): TradeForm => ({
  trade_date: today(), symbol_spec_id: '', market_type: 'Forex', trading_session: '',
  timeframe: '', strategy_id: '', direction: 'Long', status: 'Open',
  entry_time: '', entry_price: '', stop_loss: '', take_profit: '', lots: '',
  exit_time: '', exit_price: '', exit_reason: '', fees: '', swap: '', partials: [],
  rules_followed: '', entry_quality: '', emotional_state: '', mistakes: '', lessons: '', notes: '',
})

const n = (s: string): number | null => {
  if (s.trim() === '') return null
  const v = Number(s)
  return Number.isFinite(v) ? v : null
}

function tradeToForm(t: TradeRow, parts: PartialExitRow[]): TradeForm {
  const str = (v: number | null) => (v == null ? '' : String(v))
  const closed = t.status === 'Closed'
  const pFees = round(parts.reduce((a, p) => a + Number(p.fees), 0), 2)
  const pSwap = round(parts.reduce((a, p) => a + Number(p.swap), 0), 2)
  const finalFees = closed ? round(Number(t.commission) - pFees, 2) : 0
  const finalSwap = closed ? round(Number(t.swap) - pSwap, 2) : 0
  return {
    trade_date: t.trade_date,
    symbol_spec_id: t.symbol_spec_id ?? '',
    market_type: t.market_type,
    trading_session: t.trading_session ?? '',
    timeframe: t.timeframe ?? '',
    strategy_id: t.strategy_id ?? '',
    direction: t.direction,
    status: t.status,
    entry_time: toLocalInput(t.entry_time),
    entry_price: str(t.entry_price),
    stop_loss: str(t.stop_loss),
    take_profit: str(t.take_profit),
    lots: str(t.lot_size),
    exit_time: toLocalInput(t.exit_time),
    exit_price: str(t.exit_price),
    exit_reason: t.exit_reason ?? '',
    fees: finalFees ? String(finalFees) : '',
    swap: finalSwap ? String(finalSwap) : '',
    partials: parts.map((p) => ({
      key: crypto.randomUUID(),
      price: String(p.exit_price),
      time: toLocalInput(p.exit_time),
      lots: String(p.closed_lots),
      fees: Number(p.fees) ? String(p.fees) : '',
      swap: Number(p.swap) ? String(p.swap) : '',
    })),
    rules_followed: t.rules_followed ?? '',
    entry_quality: str(t.entry_quality),
    emotional_state: t.emotional_state ?? '',
    mistakes: (t.mistakes ?? []).join(', '),
    lessons: t.lessons_learned ?? '',
    notes: t.notes ?? '',
  }
}

type Preview = {
  error: string | null
  risk: number | null
  riskPct: number | null
  rr: number | null
  summary: TradeSummary | null
  partials: { leg: ExitLeg; time: string }[]
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="font-semibold mb-4">{title}</h2>
      <div className="grid sm:grid-cols-2 gap-4">{children}</div>
    </section>
  )
}

function Field({
  label, hint, wide, children,
}: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label className="field-label">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-slate-500 mt-1">{hint}</p>}
    </div>
  )
}

function Row({ label, value, className = '' }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-slate-400">{label}</span>
      <span className={`font-medium ${className}`}>{value}</span>
    </div>
  )
}

function PreviewCard({
  preview, balance, status,
}: { preview: Preview; balance: number | null; status: 'Open' | 'Closed' }) {
  const s = preview.summary
  return (
    <div className="card p-5">
      <h2 className="font-semibold mb-3">Live calculation</h2>

      {preview.error && (
        <div className="flex gap-2 text-sm text-loss bg-loss/10 border border-loss/30 rounded-lg px-3 py-2 mb-3">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            {preview.error}
            {preview.error.includes('Symbol Specifications') && (
              <Link to="/settings" className="block underline mt-1">Settings ughda</Link>
            )}
          </div>
        </div>
      )}

      <Row label="Balance (closed trades)" value={fmtMoney(balance)} />
      <Row label="Planned risk" value={fmtMoney(preview.risk)} />
      <Row label="Risk %" value={preview.riskPct == null ? '—' : `${preview.riskPct}%`} />
      <Row label="Planned RR" value={preview.rr == null ? '—' : `1 : ${preview.rr}`} />

      {s && (
        <>
          <div className="my-2 border-t border-line" />
          <Row label="Pips / points" value={s.pips == null ? '—' : s.pips} />
          <Row label="Gross P&L" value={fmtMoney(s.grossPnl, true)} className={pnlColor(s.grossPnl)} />
          <Row label="Fees" value={fmtMoney(s.fees)} />
          <Row label="Swap" value={fmtMoney(s.swap)} />
          <Row
            label={status === 'Closed' ? 'Net P&L' : 'Realized so far (partials)'}
            value={fmtMoney(s.netPnl, true)}
            className={`${pnlColor(s.netPnl)} text-base`}
          />
          <Row label="Actual R multiple" value={s.rMultiple == null ? '—' : `${s.rMultiple}R`} className={pnlColor(s.rMultiple)} />
          <Row label="Closed lots" value={s.closedLots} />
          <Row label="Remaining lots" value={s.remainingLots} />
          <Row label="Weighted exit price" value={s.weightedExitPrice ?? '—'} />
          {status === 'Closed' && balance != null && (
            <>
              <div className="my-2 border-t border-line" />
              <Row label="Balance after trade" value={fmtMoney(round(balance + s.netPnl))} />
            </>
          )}
        </>
      )}

      {status === 'Open' && (
        <p className="text-[11px] text-slate-500 mt-3">
          Open trade ch P&amp;L balance madhe dhartla jat nahi. Fakt Closed trades dhartlya jatat.
        </p>
      )}
    </div>
  )
}

export default function AddTrade() {
  const { id } = useParams()
  const { account } = useAccount()
  const accountId = account?.id

  const [form, setForm] = useState<TradeForm>(blank())
  const [specs, setSpecs] = useState<SymbolRow[]>([])
  const [brokers, setBrokers] = useState<{ id: string; name: string }[]>([])
  const [strategies, setStrategies] = useState<{ id: string; name: string; is_active: boolean }[]>([])
  const [balance, setBalance] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)

  useEffect(() => {
    if (!accountId) return
    let cancelled = false
    ;(async () => {
      try {
        const [s, b, st, bal] = await Promise.all([
          supabase.from('symbol_specifications').select('*').order('symbol'),
          supabase.from('brokers').select('id,name'),
          supabase.from('strategies').select('id,name,is_active').order('name'),
          fetchBalance(accountId, id ?? null),
        ])
        if (s.error) throw new Error(s.error.message)
        if (b.error) throw new Error(b.error.message)
        if (st.error) throw new Error(st.error.message)

        let loaded: TradeForm | null = null
        if (id) {
          const [t, p] = await Promise.all([
            supabase.from('trades').select('*').eq('id', id).maybeSingle(),
            supabase.from('partial_exits').select('*').eq('trade_id', id).order('exit_time'),
          ])
          if (t.error) throw new Error(t.error.message)
          if (!t.data) throw new Error('Trade sapdla nahi.')
          loaded = tradeToForm(t.data as TradeRow, (p.data ?? []) as PartialExitRow[])
        }
        if (cancelled) return
        setSpecs((s.data ?? []) as SymbolRow[])
        setBrokers((b.data ?? []) as { id: string; name: string }[])
        setStrategies((st.data ?? []) as { id: string; name: string; is_active: boolean }[])
        setBalance(bal)
        if (loaded) setForm(loaded)
        setLoading(false)
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : 'Data load zala nahi.')
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [accountId, id])

  function set<K extends keyof TradeForm>(key: K, value: TradeForm[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  const specRow = specs.find((s) => s.id === form.symbol_spec_id) ?? null
  const spec = useMemo(() => (specRow ? toSpec(specRow) : null), [specRow])

  function onSymbol(specId: string) {
    const row = specs.find((s) => s.id === specId)
    setForm((f) => ({ ...f, symbol_spec_id: specId, market_type: row ? row.market_type : f.market_type }))
  }

  const specLabel = (s: SymbolRow) => {
    const b = brokers.find((x) => x.id === s.broker_id)
    return b ? `${s.symbol} · ${b.name}` : s.symbol
  }

  function addPartial() {
    setForm((f) => ({
      ...f,
      partials: [...f.partials, { key: crypto.randomUUID(), price: '', time: '', lots: '', fees: '', swap: '' }],
    }))
  }
  function updatePartial(key: string, field: keyof PartialForm, value: string) {
    setForm((f) => ({
      ...f,
      partials: f.partials.map((p) => (p.key === key ? { ...p, [field]: value } : p)),
    }))
  }
  function removePartial(key: string) {
    setForm((f) => ({ ...f, partials: f.partials.filter((p) => p.key !== key) }))
  }

  const preview: Preview = useMemo(() => {
    const empty: Preview = { error: null, risk: null, riskPct: null, rr: null, summary: null, partials: [] }
    if (!spec) return empty
    const entry = n(form.entry_price)
    const lots = n(form.lots)
    if (entry == null || lots == null) return empty
    try {
      if (!(entry > 0)) throw new Error('Entry price 0 peksha jast pahije.')
      validateLots(spec, lots)
      const sl = n(form.stop_loss)
      const tp = n(form.take_profit)
      validateLevels(form.direction, entry, sl, tp)

      const risk = sl != null ? plannedRiskAmount(spec, entry, sl, lots) : null
      const riskPct = risk != null && balance != null && balance > 0 ? riskPercent(risk, balance) : null
      const rr = sl != null && tp != null ? plannedRR(entry, sl, tp) : null

      const partials = form.partials
        .filter((p) => p.price.trim() !== '' || p.lots.trim() !== '')
        .map((p, i) => {
          const price = n(p.price)
          const pl = n(p.lots)
          if (price == null || !(price > 0)) throw new Error(`Partial exit #${i + 1}: exit price taka.`)
          if (pl == null || !(pl > 0)) throw new Error(`Partial exit #${i + 1}: closed lots taka.`)
          return { leg: { price, lots: pl, fees: n(p.fees) ?? 0, swap: n(p.swap) ?? 0 }, time: p.time }
        })

      const exitPrice = n(form.exit_price)
      const finalExit =
        form.status === 'Closed' && exitPrice != null && exitPrice > 0
          ? { price: exitPrice, fees: n(form.fees) ?? 0, swap: n(form.swap) ?? 0 }
          : null

      let summary: TradeSummary | null = null
      if (partials.length > 0 || finalExit) {
        summary = summarizeTrade({
          spec,
          direction: form.direction,
          entryPrice: entry,
          lots,
          stopLoss: sl,
          partials: partials.map((p) => p.leg),
          finalExit,
        })
      }
      return { error: null, risk, riskPct, rr, summary, partials }
    } catch (e) {
      return { ...empty, error: e instanceof Error ? e.message : 'Calculation error' }
    }
  }, [form, spec, balance])

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!accountId || !specRow || !spec) return setError('Symbol nivada.')
    if (!form.trade_date) return setError('Trade date taka.')
    const entry = n(form.entry_price)
    const lots = n(form.lots)
    if (entry == null || !(entry > 0)) return setError('Entry price taka.')
    if (lots == null) return setError('Lot size taka.')
    if (preview.error) return setError(preview.error)

    const entryIso = fromLocalInput(form.entry_time)
    const exitIso = fromLocalInput(form.exit_time)
    if (entryIso && exitIso && exitIso < entryIso) return setError('Exit time entry time chya aadhi nasava.')

    const s = preview.summary
    if (form.status === 'Closed') {
      const ep = n(form.exit_price)
      if (ep == null || !(ep > 0)) return setError('Closed trade sathi exit price taka.')
      if (!form.exit_reason) return setError('Exit reason nivada.')
      if (!form.rules_followed) return setError('Closed trade sathi "Rules followed?" nivada.')
      if (!s || s.status !== 'Closed') return setError('Trade purna band hot nahi. Exit details tapasa.')
    } else if (s && s.status === 'Closed') {
      return setError(
        'Partial exits madhe sagale lots band zale ahet. Shevatcha exit "final exit" mhanun Closed status madhe taka.'
      )
    }

    const closed = form.status === 'Closed' && s
    const balanceBefore = balance ?? 0
    const tradePayload = {
      account_id: accountId,
      symbol_spec_id: specRow.id,
      strategy_id: form.strategy_id || null,
      trade_date: form.trade_date,
      symbol: specRow.symbol,
      market_type: form.market_type,
      trading_session: form.trading_session || null,
      timeframe: form.timeframe || null,
      direction: form.direction,
      status: form.status,
      entry_time: entryIso,
      entry_price: entry,
      stop_loss: n(form.stop_loss),
      take_profit: n(form.take_profit),
      lot_size: lots,
      planned_risk_amount: preview.risk,
      risk_percent: preview.riskPct,
      planned_rr: preview.rr,
      exit_time: closed ? exitIso : null,
      exit_price: closed ? n(form.exit_price) : null,
      exit_reason: closed ? form.exit_reason : null,
      gross_pnl: closed ? s.grossPnl : null,
      commission: closed ? s.fees : 0,
      swap: closed ? s.swap : 0,
      net_pnl: closed ? s.netPnl : null,
      r_multiple: closed ? s.rMultiple : null,
      pips: closed ? s.pips : null,
      starting_balance: closed ? balanceBefore : null,
      closing_balance: closed ? round(balanceBefore + s.netPnl) : null,
      rules_followed: form.rules_followed || null,
      entry_quality: n(form.entry_quality),
      emotional_state: form.emotional_state || null,
      mistakes: form.mistakes.split(',').map((m) => m.trim()).filter(Boolean),
      lessons_learned: form.lessons.trim() || null,
      notes: form.notes.trim() || null,
    }

    const partialsPayload = s
      ? s.legs.slice(0, preview.partials.length).map((leg, i) => ({
          exit_price: leg.price,
          exit_time: fromLocalInput(preview.partials[i].time),
          closed_lots: leg.lots,
          gross_pnl: leg.gross,
          fees: leg.fees,
          swap: leg.swap,
          net_pnl: leg.net,
        }))
      : []

    setBusy(true)
        const { data: newId, error: rpcError } = await supabase.rpc('save_trade', {
      p_trade: tradePayload,
      p_partials: partialsPayload,
      p_trade_id: id ?? null,
    })
    setBusy(false)
    if (rpcError) return setError(rpcError.message)
    setSavedId((newId as string | null) ?? id ?? null)
    setSaved(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function addAnother() {
    setForm(blank())
    setSaved(false)
        setSavedId(null)
    setError('')
    if (accountId) setBalance(await fetchBalance(accountId))
  }

  if (loading) return <div className="text-slate-400">Loading...</div>
  if (loadError) return <div className="card p-6 text-loss">{loadError}</div>

    if (saved) {
    return (
      <div className="max-w-3xl mx-auto mt-6 space-y-6">
        <div className="card p-8 text-center">
          <CheckCircle2 size={40} className="text-profit mx-auto" />
          <h2 className="text-xl font-semibold mt-3">{id ? 'Trade update zala' : 'Trade save zala'}</h2>
          <p className="text-sm text-slate-400 mt-1">Tumcha data cloud madhe save zala ahe.</p>
          <div className="flex gap-2 justify-center mt-6">
            {!id && <button onClick={addAnother} className="btn-primary">Add another trade</button>}
            <Link to="/trades" className="px-4 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-panel2">
              Go to Trade History
            </Link>
          </div>
        </div>

        {savedId && (
          <div className="card p-5">
            <h2 className="font-semibold">Screenshots</h2>
            <p className="text-sm text-slate-400 mb-4">Chart screenshots add kara (optional).</p>
            <ScreenshotManager tradeId={savedId} />
          </div>
        )}
      </div>
    )
  }

  if (specs.length === 0) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-10">
        <h2 className="text-lg font-semibold">Aadhi symbol specification pahije</h2>
        <p className="text-sm text-slate-400 mt-2">Settings madhe kamit ek symbol add kara.</p>
        <Link to="/settings" className="btn-primary inline-block mt-5">Settings ughda</Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{id ? 'Edit Trade' : 'Add Trade'}</h1>
      <p className="text-sm text-slate-400 mt-1">
        P&amp;L, pips ani R multiple tumchya symbol specification pramane aapoaap calculate hotat.
      </p>

      <form onSubmit={save} className="mt-6 grid lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <Section title="Basic trade information">
            <Field label="Trade date">
              <input className="input" type="date" value={form.trade_date} onChange={(e) => set('trade_date', e.target.value)} />
            </Field>
            <Field label="Day">
              <input className="input" value={dayName(form.trade_date)} disabled readOnly />
            </Field>
            <Field
              label="Symbol"
              hint={id && !form.symbol_spec_id ? 'Ya trade chi spec sapdli nahi. Symbol parat nivada.' : undefined}
            >
              <select className="input" value={form.symbol_spec_id} onChange={(e) => onSymbol(e.target.value)}>
                <option value="">Symbol nivada</option>
                {specs.map((s) => (
                  <option key={s.id} value={s.id}>{specLabel(s)}</option>
                ))}
              </select>
            </Field>
            <Field label="Market type">
              <select className="input" value={form.market_type} onChange={(e) => set('market_type', e.target.value)}>
                <option>Forex</option>
                <option>Gold</option>
                <option>Custom</option>
              </select>
            </Field>
            <Field label="Trading session">
              <select className="input" value={form.trading_session} onChange={(e) => set('trading_session', e.target.value)}>
                <option value="">—</option>
                {SESSIONS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Timeframe">
              <select className="input" value={form.timeframe} onChange={(e) => set('timeframe', e.target.value)}>
                <option value="">—</option>
                {TIMEFRAMES.map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Strategy" wide>
              <select className="input" value={form.strategy_id} onChange={(e) => set('strategy_id', e.target.value)}>
                <option value="">—</option>
                {strategies
                  .filter((s) => s.is_active || s.id === form.strategy_id)
                  .map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Direction">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-panel2">
                {(['Long', 'Short'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => set('direction', d)}
                    className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                      form.direction === d
                        ? d === 'Long' ? 'bg-profit text-white' : 'bg-loss text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Trade status">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-panel2">
                {(['Open', 'Closed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => set('status', st)}
                    className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                      form.status === st ? 'bg-accent text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </Field>
          </Section>

          <Section title="Entry information">
            <Field label="Entry time">
              <input className="input" type="datetime-local" value={form.entry_time} onChange={(e) => set('entry_time', e.target.value)} />
            </Field>
            <Field label="Entry price">
              <input className="input" type="number" step="any" value={form.entry_price} onChange={(e) => set('entry_price', e.target.value)} />
            </Field>
            <Field label="Stop loss (SL)" hint="SL takla tar risk ani RR aapoaap calculate hotat.">
              <input className="input" type="number" step="any" value={form.stop_loss} onChange={(e) => set('stop_loss', e.target.value)} />
            </Field>
            <Field label="Take profit (TP)">
              <input className="input" type="number" step="any" value={form.take_profit} onChange={(e) => set('take_profit', e.target.value)} />
            </Field>
            <Field
              label="Position size (lots)"
              hint={specRow ? `Min ${specRow.min_lot}, step ${specRow.lot_step}` : undefined}
              wide
            >
              <input className="input" type="number" step="any" value={form.lots} onChange={(e) => set('lots', e.target.value)} />
            </Field>
          </Section>

          <section className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold">Partial exits</h2>
              <button type="button" onClick={addPartial} className="text-sm text-accent inline-flex items-center gap-1 hover:brightness-125">
                <Plus size={14} /> Add partial exit
              </button>
            </div>
            {form.partials.length === 0 && (
              <p className="text-sm text-slate-400">Partial exit nasel tar rikama sodha.</p>
            )}
            {form.partials.map((p, i) => (
              <div key={p.key} className="rounded-xl border border-line p-3 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-400">Partial exit #{i + 1}</span>
                  <button type="button" onClick={() => removePartial(p.key)} className="p-1 text-slate-400 hover:text-loss" title="Remove">
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="field-label">Exit price</label>
                    <input className="input" type="number" step="any" value={p.price} onChange={(e) => updatePartial(p.key, 'price', e.target.value)} />
                  </div>
                  <div>
                    <label className="field-label">Closed lots</label>
                    <input className="input" type="number" step="any" value={p.lots} onChange={(e) => updatePartial(p.key, 'lots', e.target.value)} />
                  </div>
                  <div className="col-span-2 lg:col-span-1">
                    <label className="field-label">Exit time</label>
                    <input className="input" type="datetime-local" value={p.time} onChange={(e) => updatePartial(p.key, 'time', e.target.value)} />
                  </div>
                  <div>
                    <label className="field-label">Fees</label>
                    <input className="input" type="number" step="any" value={p.fees} onChange={(e) => updatePartial(p.key, 'fees', e.target.value)} />
                  </div>
                  <div>
                    <label className="field-label">Swap</label>
                    <input className="input" type="number" step="any" value={p.swap} onChange={(e) => updatePartial(p.key, 'swap', e.target.value)} />
                  </div>
                </div>
              </div>
            ))}
          </section>

          <Section title={form.partials.length > 0 ? 'Final exit (ujvlelya lots sathi)' : 'Exit information'}>
            {form.status === 'Closed' ? (
              <>
                <Field label="Exit time">
                  <input className="input" type="datetime-local" value={form.exit_time} onChange={(e) => set('exit_time', e.target.value)} />
                </Field>
                <Field label="Exit price">
                  <input className="input" type="number" step="any" value={form.exit_price} onChange={(e) => set('exit_price', e.target.value)} />
                </Field>
                <Field label="Exit reason" wide>
                  <select className="input" value={form.exit_reason} onChange={(e) => set('exit_reason', e.target.value)}>
                    <option value="">Nivada</option>
                    {EXIT_REASONS.map((x) => <option key={x}>{x}</option>)}
                  </select>
                </Field>
                <Field label="Commission / fees" hint="Kharch positive taka.">
                  <input className="input" type="number" step="any" value={form.fees} onChange={(e) => set('fees', e.target.value)} />
                </Field>
                <Field label="Swap charges" hint="Kharch positive, credit negative.">
                  <input className="input" type="number" step="any" value={form.swap} onChange={(e) => set('swap', e.target.value)} />
                </Field>
              </>
            ) : (
              <p className="sm:col-span-2 text-sm text-slate-400">
                Open trade sathi exit details lagat nahit. Trade band zalyavar Status "Closed" kara.
              </p>
            )}
          </Section>

          <Section title="Trading discipline">
            <Field label={`Rules followed?${form.status === 'Closed' ? ' *' : ''}`}>
              <select className="input" value={form.rules_followed} onChange={(e) => set('rules_followed', e.target.value)}>
                <option value="">Nivada</option>
                <option>Yes</option>
                <option>Partially</option>
                <option>No</option>
              </select>
            </Field>
            <Field label="Entry quality">
              <select className="input" value={form.entry_quality} onChange={(e) => set('entry_quality', e.target.value)}>
                <option value="">—</option>
                <option value="1">1 - Poor</option>
                <option value="2">2</option>
                <option value="3">3 - Average</option>
                <option value="4">4</option>
                <option value="5">5 - Excellent</option>
              </select>
            </Field>
            <Field label="Emotional state" wide>
              <select className="input" value={form.emotional_state} onChange={(e) => set('emotional_state', e.target.value)}>
                <option value="">—</option>
                {EMOTIONS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Mistakes made" hint="Comma ne vegle kara. Udaharan: Late entry, No SL" wide>
              <input className="input" value={form.mistakes} onChange={(e) => set('mistakes', e.target.value)} />
            </Field>
            <Field label="Lessons learned" wide>
              <textarea className="input" rows={2} value={form.lessons} onChange={(e) => set('lessons', e.target.value)} />
            </Field>
            <Field label="Trade notes" wide>
              <textarea className="input" rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
            </Field>
          </Section>

          <div className="lg:hidden">
            <PreviewCard preview={preview} balance={balance} status={form.status} />
          </div>

          {error && (
            <div className="text-sm text-loss bg-loss/10 border border-loss/30 rounded-lg px-3 py-2">{error}</div>
          )}

          <div className="flex gap-2 pb-6">
            <button className="btn-primary" disabled={busy}>
              {busy ? 'Saving...' : id ? 'Update trade' : 'Save trade'}
            </button>
            <Link to="/trades" className="px-4 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-panel2">
              Cancel
            </Link>
          </div>
        </div>

        <aside className="hidden lg:block lg:sticky lg:top-6">
          <PreviewCard preview={preview} balance={balance} status={form.status} />
        </aside>
      </form>
    </div>
  )
}