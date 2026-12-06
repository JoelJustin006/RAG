import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Sparkles, ArrowRight, Lock, Mail, AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import GlassCard from '../components/ui/GlassCard'
import ThemeSwitcher from '../components/ui/ThemeSwitcher'
import { Button } from '../components/ui/button'

export default function Login() {
    const navigate = useNavigate()
    const location = useLocation()
    const { login, isAuthenticated } = useAuth()

    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [rememberMe, setRememberMe] = useState(true)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const redirectTo = location.state?.from || '/dashboard'

    useEffect(() => {
        if (isAuthenticated) {
            navigate(redirectTo, { replace: true })
        }
    }, [isAuthenticated, navigate, redirectTo])

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')

        const trimmedEmail = email.trim()
        if (!trimmedEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
            setError('Please enter a valid email address.')
            return
        }
        if (!password) {
            setError('Please enter your password.')
            return
        }

        setLoading(true)
        try {
            await login({ email: trimmedEmail, password, rememberMe })
            navigate(redirectTo, { replace: true })
        } catch (err) {
            setError(err.response?.data?.error || 'Invalid email or password.')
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
                        <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
                        <p className="text-sm text-[var(--text-secondary)] mt-1">
                            Sign in to your local AI knowledge workspace.
                        </p>
                    </div>

                    {error && (
                        <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
                            <AlertCircle size={15} className="shrink-0" /> {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Email Address</label>
                            <div className="relative">
                                <Mail size={16} className="absolute left-3 top-2.5 text-[var(--text-muted)]" />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    className="aurora-input w-full pl-9 pr-3 py-2 text-sm rounded-xl"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Password</label>
                            <div className="relative">
                                <Lock size={16} className="absolute left-3 top-2.5 text-[var(--text-muted)]" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    autoComplete="current-password"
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

                        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={rememberMe}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="rounded border-[var(--border-subtle)] accent-[var(--accent-primary)]"
                            />
                            Remember me for 7 days
                        </label>

                        <Button type="submit" variant="aurora" size="lg" disabled={loading} className="w-full">
                            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                            {loading ? 'Signing in...' : 'Sign in'}
                            {!loading && <ArrowRight size={16} />}
                        </Button>
                    </form>

                    <p className="text-xs text-center text-[var(--text-secondary)]">
                        New to RAG Assistant?{' '}
                        <Link to="/register" className="text-[var(--accent-primary)] font-semibold hover:underline">
                            Create an account
                        </Link>
                    </p>
                </GlassCard>
            </div>
        </div>
    )
}
