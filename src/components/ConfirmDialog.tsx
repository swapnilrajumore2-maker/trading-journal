type Props = {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({
  open, title, message, confirmLabel = 'Delete', onConfirm, onCancel,
}: Props) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/70">
      <div className="card w-full max-w-sm p-6">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-slate-400 mt-2">{message}</p>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-panel2">
            Cancel
          </button>
          <button onClick={onConfirm} className="px-4 py-2 rounded-lg text-sm font-semibold bg-loss text-white hover:brightness-110">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}