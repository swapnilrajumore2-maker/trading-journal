import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import ConfirmDialog from '../../components/ConfirmDialog'

type Strategy = { id: string; name: string; description: string | null; is_active: boolean }

export default function StrategiesTab() {
  const { user } = useAuth()
  const [rows, setRows] = useState<Strategy[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [toDelete, setToDelete] = useState<Strategy | null>(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('strategies').select('id,name,description,is_active').order('name')
    setRows((data as Strategy[]) ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setError('')
    if (!name.trim()) return setError('Strategy cha naav taka.')
    const { error: err } = await supabase.from('strategies').insert({
      user_id: user.id,
      name: name.trim(),
      description: description.trim() || null,
    })
    if (err) return setError(err.code === '23505' ? 'Hi strategy aadhich ahe.' : err.message)
    setName('')
    setDescription('')
    load()
  }

  async function toggle(s: Strategy) {
    await supabase.from('strategies').update({ is_active: !s.is_active }).eq('id', s.id)
    load()
  }

  async function remove() {
    if (!toDelete) return
    const { error: err } = await supabase.from('strategies').delete().eq('id', toDelete.id)
    setToDelete(null)
    if (err) setError(err.message)
    load()
  }

  return (
    <div>
      <form onSubmit={add} className="card p-4 mb-4 grid sm:grid-cols-[1fr_2fr_auto] gap-3 items-end">
        <div>
          <label className="field-label">Strategy name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Breakout" />
        </div>
        <div>
          <label className="field-label">Description (optional)</label>
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <button className="btn-primary">Add</button>
      </form>
      {error && <div className="text-sm text-loss mb-3">{error}</div>}

      <div className="card divide-y divide-line/60">
        {rows.length === 0 && <div className="p-6 text-center text-slate-400 text-sm">Ajun kontahi strategy nahi.</div>}
        {rows.map((s) => (
          <div key={s.id} className="flex items-center gap-3 p-3">
            <div className="flex-1 min-w-0">
              <div className={`font-medium ${s.is_active ? '' : 'text-slate-500 line-through'}`}>{s.name}</div>
              {s.description && <div className="text-xs text-slate-400 truncate">{s.description}</div>}
            </div>
            <button
              onClick={() => toggle(s)}
              className={`text-xs px-3 py-1 rounded-full border ${
                s.is_active ? 'border-profit/40 text-profit' : 'border-line text-slate-400'
              }`}
            >
              {s.is_active ? 'Active' : 'Inactive'}
            </button>
            <button onClick={() => setToDelete(s)} className="p-2 text-slate-400 hover:text-loss" title="Delete">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Strategy delete karaycha?"
        message={`${toDelete?.name ?? ''} kaDhli jail. Tichyavar jhalelya trades che records tasech rahatil, fakt strategy naav rikama hoil.`}
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}