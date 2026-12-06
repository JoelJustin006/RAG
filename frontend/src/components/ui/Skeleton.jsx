export function Skeleton({ className = '' }) {
    return (
        <div
            className={`animate-pulse rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-subtle)] ${className}`}
        />
    )
}

export function CardSkeleton({ lines = 3 }) {
    return (
        <div className="aurora-glass rounded-2xl p-5 space-y-3">
            <Skeleton className="h-4 w-1/3" />
            {Array.from({ length: lines }).map((_, i) => (
                <Skeleton key={i} className={`h-3 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
            ))}
        </div>
    )
}
