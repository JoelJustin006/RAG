import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import {
    ArrowRight, Lock, Mail, User,
    AlertCircle, CheckCircle2, Eye, EyeOff, Loader2
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import AuthLayout from '../components/auth/AuthLayout'
import GlassCard from '../components/ui/GlassCard'
import { Button } from '../components/ui/button'

const REGISTER_STEPS = [
    '01 — Create your account',
    '02 — Build your knowledge space',
    '03 — Start exploring with AI',
]

export default function Register() {
    const navigate = useNavigate()
    const { register, isAuthenticated } = useAuth()
    const prefersReduced = useReducedMotion()

    const [firstName, setFirstName] = useState('')
    const [lastName, setLastName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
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

        const trimmedFirst = firstName.trim()
        const trimmedLast = lastName.trim()
        const fullName = `${trimmedFirst} ${trimmedLast}`.trim()
        const trimmedEmail = email.trim()

        if (!trimmedFirst || fullName.length < 2) {
            setError('Please enter your first and last name (at least 2 characters).')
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
                fullName,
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
        <AuthLayout
            heading="Build Your Knowledge Space."
            description="Bring your documents together, discover connections and unlock intelligent answers with your personal AI assistant."
            steps={REGISTER_STEPS}
        >
            <GlassCard variant="elevated" className="w-full p-7 sm:p-8 space-y-5 rounded-2xl">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Create Your Account</h2>
                    <p className="text-sm text-[var(--text-secondary)] mt-1">
                        Start building your personal AI knowledge workspace.
                    </p>
                </div>

                <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-[var(--border-subtle)]" />
                    <span className="mx-3 shrink-0 text-[10px] font-semibold tracking-widest uppercase text-[var(--text-muted)]">
                        OR SIGN UP WITH EMAIL
                    </span>
                    <div className="flex-grow border-t border-[var(--border-subtle)]" />
                </div>

                <AnimatePresence mode="wait">
                    {error && (
                        <motion.div
                            key="reg-error"
                            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                            className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2"
                        >
                            <AlertCircle size={15} className="shrink-0" /> {error}
                        </motion.div>
                    )}

                    {success && (
                        <motion.div
                            key="reg-success"
                            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
                        >
                            <CheckCircle2 size={15} className="shrink-0" /> {success}
                        </motion.div>
                    )}
                </AnimatePresence>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                            <label htmlFor="reg-first-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                                First Name
                            </label>
                            <div className="relative">
                                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                                <input
                                    id="reg-first-name"
                                    type="text"
                                    value={firstName}
                                    onChange={(e) => setFirstName(e.target.value)}
                                    placeholder="Alex"
                                    autoComplete="given-name"
                                    className="aurora-input w-full pl-9 pr-3 py-2.5 text-sm rounded-xl"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="reg-last-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                                Last Name
                            </label>
                            <input
                                id="reg-last-name"
                                type="text"
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                                placeholder="Morgan"
                                autoComplete="family-name"
                                className="aurora-input w-full px-3.5 py-2.5 text-sm rounded-xl"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reg-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                            Email Address
                        </label>
                        <div className="relative">
                            <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                            <input
                                id="reg-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="alex@example.com"
                                autoComplete="email"
                                className="aurora-input w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reg-password" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                            Password (min 6 characters)
                        </label>
                        <div className="relative">
                            <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                            <input
                                id="reg-password"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                autoComplete="new-password"
                                className="aurora-input w-full pl-10 pr-10 py-2.5 text-sm rounded-xl"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reg-confirm-password" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                            Confirm Password
                        </label>
                        <div className="relative">
                            <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                            <input
                                id="reg-confirm-password"
                                type={showConfirmPassword ? 'text' : 'password'}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="••••••••"
                                autoComplete="new-password"
                                className="aurora-input w-full pl-10 pr-10 py-2.5 text-sm rounded-xl"
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirmPassword((v) => !v)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            >
                                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    <motion.div
                        whileHover={prefersReduced ? undefined : { scale: 1.01 }}
                        whileTap={prefersReduced ? undefined : { scale: 0.99 }}
                    >
                        <Button type="submit" variant="aurora" size="lg" disabled={loading} className="w-full">
                            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                            {loading ? 'Creating Account...' : 'Create Account'}
                            {!loading && <ArrowRight size={16} />}
                        </Button>
                    </motion.div>
                </form>

                <p className="text-xs text-center text-[var(--text-secondary)]">
                    Already have an account?{' '}
                    <Link to="/login" className="text-[var(--accent-primary)] font-semibold hover:underline">
                        Sign in
                    </Link>
                </p>
            </GlassCard>
        </AuthLayout>
    )
}
