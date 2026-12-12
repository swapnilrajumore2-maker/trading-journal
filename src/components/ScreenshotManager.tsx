import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import ConfirmDialog from './ConfirmDialog'

type Kind = 'entry' | 'exit' | 'reference'
type Shot = { id: string; kind: Kind; storage_path: string; file_name: string | null; url?: string }

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'entry', label: 'Entry chart' },
  { kind: 'exit', label: 'Exit chart' },
  { kind: 'reference', label: 'Additional reference' },
]
const MAX_MB = 5
const BUCKET = 'trade-screenshots'

export default function ScreenshotManager({ tradeId }: { tradeId: string }) {
  const { user } = useAuth()
  const [shots, setShots] = useState<Shot[]>([])
  const [loading, setLoading] = useState(true)
  const [busyKind, setBusyKind] = useState<Kind | null>(null)
  const [error, setError] = useState('')
  const [viewUrl, setViewUrl] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<Shot | null>(null)

  const load = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('trade_screenshots')
      .select('id,kind,storage_path,file_name')
      .eq('trade_id', tradeId)
      .order('created_at')
    if (e) {
      setError(e.message)
      setLoading(false)
      return
    }
    const rows = (data ?? []) as Shot[]
    if (rows.length > 0) {
      const { data: signed } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(rows.map((r) => r.storage_path), 3600)
      const map = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]))
      rows.forEach((r) => {
        r.url = map.get(r.storage_path) ?? undefined
      })
    }
    setShots(rows)
    setLoading(false)
  }, [tradeId])

  useEffect(() => {
    load()
  }, [load])

  async function onPick(kind: Kind, e: ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const files = Array.from(input.files ?? [])
    input.value = ''
    if (!user || files.length === 0) return
    setError('')
    setBusyKind(kind)
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        setError(`${file.name}: fakt image files chalatat.`)
        continue
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        setError(`${file.name}: ${MAX_MB} MB peksha motha ahe.`)
        continue
      }
      const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
      const path = `${user.id}/${tradeId}/${crypto.randomUUID()}.${ext || 'png'}`
      const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type })
      if (up.error) {
        setError(up.error.message)
        continue
      }
      const ins = await supabase.from('trade_screenshots').insert({
        user_id: user.id,
        trade_id: tradeId,
        kind,
        storage_path: path,
        file_name: file.name,
      })
      if (ins.error) {
        await supabase.storage.from(BUCKET).remove([path])
        setError(ins.error.message)
      }
    }
    setBusyKind(null)
    load()
  }

  async function remove() {
    if (!toDelete) return
    const s = toDelete
    setToDelete(null)
    const rm = await supabase.storage.from(BUCKET).remove([s.storage_path])
    if (rm.error) return setError(rm.error.message)
    const del = await supabase.from('trade_screenshots').delete().eq('id', s.id)
    if (del.error) return setError(del.error.message)
    load()
  }

  if (loading) return <div className="text-sm text-slate-400">Loading screenshots...</div>

  return (
    <div className="space-y-5">
      {KINDS.map(({ kind, label }) => {
        const list = shots.filter((s) => s.kind === kind)
        return (
          <div key={kind}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">{label}</span>
              <label className="text-sm text-accent inline-flex items-center gap-1 cursor-pointer hover:brightness-125">
                <ImagePlus size={15} />
                {busyKind === kind ? 'Uploading...' : 'Upload'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  disabled={busyKind !== null}
                  onChange={(e) => onPick(kind, e)}
                />
              </label>
            </div>
            {list.length === 0 ? (
              <div className="text-xs text-slate-500 border border-dashed border-line rounded-xl p-4 text-center">
                Ajun kahi nahi
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {list.map((s) => (
                  <div key={s.id} className="relative group rounded-xl overflow-hidden border border-line bg-panel2">
                    {s.url ? (
                      <img
                        src={s.url}
                        alt={s.file_name ?? label}
                        className="w-full h-28 object-cover cursor-zoom-in"
                        onClick={() => setViewUrl(s.url ?? null)}
                      />
                    ) : (
                      <div className="h-28 grid place-items-center text-xs text-slate-500">Image load zali nahi</div>
                    )}
                    <button
                      type="button"
                      onClick={() => setToDelete(s)}
                      className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-black/70 text-slate-200 hover:text-loss"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}

      {error && <div className="text-sm text-loss">{error}</div>}

      {viewUrl && (
        <div className="fixed inset-0 z-[60] bg-black/90 grid place-items-center p-4" onClick={() => setViewUrl(null)}>
          <button className="absolute top-4 right-4 p-2 text-white" onClick={() => setViewUrl(null)}>
            <X size={24} />
          </button>
          <img src={viewUrl} alt="Screenshot" className="max-h-full max-w-full object-contain rounded-lg" />
        </div>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Screenshot delete karaycha?"
        message="Ha screenshot kayamcha kaDhla jail."
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}