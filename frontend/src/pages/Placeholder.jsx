export default function Placeholder({ title, description }) {
    return (
        <div className="flex flex-col items-center justify-center h-full text-center animate-in fade-in duration-500">
            <div className="w-16 h-16 bg-slate-100 dark:bg-zinc-800 rounded-2xl flex items-center justify-center mb-6">
                <span className="text-2xl">🚧</span>
            </div>
            <h1 className="text-3xl font-bold mb-2">{title}</h1>
            <p className="text-slate-500 dark:text-zinc-400 max-w-md">{description}</p>
            <p className="mt-8 text-sm text-indigo-500 font-medium bg-indigo-50 dark:bg-indigo-500/10 px-4 py-2 rounded-full">Coming in a future phase</p>
        </div>
    )
}