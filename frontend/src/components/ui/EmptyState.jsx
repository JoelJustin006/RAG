export default function EmptyState({ icon: Icon, title, description, action }) {
    return (
        <div className="text-center py-14 px-6 bg-white dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800">
            {Icon && (
                <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                    <Icon size={22} />
                </div>
            )}
            <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">{title}</h3>
            {description && (
                <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 max-w-md mx-auto">{description}</p>
            )}
            {action && <div className="mt-5">{action}</div>}
        </div>
    )
}
