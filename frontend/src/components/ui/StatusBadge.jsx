import { cn } from '../../lib/utils'

const TONE_MAP = {
    ok: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    warning: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    error: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
    info: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
    ai: 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] border-[var(--accent-primary)]/30',
    neutral: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
}

const DOT_MAP = {
    ok: 'bg-emerald-500',
    warning: 'bg-amber-500',
    error: 'bg-rose-500',
    info: 'bg-sky-500',
    ai: 'bg-[var(--accent-cyan)]',
    neutral: 'bg-[var(--text-muted)]',
}

export default function StatusBadge({
    tone = 'neutral',
    pulse = false,
    dot = true,
    children,
    className = '',
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border backdrop-blur-sm',
                TONE_MAP[tone] || TONE_MAP.neutral,
                className
            )}
        >
            {dot && (
                <span
                    className={cn(
                        'w-1.5 h-1.5 rounded-full shrink-0',
                        DOT_MAP[tone] || DOT_MAP.neutral,
                        pulse && 'animate-pulse'
                    )}
                />
            )}
            {children}
        </span>
    )
}
