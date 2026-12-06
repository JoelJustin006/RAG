import { Link } from 'react-router-dom'
import { ArrowRight, ShieldCheck, FileText, Search, Sparkles, FolderOpen, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const FEATURES = [
    {
        icon: FileText,
        title: 'Split-Screen PDF Workspace',
        desc: 'Read PDFs side-by-side with AI chat and jump straight to cited pages.',
    },
    {
        icon: Search,
        title: 'Semantic Vector Search',
        desc: 'Query your knowledge base by meaning using pgvector and local embeddings.',
    },
    {
        icon: FolderOpen,
        title: 'Focused Collections',
        desc: 'Group notes and docs into isolated spaces without duplicating embeddings.',
    },
    {
        icon: Sparkles,
        title: 'AI Study & Summary Tools',
        desc: 'Generate grounded summaries, quizzes, flashcards, and document comparisons.',
    },
]

export default function Landing() {
    const { isAuthenticated, user, logout } = useAuth()

    return (
        <div className="min-h-screen bg-white dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 flex flex-col">
            <header className="px-6 md:px-10 py-5 flex justify-between items-center max-w-7xl w-full mx-auto border-b border-slate-100 dark:border-zinc-900">
                <Link
                    to="/"
                    className="font-bold text-lg tracking-tight flex items-center gap-2.5 hover:opacity-80 transition-opacity cursor-pointer"
                >
                    <div className="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-sm">
                        <Sparkles size={16} />
                    </div>
                    RAG Assistant
                </Link>
                <div className="flex items-center gap-3">
                    {isAuthenticated ? (
                        <>
                            <span className="hidden sm:inline text-xs text-slate-500 dark:text-zinc-400">
                                {user?.full_name}
                            </span>
                            <Link
                                to="/dashboard"
                                className="text-sm font-medium bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors"
                            >
                                Dashboard
                            </Link>
                            <button
                                onClick={logout}
                                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-zinc-300 hover:text-red-500 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors"
                            >
                                <LogOut size={15} /> Log out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className="text-sm font-medium text-slate-600 dark:text-zinc-300 hover:text-indigo-600 px-3 py-2">
                                Log in
                            </Link>
                            <Link to="/register" className="text-sm font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2 rounded-xl hover:bg-slate-800 dark:hover:bg-zinc-200 transition-colors">
                                Sign up
                            </Link>
                        </>
                    )}
                </div>
            </header>

            <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 max-w-6xl mx-auto w-full">
                <div className="text-center max-w-3xl mx-auto">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-semibold mb-6 border border-indigo-100 dark:border-indigo-500/20">
                        <ShieldCheck size={15} /> 100% Private Local AI via Ollama & PostgreSQL
                    </div>
                    <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight mb-6 leading-tight">
                        Your personal knowledge,{' '}
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 to-purple-500">
                            supercharged by AI.
                        </span>
                    </h1>
                    <p className="text-base sm:text-lg text-slate-500 dark:text-zinc-400 mb-9 max-w-xl mx-auto">
                        Upload PDFs, notes, and documents. Ask questions, search semantically, organize collections, and study with your own locally-hosted AI workspace.
                    </p>
                    <div className="flex flex-wrap justify-center gap-3">
                        <Link
                            to={isAuthenticated ? '/dashboard' : '/login'}
                            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-indigo-700 transition-colors shadow-sm"
                        >
                            {isAuthenticated ? 'Go to Dashboard' : 'Get Started'} <ArrowRight size={18} />
                        </Link>
                        <Link
                            to={isAuthenticated ? '/chat' : '/register'}
                            className="inline-flex items-center gap-2 bg-slate-100 dark:bg-zinc-900 text-slate-800 dark:text-zinc-200 px-6 py-3 rounded-xl font-medium hover:bg-slate-200 dark:hover:bg-zinc-800 transition-colors"
                        >
                            {isAuthenticated ? 'Open AI Chat' : 'Create Account'}
                        </Link>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-16 w-full">
                    {FEATURES.map((f) => {
                        const Icon = f.icon
                        return (
                            <div key={f.title} className="p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 text-left">
                                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                                    <Icon size={18} />
                                </div>
                                <h3 className="font-semibold text-sm mb-1">{f.title}</h3>
                                <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">{f.desc}</p>
                            </div>
                        )
                    })}
                </div>
            </main>
        </div>
    )
}
