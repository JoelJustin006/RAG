import { createContext, useContext, useState, useCallback } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([])

    const dismiss = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
    }, [])

    const notify = useCallback((message, type = 'info', duration = 4000) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        setToasts((prev) => [...prev, { id, message, type }])
        if (duration > 0) {
            setTimeout(() => dismiss(id), duration)
        }
    }, [dismiss])

    return (
        <ToastContext.Provider value={{ notify, dismiss }}>
            {children}
            <div
                aria-live="polite"
                className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
            >
                {toasts.map((t) => {
                    const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info
                    const iconColor =
                        t.type === 'success'
                            ? 'text-emerald-500'
                            : t.type === 'error'
                                ? 'text-rose-500'
                                : 'text-[var(--accent-cyan)]'
                    return (
                        <div
                            key={t.id}
                            className="pointer-events-auto aurora-glass-elevated rounded-2xl px-4 py-3 flex items-start gap-2.5 text-xs font-medium text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-2 duration-200"
                        >
                            <Icon size={16} className={`${iconColor} shrink-0 mt-0.5`} />
                            <span className="flex-1 leading-relaxed">{t.message}</span>
                            <button
                                type="button"
                                onClick={() => dismiss(t.id)}
                                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 rounded"
                                aria-label="Dismiss notification"
                            >
                                <X size={14} />
                            </button>
                        </div>
                    )
                })}
            </div>
        </ToastContext.Provider>
    )
}

export const useToast = () => useContext(ToastContext)
