import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useAccount } from '../context/AccountContext'
import ActivityCalendar from '../components/ActivityCalendar'
import ConfirmDialog from '../components/ConfirmDialog'
import { fmtMoney, pnlColor, today } from '../lib/format'
import { round } from '../lib/calc'
import { buildDayMap, closedOf } from '../lib/stats'
import type { TradeRow } from '../lib/trades'
import { NO_TRADE_REASONS, dayBalances, disciplineOf, noTradeStats } from '../lib/journal'
import type { Discipline, Flow, JournalRow, NoTradeRow } from '../lib/journal'

type Loaded = { trades: TradeRow[]; noTrade: NoTradeRow[]; journal: JournalRow[]; flows: Flow[] }

const longDate = (d: string) => {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })
}

const disciplineCls: Record<Discipline, string> = {
  'No trades': 'text-slate-400',
  'Not rated': 'text-slate-400',
  Followed: 'text-profit',
  Partial: 'text-amber-400',
  Broken: 'text-loss',
}
const disciplineText: Record<Discipline, string> = {
  'No trades': '—',
  'Not rated': 'Not rated',
  Followed: 'Rules followed',
  Partial: 'Partially followed',
  Broken: 'Rules broken',
}

function Cell({ label, value, className = '' }: { label: string; value: string; className?: string }) {
  return (
    <div className="rounded-xl bg-panel2 p-3 min-w-0">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className={`text-base font-semibold mt-0.5 truncate ${className}`}>{value}</div>
    </div>
  )
}

type PanelProps = {
  date: string
  userId: string
  accountId: string
  dayTrades: TradeRow[]
  bal: ReturnType<typeof dayBalances>
  journal: JournalRow | null
  noTrade: NoTradeRow | null
  onChanged: (msg: string) => void
}

