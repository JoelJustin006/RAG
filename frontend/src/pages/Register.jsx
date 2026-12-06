import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
    Sparkles, ArrowRight, Lock, Mail, User,
    AlertCircle, CheckCircle2, Eye, EyeOff, Loader2
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import GlassCard from '../components/ui/GlassCard'
import ThemeSwitcher from '../components/ui/ThemeSwitcher'
import { Button } from '../components/ui/button'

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
        <div className="relative min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col justify-center items-center px-4 py-10 overflow-hidden">
            <div className="pointer-events-none fixed inset-0 aurora-gradient-bg animate-aurora-slow" />

            <div className="fixed top-5 right-5 z-20">
                <ThemeSwitcher compact />
            </div>

            <div className="relative z-10 w-full max-w-md flex flex-col items-center motion-cinematic-enter">
                <Link
                    to="/"
                    className="flex items-center gap-2.5 font-bold text-xl tracking-tight mb-7 hover:opacity-85 transition-opacity cursor-pointer"
                >
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#695CE7] via-[#648CFF] to-[#42D6E8] flex items-center justify-center text-white shadow-[0_4px_18px_-2px_rgba(139,124,255,0.5)]">
                        <Sparkles size={18} />
                    </div>
                    RAG Assistant
                </Link>

                <GlassCard variant="elevated" className="w-full p-8 space-y-6">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                            Set up your private Personal RAG Assistant workspace.
                        </p>
                    </div>

                    {error && (
                        <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
                            <AlertCircle size={15} className="shrink-0" /> {error}
                        </div>
                    )}

                    {success && (
                        <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                            <CheckCircle2 size={15} className="shrink-0" /> {success}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Full Name</label>
                            <div className="relative">
                                <User size={16} className="absolute left-3 top-2.5 text-[var(--text-muted)]" />
                                <input
                                    type="text"
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    placeholder="Alex Morgan"
                                    autoComplete="name"
                                    className="aurora-input w-full pl-9 pr-3 py-2 text-sm rounded-xl"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Email Address</label>
                            <div className="relative">
                                <Mail size={16} className="absolute left-3 top-2.5 text-[var(--text-muted)]" />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="alex@example.com"
                                    autoComplete="email"
                                    className="aurora-input w-full pl-9 pr-3 py-2 text-sm rounded-xl"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Password (min 6 characters)</label>
                            <div className="relative">
                                <Lock size={16} className="absolute left-3 top-2.5 text-[var(--text-muted)]" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    autoComplete="new-password"
                                    className="aurora-input w-full pl-9 pr-10 py-2 text-sm rounded-xl"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-2.5 top-2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Confirm Password</label>
                            <div className="relative">
                                <Lock size={16} className="absolute left-3 top-2.5 text-[var(--text-muted)]" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="••••••••"
                                    autoComplete="new-password"
                                    className="aurora-input w-full pl-9 pr-3 py-2 text-sm rounded-xl"
                                />
                            </div>
                        </div>

                        <Button type="submit" variant="aurora" size="lg" disabled={loading} className="w-full">
                            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                            {loading ? 'Creating account...' : 'Sign up'}
                            {!loading && <ArrowRight size={16} />}
                        </Button>
                    </form>

                    <p className="text-xs text-center text-[var(--text-secondary)]">
                        Already have an account?{' '}
                        <Link to="/login" className="text-[var(--accent-primary)] font-semibold hover:underline">
                            Log in
                        </Link>
                    </p>
                </GlassCard>
            </div>
        </div>
    )
}
