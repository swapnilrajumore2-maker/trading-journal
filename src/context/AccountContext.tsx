import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

export type Account = {
  id: string
  account_name: string
  broker_name: string | null
  starting_balance: number
  currency: string
  opening_date: string
}

type AccountState = {
  account: Account | null
  loading: boolean
  refresh: () => Promise<void>
}

const AccountContext = createContext<AccountState | undefined>(undefined)

export function AccountProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const uid = user?.id
  const [account, setAccount] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!uid) {
      setAccount(null)
      setLoading(false)
      return
    }
    setLoading(true)
    const { data } = await supabase
      .from('trading_accounts')
      .select('*')
      .eq('is_primary', true)
      .maybeSingle()
    setAccount((data as Account | null) ?? null)
    setLoading(false)
  }, [uid])

  useEffect(() => {
    refresh()
  }, [refresh])

  return (
    <AccountContext.Provider value={{ account, loading, refresh }}>
      {children}
    </AccountContext.Provider>
  )
}

export function useAccount() {
  const ctx = useContext(AccountContext)
  if (!ctx) throw new Error('useAccount must be used inside AccountProvider')
  return ctx
}