function DayPanel({ date, userId, accountId, dayTrades, bal, journal, noTrade, onChanged }: PanelProps) {
  const [notes, setNotes] = useState(journal?.notes ?? '')
  const [notesBusy, setNotesBusy] = useState(false)
  const [notesError, setNotesError] = useState('')

  const [editNt, setEditNt] = useState(false)
  const [reason, setReason] = useState(noTrade?.reason ?? '')
  const [custom, setCustom] = useState(noTrade?.custom_reason ?? '')
  const [ntNotes, setNtNotes] = useState(noTrade?.notes ?? '')
  const [ntBusy, setNtBusy] = useState(false)
  const [ntError, setNtError] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)

  const closedDay = dayTrades.filter((t) => t.status === 'Closed' && t.net_pnl != null)
  const wins = closedDay.filter((t) => Number(t.net_pnl) > 0).length
  const losses = closedDay.filter((t) => Number(t.net_pnl) < 0).length
  const dayPnl = round(closedDay.reduce((a, t) => a + Number(t.net_pnl), 0), 2)
  const discipline = disciplineOf(dayTrades)
  const hasTrades = dayTrades.length > 0

  let chip = { text: 'No activity', cls: 'bg-slate-500/20 text-slate-300' }
  if (hasTrades) {
    if (closedDay.length > 0) {
      chip =
        dayPnl > 0
          ? { text: 'Profitable day', cls: 'bg-profit/15 text-profit' }
          : dayPnl < 0
            ? { text: 'Losing day', cls: 'bg-loss/15 text-loss' }
            : { text: 'Breakeven day', cls: 'bg-slate-500/20 text-slate-300' }
    } else {
      chip = { text: 'Open trade', cls: 'bg-sky-500/20 text-sky-400' }
    }
  } else if (noTrade) {
    chip = { text: 'No Trade Day', cls: 'bg-slate-500/20 text-slate-200' }
  }

  async function saveNotes() {
    setNotesError('')
    setNotesBusy(true)
    const text = notes.trim()
    let err: { message: string } | null = null
    if (text === '') {
      if (journal) {
        const r = await supabase.from('daily_journal').delete().eq('id', journal.id)
        err = r.error
      }
    } else {
      const r = await supabase
        .from('daily_journal')
        .upsert(
          { user_id: userId, account_id: accountId, journal_date: date, notes: text },
          { onConflict: 'user_id,journal_date' }
        )
      err = r.error
    }
    setNotesBusy(false)
    if (err) return setNotesError(err.message)
    onChanged('Daily notes save zale')
  }

  async function saveNoTrade(e: FormEvent) {
    e.preventDefault()
    setNtError('')
    if (!reason) return setNtError('Reason nivada.')
    if (reason === 'Other' && !custom.trim()) return setNtError('"Other" nivadle tar custom reason lihaa.')
    setNtBusy(true)
    const payload = {
      reason,
      custom_reason: reason === 'Other' ? custom.trim() : null,
      notes: ntNotes.trim() || null,
    }
    const res = noTrade
      ? await supabase.from('no_trade_days').update(payload).eq('id', noTrade.id)
      : await supabase
          .from('no_trade_days')
          .insert({ ...payload, user_id: userId, account_id: accountId, no_trade_date: date })
    setNtBusy(false)
    if (res.error) {
      return setNtError(res.error.code === '23505' ? 'Ya date la No Trade Day aadhich ahe.' : res.error.message)
    }
    onChanged(noTrade ? 'No Trade Day update zala' : 'No Trade Day save zala')
  }

  async function removeNoTrade() {
    if (!noTrade) return
    setConfirmRemove(false)
    const { error } = await supabase.from('no_trade_days').delete().eq('id', noTrade.id)
    if (error) return setNtError(error.message)
    onChanged('No Trade Day kaDhla')
  }

  return (
    <div className="card p-5 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{longDate(date)}</h2>
          <p className="text-xs text-slate-500 mt-0.5">Divasacha tapshil</p>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full whitespace-nowrap ${chip.cls}`}>{chip.text}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Cell label="Starting balance" value={bal ? fmtMoney(bal.startBal) : '—'} />
        <Cell label="Closing balance" value={bal ? fmtMoney(bal.closeBal) : '—'} />
        <Cell label="Total trades" value={String(dayTrades.length)} />
        <Cell label="Daily closed P&L" value={fmtMoney(dayPnl, true)} className={pnlColor(dayPnl)} />
        <Cell label="Winning trades" value={String(wins)} className={wins > 0 ? 'text-profit' : ''} />
        <Cell label="Losing trades" value={String(losses)} className={losses > 0 ? 'text-loss' : ''} />
        <div className="col-span-2">
          <Cell label="Discipline status" value={disciplineText[discipline]} className={disciplineCls[discipline]} />
        </div>
      </div>

      {bal === null && (
        <p className="text-xs text-slate-500">
          Ha divas account opening date chya aadhicha ahe, mhanun balance dakhvla jat nahi.
        </p>
      )}
      {bal && bal.flow !== 0 && (
        <p className="text-xs text-slate-500">
          Ya divashi deposit / withdrawal: {fmtMoney(bal.flow, true)} (closing balance madhe dhartle ahe).
        </p>
      )}

      {hasTrades && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Trades</h3>
          <div className="divide-y divide-line/60 rounded-xl border border-line">
            {dayTrades.map((t) => (
              <Link
                key={t.id}
                to={`/trades/${t.id}/edit`}
                className="flex items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-panel2/60"
              >
                <span>
                  <span className="font-medium">{t.symbol}</span>{' '}
                  <span className={t.direction === 'Long' ? 'text-profit' : 'text-loss'}>{t.direction}</span>{' '}
                  <span className="text-slate-500 text-xs">{t.lot_size} lots</span>
                </span>
                {t.status === 'Closed' ? (
                  <span className={`font-medium ${pnlColor(Number(t.net_pnl))}`}>{fmtMoney(Number(t.net_pnl), true)}</span>
                ) : (
                  <span className="text-xs text-sky-400">Open</span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold mb-2">No Trade Day</h3>

        {hasTrades ? (
          <p className="text-sm text-slate-400 rounded-xl border border-line p-3">
            Ya date la trades ahet, mhanun ti No Trade Day mark karta yet nahi. Aadhi tya trades{' '}
            <Link to="/trades" className="text-accent underline">Trade History</Link> madhun delete kara.
          </p>
        ) : noTrade && !editNt ? (
          <div className="rounded-xl border border-dashed border-slate-500/60 p-3 text-sm space-y-1.5">
            <div className="font-medium">
              {noTrade.reason === 'Other' && noTrade.custom_reason ? `Other: ${noTrade.custom_reason}` : noTrade.reason}
            </div>
            {noTrade.notes && <div className="text-slate-400">{noTrade.notes}</div>}
            <p className="text-[11px] text-slate-500">
              Ha divas win kinva loss mhanun mojla jat nahi. P&amp;L nahi ani balance badalat nahi.
            </p>
            <div className="flex gap-3 pt-1">
              <button onClick={() => setEditNt(true)} className="text-accent text-sm hover:brightness-125">Edit</button>
              <button onClick={() => setConfirmRemove(true)} className="text-loss text-sm hover:brightness-125">Remove</button>
            </div>
          </div>
        ) : editNt || noTrade ? (
          <form onSubmit={saveNoTrade} className="rounded-xl border border-line p-3 space-y-3">
            <div>
              <label className="field-label">Reason</label>
              <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">Nivada</option>
                {NO_TRADE_REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            {reason === 'Other' && (
              <div>
                <label className="field-label">Custom reason</label>
                <input className="input" value={custom} onChange={(e) => setCustom(e.target.value)} />
              </div>
            )}
            <div>
              <label className="field-label">Notes (optional)</label>
              <textarea className="input" rows={2} value={ntNotes} onChange={(e) => setNtNotes(e.target.value)} />
            </div>
            {ntError && <div className="text-sm text-loss">{ntError}</div>}
            <div className="flex gap-2">
              <button className="btn-primary" disabled={ntBusy}>{ntBusy ? 'Saving...' : 'Save'}</button>
              <button type="button" onClick={() => { setEditNt(false); setNtError('') }} className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-panel2">
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button onClick={() => setEditNt(true)} className="w-full rounded-xl border border-dashed border-line py-3 text-sm text-slate-300 hover:bg-panel2">
            Mark as No Trade Day
          </button>
        )}
        {noTrade && !editNt && ntError && <div className="text-sm text-loss mt-2">{ntError}</div>}
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-2">Daily notes</h3>
        <textarea
          className="input"
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Aajcha divas kasa gela? Market, mood, shikavan..."
        />
        {notesError && <div className="text-sm text-loss mt-2">{notesError}</div>}
        <button onClick={saveNotes} disabled={notesBusy} className="btn-primary mt-3">
          {notesBusy ? 'Saving...' : 'Save notes'}
        </button>
        <p className="text-[11px] text-slate-500 mt-2">Trade nasli tarihi notes lihita yetat.</p>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title="No Trade Day kaDhaycha?"
        message={`${longDate(date)} cha No Trade Day entry kayamcha kaDhla jail.`}
        confirmLabel="Remove"
        onConfirm={removeNoTrade}
        onCancel={() => setConfirmRemove(false)}
      />
    </div>
  )
}

export default function DailyJournal() {
  const { user } = useAuth()
  const { account } = useAccount()
  const accountId = account?.id
  const start = Number(account?.starting_balance ?? 0)

  const now = new Date()
  const [cal, setCal] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const [selected, setSelected] = useState(today())
  const [data, setData] = useState<Loaded | null>(null)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [flash, setFlash] = useState('')
  const panelRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    if (!accountId) return
    const [t, n, j, d] = await Promise.all([
      supabase.from('trades').select('*').order('trade_date', { ascending: true }).order('created_at', { ascending: true }).limit(5000),
      supabase.from('no_trade_days').select('id,no_trade_date,reason,custom_reason,notes'),
      supabase.from('daily_journal').select('id,journal_date,notes'),
      supabase.from('deposits_withdrawals').select('type,amount,transaction_date').eq('account_id', accountId),
    ])
    const firstError = t.error ?? n.error ?? j.error ?? d.error
    if (firstError) {
      setError(firstError.message)
      return
    }
    setError('')
    setData({
      trades: (t.data ?? []) as TradeRow[],
      noTrade: (n.data ?? []) as NoTradeRow[],
      journal: (j.data ?? []) as JournalRow[],
      flows: (d.data ?? []).map((x) => ({
        date: x.transaction_date as string,
        amount: (x.type === 'Deposit' ? 1 : -1) * Number(x.amount),
      })),
    })
    setVersion((v) => v + 1)
  }, [accountId])

  useEffect(() => {
    load()
  }, [load])

  const view = useMemo(() => {
    if (!data) return null
    return {
      closed: closedOf(data.trades),
      dayMap: buildDayMap(data.trades, data.noTrade.map((x) => x.no_trade_date)),
    }
  }, [data])

  function pick(date: string) {
    setSelected(date)
    if (window.innerWidth < 1024) {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  function changed(msg: string) {
    setFlash(msg)
    setTimeout(() => setFlash(''), 3000)
    load()
  }

  if (!data || !view || !user || !accountId) {
    return <div className="text-slate-400">{error || 'Loading...'}</div>
  }

  const ym = `${cal.y}-${String(cal.m + 1).padStart(2, '0')}`
  const st = noTradeStats(data.noTrade, cal.y, ym)
  const dayTrades = data.trades.filter((t) => t.trade_date === selected)
  const bal = dayBalances(selected, start, account?.opening_date, view.closed, data.flows)
  const journalRow = data.journal.find((j) => j.journal_date === selected) ?? null
  const noTradeRow = data.noTrade.find((x) => x.no_trade_date === selected) ?? null

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Daily Journal</h1>
      <p className="text-sm text-slate-400 mt-1">Date nivada: balance, trades, discipline, notes ani No Trade Day.</p>

      {error && <div className="text-sm text-loss mt-3">{error}</div>}
      {flash && (
        <div className="mt-4 text-sm text-profit bg-profit/10 border border-profit/30 rounded-lg px-3 py-2">{flash}</div>
      )}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_420px] gap-4 mt-6 items-start">
        <div className="space-y-4 min-w-0">
          <div className="card p-4 sm:p-5">
            <ActivityCalendar
              year={cal.y}
              month={cal.m}
              days={view.dayMap}
              onChange={(y, m) => setCal({ y, m })}
              selected={selected}
              onSelect={pick}
            />
          </div>

          <div className="card p-5">
            <h3 className="font-semibold">No Trade Day statistics</h3>
            <div className="grid grid-cols-3 gap-3 mt-3">
              <Cell label={new Date(cal.y, cal.m, 1).toLocaleDateString('en-US', { month: 'long' })} value={String(st.month)} />
              <Cell label={`Year ${cal.y}`} value={String(st.year)} />
              <Cell label="All time" value={String(st.total)} />
            </div>
            <p className="text-xs text-slate-500 mt-4 mb-2">Reason-wise ({cal.y})</p>
            <div className="space-y-2.5">
              {st.byReason.map((r) => (
                <div key={r.reason}>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{r.reason}</span>
                    <span className="text-slate-400">{r.count}</span>
                  </div>
                  <div className="h-1.5 rounded bg-panel2 mt-1">
                    <div
                      className="h-1.5 rounded bg-accent"
                      style={{ width: `${st.year > 0 ? (r.count / st.year) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div ref={panelRef} className="scroll-mt-20">
          <DayPanel
            key={`${selected}:${version}`}
            date={selected}
            userId={user.id}
            accountId={accountId}
            dayTrades={dayTrades}
            bal={bal}
            journal={journalRow}
            noTrade={noTradeRow}
            onChanged={changed}
          />
        </div>
      </div>
    </div>
  )
}