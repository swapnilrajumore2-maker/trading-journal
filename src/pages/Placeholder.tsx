export default function Placeholder({ title, phase }: { title: string; phase: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <div className="card mt-6 p-10 text-center text-slate-400">
        Ha page {phase} madhe banvu.
      </div>
    </div>
  )
}