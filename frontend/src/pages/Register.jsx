import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
    Sparkles, ArrowRight, Lock, Mail, User,
    AlertCircle, CheckCircle2, Eye, EyeOff, Loader2
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Register() {
    const navigate = useNavigate()
    const { register, isAuthenticated } = useAuth()

    const [fullName, setFullName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')

    useEffect(() => {
        if (isAuthenticated && !success) {
            navigate('/dashboard', { replace: true })
        }
    }, [isAuthenticated, navigate, success])

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setSuccess('')

        const trimmedName = fullName.trim()
        const trimmedEmail = email.trim()

        if (trimmedName.length < 2) {
            setError('Full name must be at least 2 characters.')
            return
        }
        if (!trimmedEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
            setError('Please enter a valid email address.')
            return
        }
        if (password.length < 6) {
            setError('Password must be at least 6 characters.')
            return
        }
        if (password !== confirmPassword) {
            setError('Passwords do not match.')
            return
        }

        setLoading(true)
        try {
            await register({
                fullName: trimmedName,
                email: trimmedEmail,
                password,
                confirmPassword,
            })
            setSuccess('Account created! Redirecting to your workspace...')
            const pending = sessionStorage.getItem('rag_pending_question')
            const target = pending ? `/chat?q=${encodeURIComponent(pending)}` : '/dashboard'
            setTimeout(() => navigate(target, { replace: true }), 400)
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to create account.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col justify-center items-center px-4 py-10">
            <Link
                to="/"
                className="flex items-center gap-2.5 font-bold text-xl tracking-tight mb-8 hover:opacity-80 transition-opacity cursor-pointer"
            >
                <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
                    <Sparkles size={18} />
                </div>
                RAG Assistant
            </Link>

            <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-8 shadow-sm space-y-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
                    <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
                        Set up your private Personal RAG Assistant workspace.
                    </p>
                </div>

                {error && (
                    <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
                        <AlertCircle size={15} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {success && (
                    <div role="status" className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 size={15} className="shrink-0" />
                        <span>{success}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <div>
                        <label htmlFor="reg-name" className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1.5">
                            Full name
                        </label>
                        <div className="relative">
                            <User size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                id="reg-name"
                                type="text"
                                autoComplete="name"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Alex Johnson"
                                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reg-email" className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1.5">
                            Email address
                        </label>
                        <div className="relative">
                            <Mail size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                id="reg-email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="alex@example.com"
                                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reg-password" className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1.5">
                            Password (min 6 characters)
                        </label>
                        <div className="relative">
                            <Lock size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                id="reg-password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full pl-9 pr-10 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 p-0.5"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1.5">
                            Confirm password
                        </label>
                        <div className="relative">
                            <Lock size={16} className="absolute left-3 top-2.5 text-slate-400" />
                            <input
                                id="reg-confirm"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={16} className="animate-spin" /> Creating account...
                            </>
                        ) : (
                            <>
                                Sign up <ArrowRight size={16} />
                            </>
                        )}
                    </button>
                </form>

                <p className="text-xs text-center text-slate-500 dark:text-zinc-400">
                    Already have an account?{' '}
                    <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                        Log in
                    </Link>
                </p>
            </div>
        </div>
    )
}
