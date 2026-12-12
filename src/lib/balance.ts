import { supabase } from './supabase'

/** Balance = Starting + Deposits - Withdrawals + Closed trades cha Net P&L (database madhun) */
export async function fetchBalance(
  accountId: string,
  excludeTradeId: string | null = null
): Promise<number> {
  const { data, error } = await supabase.rpc('get_account_balance', {
    p_account_id: accountId,
    p_exclude_trade: excludeTradeId,
  })
  if (error) throw new Error(error.message)
  return Number(data ?? 0)
}