import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import ConfirmDialog from '../../components/ConfirmDialog'
import type { SymbolRow } from '../../lib/symbols'

type Broker = { id: string; name: string }

const empty = {
  symbol: '', broker_id: '', market_type: 'Forex',
  contract_size: '', standard_lot_size: '1', pip_size: '', tick_size: '',
  tick_value: '', min_lot: '0.01', lot_step: '0.01', price_decimals: '5',
}
type Form = typeof empty

const numFields: { key: keyof Form; label: string; hint?: string }[] = [
  { key: 'contract_size', label: 'Contract size', hint: 'Gold: 100, Forex: 100000 (broker pramane)' },
  { key: 'standard_lot_size', label: 'Standard lot size' },
  { key: 'pip_size', label: 'Pip size', hint: 'EURUSD 0.0001, USDJPY 0.01' },
  { key: 'tick_size', label: 'Tick size' },
  { key: 'tick_value', label: 'Tick value (USD, 1 lot)', hint: '1 lot cha 1 tick cha value, USD madhe' },
  { key: 'min_lot', label: 'Minimum lot' },
  { key: 'lot_step', label: 'Lot step' },
  { key: 'price_decimals', label: 'Price decimals' },
]

const num = (s: string) => (s.trim() === '' ? NaN : Number(s))

