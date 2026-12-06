import { useState, useEffect } from 'react'
import { Moon, Sun, Monitor } from 'lucide-react'
import { applyTheme, getSavedTheme } from '../../lib/theme'
import { cn } from '../../lib/utils'

const OPTIONS = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
]

export default function ThemeSwitcher({ compact = false, className = '' }) {
    const [theme, setTheme] = useState(() => getSavedTheme())

    useEffect(() => {
        const sync = () => setTheme(getSavedTheme())
        window.addEventListener('rag-theme-change', sync)
        return () => window.removeEventListener('rag-theme-change', sync)
    }, [])

    const handleSelect = (mode) => {
        setTheme(mode)
        applyTheme(mode)
    }

    return (
        <div
            role="group"
            aria-label="Theme preference"
            className={cn(
                'inline-flex items-center p-1 rounded-xl aurora-glass',
                className
            )}
        >
            {OPTIONS.map((opt) => {
                const Icon = opt.icon
                const active = theme === opt.id
                return (
                    <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelect(opt.id)}
                        aria-pressed={active}
                        aria-label={`${opt.label} theme`}
                        title={`${opt.label} theme`}
                        className={cn(
                            'btn-floating inline-flex items-center gap-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer',
                            compact ? 'px-2 py-1.5' : 'px-2.5 py-1.5',
                            active
                                ? 'bg-[var(--accent-primary)] text-white shadow-[0_4px_14px_-2px_rgba(139,124,255,0.55)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]/70'
                        )}
                    >
                        <Icon size={13} />
                        {!compact && <span>{opt.label}</span>}
                    </button>
                )
            })}
        </div>
    )
}
