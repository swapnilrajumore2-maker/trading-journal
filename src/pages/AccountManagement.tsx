import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowDownCircle, ArrowUpCircle, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useAccount } from '../context/AccountContext'
import ConfirmDialog from '../components/ConfirmDialog'
import { fmtMoney, pnlColor, today } from '../lib/format'
import { round } from '../lib/calc'

type Summary = {
  starting_balance: number
  total_deposits: number
  total_withdrawals: number
  realized_pnl: number
  current_balance: number
}
type Tx = {
  id: string
  type: 'Deposit' | 'Withdrawal'
  amount: number
  transaction_date: string
  notes: string | null
}

const effect = (t: { type: string; amount: number }) => (t.type === 'Deposit' ? 1 : -1) * Number(t.amount)

function Stat({ label, value, className = '', sub }: { label: string; value: string; className?: string; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`text-xl font-semibold mt-1 ${className}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-500 mt-1">{sub}</div>}
    </div>
  )
}

export default function AccountManagement() {
  const { user } = useAuth()
  const { account } = useAccount()
  const accountId = account?.id

  const [summary, setSummary] = useState<Summary | null>(null)
  const [txs, setTxs] = useState<Tx[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [type, setType] = useState<'Deposit' | 'Withdrawal'>('Deposit')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [toDelete, setToDelete] = useState<Tx | null>(null)

  const load = useCallback(async () => {
    if (!accountId) return
    const [s, t] = await Promise.all([
      supabase.rpc('get_account_summary', { p_account_id: accountId }),
      supabase
        .from('deposits_withdrawals')
        .select('id,type,amount,transaction_date,notes')
        .eq('account_id', accountId)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ])
    if (s.error) setError(s.error.message)
    else setSummary(s.data as Summary)
    if (t.error) setError(t.error.message)
    else setTxs((t.data ?? []) as Tx[])
    setLoading(false)
  }, [accountId])

  useEffect(() => {
    load()
  }, [load])

  function reset() {
    setEditingId(null)
    setType('Deposit')
    setAmount('')
    setDate(today())
    setNotes('')
  }

  function startEdit(t: Tx) {
    setEditingId(t.id)
    setType(t.type)
    setAmount(String(t.amount))
    setDate(t.transaction_date)
    setNotes(t.notes ?? '')
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!user || !accountId || !summary) return
    const amt = Number(amount)
    if (amount.trim() === '' || !Number.isFinite(amt) || amt <= 0) return setError('Amount 0 peksha jast pahije.')
    if (!date) return setError('Date taka.')

    const old = editingId ? txs.find((x) => x.id === editingId) : null
    const newBalance = round(
      Number(summary.current_balance) - (old ? effect(old) : 0) + effect({ type, amount: amt }),
      2
    )
    if (newBalance < 0) {
      return setError(`He kelyas balance minus hoil (${fmtMoney(newBalance)}). Amount kami kara.`)
    }

    setBusy(true)
    const payload = { type, amount: amt, transaction_date: date, notes: notes.trim() || null }
    const res = editingId
      ? await supabase.from('deposits_withdrawals').update(payload).eq('id', editingId)
      : await supabase.from('deposits_withdrawals').insert({ ...payload, user_id: user.id, account_id: accountId })
    setBusy(false)
    if (res.error) return setError(res.error.message)
    reset()
    load()
  }

  async function remove() {
    if (!toDelete || !summary) return
    const t = toDelete
    setToDelete(null)
    setError('')
    const after = round(Number(summary.current_balance) - effect(t), 2)
    if (after < 0) {
      return setError('Ha deposit delete kelyas balance minus hoil. Aadhi withdrawal kinva trades tapasa.')
    }
    const { error: e } = await supabase.from('deposits_withdrawals').delete().eq('id', t.id)
    if (e) return setError(e.message)
    load()
  }

  if (loading) return <div className="text-slate-400">Loading...</div>

  const s = summary
  const capital = s ? Number(s.starting_balance) + Number(s.total_deposits) : 0
  const growth = s && capital > 0 ? round((Number(s.realized_pnl) / capital) * 100, 2) : null

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Account Management</h1>
      <p className="text-sm text-slate-400 mt-1">
        {account?.account_name}
        {account?.broker_name ? ` · ${account.broker_name}` : ''} · USD
      </p>

      {s && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          <Stat label="Starting balance" value={fmtMoney(Number(s.starting_balance))} />
          <Stat label="Current balance" value={fmtMoney(Number(s.current_balance))} sub="Closed trades chya P&L sahit" />
          <Stat label="Total deposits" value={fmtMoney(Number(s.total_deposits))} className="text-profit" />
          <Stat label="Total withdrawals" value={fmtMoney(Number(s.total_withdrawals))} className="text-loss" />
          <Stat
            label="Total realized net P&L"
            value={fmtMoney(Number(s.realized_pnl), true)}
            className={pnlColor(Number(s.realized_pnl))}
          />
          <Stat
            label="Account growth"
            value={growth == null ? '—' : `${growth > 0 ? '+' : ''}${growth}%`}
            className={pnlColor(growth)}
            sub="Realized P&L / (Starting + Deposits)"
          />
        </div>
      )}

      <form onSubmit={save} className="card p-5 mt-6">
        <h2 className="font-semibold mb-4">{editingId ? 'Edit transaction' : 'Record deposit / withdrawal'}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="field-label">Type</label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-panel2">
              {(['Deposit', 'Withdrawal'] as const).map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => setType(x)}
                  className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                    type === x ? (x === 'Deposit' ? 'bg-profit text-white' : 'bg-loss text-white') : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="field-label">Amount (USD)</label>
            <input className="input" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Date</label>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="field-label">Notes (optional)</label>
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        {error && (
          <div className="text-sm text-loss bg-loss/10 border border-loss/30 rounded-lg px-3 py-2 mt-4">{error}</div>
        )}
        <div className="flex gap-2 mt-4">
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Saving...' : editingId ? 'Update' : 'Save'}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-panel2">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full text-sm min-w-[560px]">
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-line">
              <th className="p-3">Date</th>
              <th className="p-3">Type</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Notes</th>
              <th className="p-3 w-24"></th>
            </tr>
          </thead>
          <tbody>
            {txs.length === 0 && (
              <tr><td className="p-6 text-center text-slate-400" colSpan={5}>Ajun kontahi deposit kinva withdrawal nahi.</td></tr>
            )}
            {txs.map((t) => (
              <tr key={t.id} className="border-b border-line/60 last:border-0">
                <td className="p-3 whitespace-nowrap">{t.transaction_date}</td>
                <td className="p-3">
                  <span className={`inline-flex items-center gap-1.5 ${t.type === 'Deposit' ? 'text-profit' : 'text-loss'}`}>
                    {t.type === 'Deposit' ? <ArrowDownCircle size={15} /> : <ArrowUpCircle size={15} />}
                    {t.type}
                  </span>
                </td>
                <td className={`p-3 font-medium ${t.type === 'Deposit' ? 'text-profit' : 'text-loss'}`}>
                  {t.type === 'Deposit' ? '+' : '-'}
                  {fmtMoney(Number(t.amount))}
                </td>
                <td className="p-3 text-slate-400">{t.notes ?? '—'}</td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => startEdit(t)} className="p-2 text-slate-400 hover:text-white" title="Edit">
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => setToDelete(t)} className="p-2 text-slate-400 hover:text-loss" title="Delete">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Transaction delete karaychi?"
        message={`${toDelete?.type ?? ''} ${toDelete ? fmtMoney(Number(toDelete.amount)) : ''} (${toDelete?.transaction_date ?? ''}) kaDhla jail ani balance aapoaap punha calculate hoil.`}
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}