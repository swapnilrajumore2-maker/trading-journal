import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Pencil, Trash2, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import ConfirmDialog from '../../components/ConfirmDialog'

type Broker = { id: string; name: string }

export default function BrokersTab() {
  const { user } = useAuth()
  const [rows, setRows] = useState<Broker[]>([])
  const [name, setName] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [error, setError] = useState('')
  const [toDelete, setToDelete] = useState<Broker | null>(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('brokers').select('id,name').order('name')
    setRows((data as Broker[]) ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setError('')
    if (!name.trim()) return setError('Broker cha naav taka.')
    const { error: err } = await supabase.from('brokers').insert({ user_id: user.id, name: name.trim() })
    if (err) return setError(err.code === '23505' ? 'Ha broker aadhich ahe.' : err.message)
    setName('')
    load()
  }

  async function rename(id: string) {
    setError('')
    if (!editName.trim()) return setError('Naav rikama nasave.')
    const { error: err } = await supabase.from('brokers').update({ name: editName.trim() }).eq('id', id)
    if (err) return setError(err.code === '23505' ? 'Ha broker aadhich ahe.' : err.message)
    setEditId(null)
    load()
  }

  async function remove() {
    if (!toDelete) return
    const { error: err } = await supabase.from('brokers').delete().eq('id', toDelete.id)
    setToDelete(null)
    if (err) setError(err.message)
    load()
  }

  return (
    <div>
      <form onSubmit={add} className="flex gap-2 mb-4">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Broker name (e.g. Exness)" />
        <button className="btn-primary shrink-0">Add broker</button>
      </form>
      {error && <div className="text-sm text-loss mb-3">{error}</div>}

      <div className="card divide-y divide-line/60">
        {rows.length === 0 && <div className="p-6 text-center text-slate-400 text-sm">Ajun kontahi broker nahi.</div>}
        {rows.map((b) => (
          <div key={b.id} className="flex items-center gap-2 p-3">
            {editId === b.id ? (
              <>
                <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} />
                <button onClick={() => rename(b.id)} className="p-2 text-profit" title="Save"><Check size={16} /></button>
                <button onClick={() => setEditId(null)} className="p-2 text-slate-400" title="Cancel"><X size={16} /></button>
              </>
            ) : (
              <>
                <span className="flex-1">{b.name}</span>
                <button onClick={() => { setEditId(b.id); setEditName(b.name) }} className="p-2 text-slate-400 hover:text-white" title="Rename">
                  <Pencil size={15} />
                </button>
                <button onClick={() => setToDelete(b)} className="p-2 text-slate-400 hover:text-loss" title="Delete">
                  <Trash2 size={15} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Broker delete karaycha?"
        message={`${toDelete?.name ?? ''} kaDhla jail. Tyachya symbol specs "Default" madhe jatil.`}
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}