import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { DayInfo } from '../lib/stats'

type Props = {
  year: number
  month: number // 0-11
  days: Map<string, DayInfo>
  onChange: (year: number, month: number) => void
  selected?: string | null
  onSelect?: (date: string) => void
}

const pad = (x: number) => String(x).padStart(2, '0')
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function tone(info?: DayInfo): string {
  if (!info) return 'border-line/50 text-slate-500'
  if (info.closed > 0) {
    if (info.pnl > 0) return 'border-profit/40 bg-profit/15'
    if (info.pnl < 0) return 'border-loss/40 bg-loss/15'
    return 'border-slate-500/40 bg-slate-500/15'
  }
  if (info.open > 0) return 'border-sky-500/40 bg-sky-500/15'
  if (info.noTrade) return 'border-dashed border-slate-500/60 bg-slate-500/10 text-slate-400'
  return 'border-line/50 text-slate-500'
}

const short = (n: number) => `${n > 0 ? '+' : n < 0 ? '-' : ''}$${Math.abs(n).toFixed(0)}`

export default function ActivityCalendar({ year, month, days, onChange, selected, onSelect }: Props) {
  const now = new Date()
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  const count = new Date(year, month + 1, 0).getDate()
  const cells: (string | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: count }, (_, i) => `${year}-${pad(month + 1)}-${pad(i + 1)}`),
  ]

  function go(delta: number) {
    const d = new Date(year, month + delta, 1)
    onChange(d.getFullYear(), d.getMonth())
  }

  const label = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold">{label}</h3>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => go(-1)} className="p-2 rounded-lg text-slate-300 hover:bg-panel2" title="Previous month">
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => onChange(now.getFullYear(), now.getMonth())}
            className="px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-panel2"
          >
            Today
          </button>
          <button type="button" onClick={() => go(1)} className="p-2 rounded-lg text-slate-300 hover:bg-panel2" title="Next month">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {WEEK.map((w) => (
          <div key={w} className="text-center text-[11px] text-slate-500 pb-1">
            {w}
          </div>
        ))}
        {cells.map((date, i) => {
          if (!date) return <div key={`e${i}`} />
          const info = days.get(date)
          const dayNum = Number(date.slice(8))
          const isToday = date === todayStr
          const isSel = selected === date
          let text = ''
          let textClass = 'text-slate-400'
          if (info && info.closed > 0) {
            text = short(info.pnl)
            textClass = info.pnl > 0 ? 'text-profit' : info.pnl < 0 ? 'text-loss' : 'text-slate-300'
          } else if (info && info.open > 0) {
            text = 'Open'
            textClass = 'text-sky-400'
          } else if (info?.noTrade) {
            text = 'No trade'
          }
          return (
            <button
              key={date}
              type="button"
              disabled={!onSelect}
              onClick={() => onSelect?.(date)}
              className={`relative h-14 sm:h-20 rounded-lg border p-1 sm:p-2 text-left transition-colors ${tone(info)} ${
                isToday ? 'ring-1 ring-accent' : ''
              } ${isSel ? 'ring-2 ring-white/70' : ''} ${onSelect ? 'hover:brightness-125 cursor-pointer' : 'cursor-default'}`}
            >
              <span className="text-[11px] sm:text-xs text-slate-300">{dayNum}</span>
              {text && (
                <span className={`absolute bottom-1 left-1 right-1 sm:bottom-2 sm:left-2 text-[10px] sm:text-xs font-medium truncate ${textClass}`}>
                  {text}
                </span>
              )}
              {info && info.closed > 0 && info.open > 0 && (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-sky-400" title="Open trade pan ahe" />
              )}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded bg-profit/60" /> Profitable day</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded bg-loss/60" /> Losing day</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded bg-sky-500/60" /> Open trade</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded border border-dashed border-slate-400" /> No trade day</span>
      </div>
    </div>
  )
}