import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { TrendingUp } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { user, loading } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  if (!loading && user) return <Navigate to="/" replace />

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    if (mode === 'register' && password.length < 8) {
      setError('Password kamit kami 8 aksharancha asava.')
      return
    }
    setBusy(true)
    if (mode === 'login') {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
      if (authError) setError(authError.message)
    } else {
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      })
      if (authError) setError(authError.message)
      else if (!data.session) {
        setInfo('Confirmation email pathavla ahe. Email madhil link war click kara, mag login kara.')
      }
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen grid place-items-center p-4">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-6">
          <div className="brand-badge h-12 w-12 mb-3">
            <TrendingUp size={24} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Trading Journal</h1>
          <p className="text-sm text-slate-400 mt-1">Forex &amp; Gold performance tracker</p>
        </div>

        <div className="card p-6">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-panel2 mb-5">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m)
                  setError('')
                  setInfo('')
                }}
                className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                  mode === m ? 'bg-accent text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m === 'login' ? 'Login' : 'Register'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="field-label">Full name</label>
                <input
                  className="input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Tumche naav"
                />
              </div>
            )}
            <div>
              <label className="field-label">Email</label>
              <input
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="field-label">Password</label>
              <input
                className="input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
            </div>

            {error && (
              <div className="text-sm text-loss bg-loss/10 border border-loss/30 rounded-lg px-3 py-2">
                {error}
              </div>
            )}
            {info && (
              <div className="text-sm text-profit bg-profit/10 border border-profit/30 rounded-lg px-3 py-2">
                {info}
              </div>
            )}

            <button className="btn-primary w-full" disabled={busy}>
              {busy ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}