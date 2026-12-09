import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useAccount } from '../context/AccountContext'

export default function Dashboard() {
  const { account } = useAccount()

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="text-sm text-slate-400 mt-1">{account?.account_name}</p>

      <div className="card mt-6 p-10 text-center">
        <h2 className="text-lg font-semibold">Ajun kontahi trade nahi</h2>
        <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
          Tumchi pahili trade add kela ki ithe balance, win rate, equity curve ani baki sagle metrics disatil.
        </p>
        <Link to="/add-trade" className="btn-primary inline-flex items-center gap-2 mt-5">
          <Plus size={18} /> Add first trade
        </Link>
      </div>
    </div>
  )
}