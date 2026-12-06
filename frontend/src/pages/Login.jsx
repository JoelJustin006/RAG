import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sparkles, ArrowRight, Lock, Mail, AlertCircle } from 'lucide-react'
import { getSettings } from '../services/api'

export default function Login() {
    const navigate = useNavigate()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        if (!email.trim() || !password) {
            setError('Please enter your email and password.')
            return
        }
        setLoading(true)
        try {
            const settings = await getSettings()
            localStorage.setItem('rag_user_email', settings?.account?.email || email.trim())
            localStorage.setItem('rag_user_name', settings?.account?.username || 'Workspace User')
            navigate('/dashboard')
        } catch {
            setError('Unable to reach workspace backend. Please ensure the Flask server is running.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col justify-center items-center px-4">
            <Link to="/" className="flex items-center gap-2 font-bold text-xl tracking-tight mb-8">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
                    <Sparkles size={18} />
                </div>
                RAG Assistant
            </Link>

            <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 shadow-sm space-y-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
                    <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
                        Sign in to your local AI knowledge workspace.
                    </p>
                </div>

                {error && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
                        <AlertCircle size={15} /> {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">Email</label>
                        <div className="relative">
                            <Mail size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@localhost"
                                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">Password</label>
                        <div className="relative">
                            <Lock size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
                    >
                        {loading ? 'Signing in...' : 'Sign in'} <ArrowRight size={16} />
                    </button>
                </form>

                <p className="text-xs text-center text-slate-500">
                    New to RAG Assistant?{' '}
                    <Link to="/register" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                        Create an account
                    </Link>
                </p>
            </div>
        </div>
    )
}
