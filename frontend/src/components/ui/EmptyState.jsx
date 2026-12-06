export default function EmptyState({ icon: Icon, title, description, action }) {
    return (
        <div className="aurora-glass text-center py-14 px-6 rounded-2xl">
            {Icon && (
                <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 flex items-center justify-center text-[var(--accent-primary)] shadow-[0_0_24px_-6px_rgba(139,124,255,0.45)]">
                    <Icon size={22} />
                </div>
            )}
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
            {description && (
                <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-md mx-auto">{description}</p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    )
}
