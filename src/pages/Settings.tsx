import { useState } from 'react'
import SymbolsTab from './settings/SymbolsTab'
import BrokersTab from './settings/BrokersTab'
import StrategiesTab from './settings/StrategiesTab'

const tabs = [
  { id: 'symbols', label: 'Symbol Specifications' },
  { id: 'brokers', label: 'Brokers' },
  { id: 'strategies', label: 'Strategies' },
] as const

export default function Settings() {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('symbols')

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <div className="flex gap-1 mt-5 mb-6 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors ${
              tab === t.id
                ? 'border-accent text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'symbols' && <SymbolsTab />}
      {tab === 'brokers' && <BrokersTab />}
      {tab === 'strategies' && <StrategiesTab />}
    </div>
  )
}