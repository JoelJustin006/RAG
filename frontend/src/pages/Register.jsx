import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sparkles, ArrowRight, Lock, Mail, User, AlertCircle } from 'lucide-react'
import { updateAccount, changePassword } from '../services/api'

export default function Register() {
    const navigate = useNavigate()
    const [username, setUsername] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        if (!username.trim() || !email.trim() || password.length < 6) {
            setError('Username, valid email, and password (min 6 characters) are required.')
            return
        }
        setLoading(true)
        try {
            await updateAccount({ username: username.trim(), email: email.trim() })
            await changePassword({ current_password: '', new_password: password }).catch(() => {})
            localStorage.setItem('rag_user_name', username.trim())
            localStorage.setItem('rag_user_email', email.trim())
            navigate('/dashboard')
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to create workspace account.')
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
                    <h1 className="text-2xl font-bold tracking-tight">Create your workspace</h1>
                    <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
                        Set up your local Personal RAG Assistant profile.
                    </p>
                </div>

                {error && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
                        <AlertCircle size={15} /> {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">Username</label>
                        <div className="relative">
                            <User size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="alex_dev"
                                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">Email</label>
                        <div className="relative">
                            <Mail size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="alex@localhost"
                                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1.5">Password (min 6 chars)</label>
                        <div className="relative">
                            <Lock size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                minLength={6}
                                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
                    >
                        {loading ? 'Creating workspace...' : 'Get Started'} <ArrowRight size={16} />
                    </button>
                </form>

                <p className="text-xs text-center text-slate-500">
                    Already have an account?{' '}
                    <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    )
}