export default function SymbolsTab() {
  const { user } = useAuth()
  const [rows, setRows] = useState<SymbolRow[]>([])
  const [brokers, setBrokers] = useState<Broker[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<Form | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toDelete, setToDelete] = useState<SymbolRow | null>(null)

  const load = useCallback(async () => {
    const [s, b] = await Promise.all([
      supabase.from('symbol_specifications').select('*').order('symbol'),
      supabase.from('brokers').select('id,name').order('name'),
    ])
    setRows((s.data as SymbolRow[]) ?? [])
    setBrokers((b.data as Broker[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function startAdd() {
    setEditingId(null)
    setForm({ ...empty })
    setError('')
  }

  function startEdit(r: SymbolRow) {
    setEditingId(r.id)
    setForm({
      symbol: r.symbol,
      broker_id: r.broker_id ?? '',
      market_type: r.market_type,
      contract_size: String(r.contract_size),
      standard_lot_size: String(r.standard_lot_size),
      pip_size: String(r.pip_size),
      tick_size: String(r.tick_size),
      tick_value: r.tick_value == null ? '' : String(r.tick_value),
      min_lot: String(r.min_lot),
      lot_step: String(r.lot_step),
      price_decimals: String(r.price_decimals),
    })
    setError('')
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!form || !user) return
    setError('')
    if (!form.symbol.trim()) return setError('Symbol cha naav taka.')
    for (const k of ['contract_size', 'standard_lot_size', 'pip_size', 'tick_size', 'min_lot', 'lot_step'] as const) {
      const v = num(form[k])
      if (Number.isNaN(v) || v <= 0) return setError('Sagale numbers 0 peksha jast pahijet (tick value sodun).')
    }
    const tv = form.tick_value.trim() === '' ? null : num(form.tick_value)
    if (tv != null && (Number.isNaN(tv) || tv <= 0)) return setError('Tick value 0 peksha jast pahije, kinva rikama sodha.')
    const dec = num(form.price_decimals)
    if (Number.isNaN(dec) || dec < 0 || dec > 8) return setError('Price decimals 0 te 8 madhe pahijet.')

    const payload = {
      symbol: form.symbol.trim().toUpperCase(),
      broker_id: form.broker_id || null,
      market_type: form.market_type,
      contract_size: num(form.contract_size),
      standard_lot_size: num(form.standard_lot_size),
      pip_size: num(form.pip_size),
      tick_size: num(form.tick_size),
      tick_value: tv,
      min_lot: num(form.min_lot),
      lot_step: num(form.lot_step),
      price_decimals: Math.round(dec),
      account_currency: 'USD',
    }
    setBusy(true)
    const res = editingId
      ? await supabase.from('symbol_specifications').update(payload).eq('id', editingId)
      : await supabase.from('symbol_specifications').insert({ ...payload, user_id: user.id })
    setBusy(false)
    if (res.error) {
      setError(
        res.error.code === '23505'
          ? 'Ha symbol ya broker sathi aadhich ahe.'
          : res.error.message
      )
      return
    }
    setForm(null)
    setEditingId(null)
    load()
  }

  async function remove() {
    if (!toDelete) return
    const { error: e } = await supabase.from('symbol_specifications').delete().eq('id', toDelete.id)
    setToDelete(null)
    if (e) setError(e.message)
    load()
  }

  const brokerName = (id: string | null) => brokers.find((b) => b.id === id)?.name ?? 'Default'

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-slate-400">
          Pratyek broker che contract size, pip ani tick values vegle asu shaktat. Tumchya broker pramane bhara.
        </p>
        {!form && (
          <button onClick={startAdd} className="btn-primary inline-flex items-center gap-2 shrink-0 ml-4">
            <Plus size={16} /> Add symbol
          </button>
        )}
      </div>

      {form && (
        <form onSubmit={save} className="card p-5 mb-6 space-y-4">
          <h3 className="font-semibold">{editingId ? 'Edit symbol' : 'New symbol'}</h3>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="field-label">Symbol</label>
              <input className="input" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} placeholder="XAUUSD" />
            </div>
            <div>
              <label className="field-label">Market type</label>
              <select className="input" value={form.market_type} onChange={(e) => setForm({ ...form, market_type: e.target.value })}>
                <option>Forex</option>
                <option>Gold</option>
                <option>Custom</option>
              </select>
            </div>
            <div>
              <label className="field-label">Broker</label>
              <select className="input" value={form.broker_id} onChange={(e) => setForm({ ...form, broker_id: e.target.value })}>
                <option value="">Default (no broker)</option>
                {brokers.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            {numFields.map((f) => (
              <div key={f.key}>
                <label className="field-label">{f.label}</label>
                <input
                  className="input"
                  type="number"
                  step="any"
                  value={form[f.key]}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                />
                {f.hint && <p className="text-[11px] text-slate-500 mt-1">{f.hint}</p>}
              </div>
            ))}
            <div>
              <label className="field-label">Account currency</label>
              <input className="input" value="USD" disabled readOnly />
            </div>
          </div>
          {error && <div className="text-sm text-loss bg-loss/10 border border-loss/30 rounded-lg px-3 py-2">{error}</div>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
            <button type="button" className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-panel2" onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {!form && error && <div className="text-sm text-loss mb-3">{error}</div>}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="text-left text-xs text-slate-400 border-b border-line">
              <th className="p-3">Symbol</th>
              <th className="p-3">Broker</th>
              <th className="p-3">Contract</th>
              <th className="p-3">Pip</th>
              <th className="p-3">Tick</th>
              <th className="p-3">Tick value</th>
              <th className="p-3">Min / Step</th>
              <th className="p-3 w-24"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td className="p-4 text-slate-400" colSpan={8}>Loading...</td></tr>
            )}
            {!loading && rows.length === 0 && (
              <tr><td className="p-6 text-center text-slate-400" colSpan={8}>Ajun kontahi symbol nahi. Add symbol dabva.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line/60 last:border-0">
                <td className="p-3 font-medium">{r.symbol} <span className="text-xs text-slate-500">{r.market_type}</span></td>
                <td className="p-3 text-slate-400">{brokerName(r.broker_id)}</td>
                <td className="p-3">{r.contract_size}</td>
                <td className="p-3">{r.pip_size}</td>
                <td className="p-3">{r.tick_size}</td>
                <td className="p-3">
                  {r.tick_value == null ? (
                    <span className="text-loss text-xs">Set nahi</span>
                  ) : r.tick_value}
                </td>
                <td className="p-3">{r.min_lot} / {r.lot_step}</td>
                <td className="p-3">
                  <div className="flex gap-1 justify-end">
                    <button onClick={() => startEdit(r)} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-panel2" title="Edit">
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => setToDelete(r)} className="p-2 rounded-lg text-slate-400 hover:text-loss hover:bg-panel2" title="Delete">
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
        title="Symbol delete karaycha?"
        message={`${toDelete?.symbol ?? ''} cha specification kaDhla jail. Jhalelya trades che records tasech rahatil.`}
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}