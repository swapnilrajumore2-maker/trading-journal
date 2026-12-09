import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Wallet } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useAccount } from '../context/AccountContext'

export default function AccountSetup() {
  const { user } = useAuth()
  const { account, refresh } = useAccount()
  const [name, setName] = useState('')
  const [broker, setBroker] = useState('')
  const [balance, setBalance] = useState('')
  const [openingDate, setOpeningDate] = useState(new Date().toISOString().slice(0, 10))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (account) return <Navigate to="/" replace />

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const amount = Number(balance)
    if (!name.trim()) return setError('Account name taka.')
    if (balance === '' || Number.isNaN(amount) || amount < 0) {
      return setError('Starting balance barobar taka (0 kinva jast).')
    }
    if (!user) return
    setBusy(true)
    const { error: dbError } = await supabase.from('trading_accounts').insert({
      user_id: user.id,
      account_name: name.trim(),
      broker_name: broker.trim() || null,
      starting_balance: amount,
      currency: 'USD',
      opening_date: openingDate,
      is_primary: true,
    })
    if (dbError) {
      setError(dbError.message)
      setBusy(false)
      return
    }
    await refresh()
  }

  return (
    <div className="min-h-screen grid place-items-center p-4">
      <div className="w-full max-w-lg card p-6 md:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="brand-badge h-11 w-11">
            <Wallet size={20} />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Trading account setup</h1>
            <p className="text-sm text-slate-400">Pahilyanda fakt ekda karaych ahe.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="field-label">Account name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Main Account" />
          </div>
          <div>
            <label className="field-label">Broker name</label>
            <input className="input" value={broker} onChange={(e) => setBroker(e.target.value)} placeholder="e.g. Exness" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="field-label">Starting balance</label>
              <input className="input" type="number" step="0.01" min="0" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="1000" />
            </div>
            <div>
              <label className="field-label">Currency</label>
              <input className="input" value="USD ($)" disabled readOnly />
            </div>
          </div>
          <div>
            <label className="field-label">Account opening date</label>
            <input className="input" type="date" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} />
          </div>

          {error && (
            <div className="text-sm text-loss bg-loss/10 border border-loss/30 rounded-lg px-3 py-2">{error}</div>
          )}

          <button className="btn-primary w-full" disabled={busy}>
            {busy ? 'Saving...' : 'Save and continue'}
          </button>
        </form>
      </div>
    </div>
  )
}