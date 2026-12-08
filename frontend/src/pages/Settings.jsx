import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    User, Palette, Cpu, Sliders, Server, Sun, Moon, Monitor,
    RefreshCw, Save, Terminal, HardDrive, Eye, EyeOff,
    Trash2, AlertTriangle, Pencil, X
} from 'lucide-react'
import {
    getSettings, updateSettings, updateAccount, changePassword, deleteAccount,
    testOllamaConnection, getHealth, getDbHealth
} from '../services/api'
import { useAuth } from '../context/AuthContext'
import { applyTheme } from '../lib/theme'
import GlassCard from '../components/ui/GlassCard'
import StatusBadge from '../components/ui/StatusBadge'
import { Button } from '../components/ui/button'
import { useToast } from '../components/ui/Toast'
import { CardSkeleton } from '../components/ui/Skeleton'

const SECTIONS = [
    { id: 'account', label: 'Account', icon: User },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'ollama', label: 'AI Provider', icon: Cpu },
    { id: 'rag', label: 'RAG', icon: Sliders },
    { id: 'application', label: 'Application', icon: Server },
]

export default function Settings() {
    const navigate = useNavigate()
    const { updateUser, clearSession } = useAuth()
    const { notify } = useToast()
    const [activeSection, setActiveSection] = useState('account')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    const [fullName, setFullName] = useState('')
    const [email, setEmail] = useState('')
    const [savedFullName, setSavedFullName] = useState('')
    const [savedEmail, setSavedEmail] = useState('')
    const [editingAccount, setEditingAccount] = useState(false)
    const [accountStatus, setAccountStatus] = useState('Active')
    const [hasPassword, setHasPassword] = useState(false)
    const [accountCreatedAt, setAccountCreatedAt] = useState(null)

    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmNewPassword, setConfirmNewPassword] = useState('')
    const [showCurrentPw, setShowCurrentPw] = useState(false)
    const [showNewPw, setShowNewPw] = useState(false)
    const [showConfirmPw, setShowConfirmPw] = useState(false)

    const [deleteModalOpen, setDeleteModalOpen] = useState(false)
    const [deletePassword, setDeletePassword] = useState('')
    const [deleteConfirmation, setDeleteConfirmation] = useState('')
    const [showDeletePw, setShowDeletePw] = useState(false)
    const [deletingAccount, setDeletingAccount] = useState(false)
    const [deleteError, setDeleteError] = useState('')

    const [theme, setTheme] = useState('system')

    const [llmProvider, setLlmProvider] = useState('ollama')
    const [embeddingProvider, setEmbeddingProvider] = useState('ollama')
    const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434')
    const [generationModel, setGenerationModel] = useState('llama3.2:3b')
    const [embeddingModel, setEmbeddingModel] = useState('nomic-embed-text')
    const [models, setModels] = useState([])
    const [ollamaStatus, setOllamaStatus] = useState(null)
    const [testingOllama, setTestingOllama] = useState(false)
    const [embeddingWarning, setEmbeddingWarning] = useState('')

    const [chunkSize, setChunkSize] = useState(600)
    const [chunkOverlap, setChunkOverlap] = useState(100)
    const [topK, setTopK] = useState(3)
    const [similarityThreshold, setSimilarityThreshold] = useState(0.45)
    const [numCtx, setNumCtx] = useState(4096)
    const [maxTokens, setMaxTokens] = useState(512)
    const [temperature, setTemperature] = useState(0.3)

    const [appInfo, setAppInfo] = useState(null)
    const [backendHealth, setBackendHealth] = useState(null)
    const [dbHealth, setDbHealth] = useState(null)

    const runOllamaTest = async (urlOverride = ollamaUrl, silent = false) => {
        setTestingOllama(true)
        try {
            const res = await testOllamaConnection(urlOverride)
            setOllamaStatus(res)
            setModels(res.models || [])
            if (!silent) notify(res.detail, 'success')
        } catch (err) {
            const detail = err.response?.data?.detail || 'Ollama connection failed.'
            setOllamaStatus({ status: 'error', detail })
            setModels([])
            if (!silent) notify(detail, 'error')
        } finally {
            setTestingOllama(false)
        }
    }

    useEffect(() => {
        const loadAll = async () => {
            setLoading(true)
            try {
                const data = await getSettings()
                const resolvedName = data.account.full_name || data.account.username || ''
                const resolvedEmail = data.account.email || ''
                setFullName(resolvedName)
                setEmail(resolvedEmail)
                setSavedFullName(resolvedName)
                setSavedEmail(resolvedEmail)
                setAccountStatus(data.account.status || 'Active')
                setHasPassword(data.account.has_password)
                setAccountCreatedAt(data.account.created_at)

                setTheme(data.appearance.theme)
                applyTheme(data.appearance.theme)

                setLlmProvider((data.providers?.llm_provider || 'ollama').toLowerCase())
                setEmbeddingProvider((data.providers?.embedding_provider || 'ollama').toLowerCase())
                setOllamaUrl(data.ollama.ollama_url)
                setGenerationModel(data.ollama.generation_model)
                setEmbeddingModel(data.ollama.embedding_model)

                setChunkSize(data.rag.chunk_size)
                setChunkOverlap(data.rag.chunk_overlap)
                setTopK(data.rag.retrieval_top_k)
                setSimilarityThreshold(data.rag.similarity_threshold)
                setNumCtx(data.rag.context_num_ctx)
                setMaxTokens(data.rag.max_output_tokens)
                setTemperature(data.rag.temperature)

                setAppInfo(data.application)

                runOllamaTest(data.ollama.ollama_url, true)
                getHealth().then(setBackendHealth).catch(() => setBackendHealth({ status: 'error' }))
                getDbHealth().then(setDbHealth).catch(() => setDbHealth({ status: 'error' }))
            } catch {
                notify('Failed to load settings.', 'error')
            } finally {
                setLoading(false)
            }
        }
        loadAll()
    }, [])

    const handleSaveAccount = async (e) => {
        e.preventDefault()
        const trimmedName = fullName.trim()
        const trimmedEmail = email.trim().toLowerCase()
        if (trimmedName.length < 2) {
            notify('Full name must be at least 2 characters.', 'error')
            return
        }
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
            notify('Please enter a valid email address.', 'error')
            return
        }
        setSaving(true)
        try {
            const updated = await updateAccount({ full_name: trimmedName, email: trimmedEmail })
            const nextName = updated.full_name || updated.username || trimmedName
            const nextEmail = updated.email || trimmedEmail
            setFullName(nextName)
            setEmail(nextEmail)
            setSavedFullName(nextName)
            setSavedEmail(nextEmail)
            setEditingAccount(false)
            updateUser({ full_name: nextName, email: nextEmail })
            notify('Account details updated.', 'success')
        } catch (err) {
            notify(err.response?.data?.error || 'Failed to update account.', 'error')
        } finally {
            setSaving(false)
        }
    }

    const handleCancelEditAccount = () => {
        setFullName(savedFullName)
        setEmail(savedEmail)
        setEditingAccount(false)
    }

    const handleChangePassword = async (e) => {
        e.preventDefault()
        if (newPassword.length < 6) {
            notify('New password must be at least 6 characters.', 'error')
            return
        }
        if (newPassword !== confirmNewPassword) {
            notify('New passwords do not match.', 'error')
            return
        }
        setSaving(true)
        try {
            await changePassword({
                current_password: currentPassword,
                new_password: newPassword,
                confirm_new_password: confirmNewPassword,
            })
            setCurrentPassword('')
            setNewPassword('')
            setConfirmNewPassword('')
            setHasPassword(true)
            notify('Password updated successfully.', 'success')
        } catch (err) {
            notify(err.response?.data?.error || 'Failed to update password.', 'error')
        } finally {
            setSaving(false)
        }
    }

    const handleOpenDeleteModal = () => {
        setDeletePassword('')
        setDeleteConfirmation('')
        setDeleteError('')
        setShowDeletePw(false)
        setDeleteModalOpen(true)
    }

    const handleDeleteAccount = async (e) => {
        e.preventDefault()
        if (deletingAccount) return
        setDeleteError('')
        if (deleteConfirmation.trim() !== 'DELETE') {
            setDeleteError('Please type DELETE exactly to confirm.')
            return
        }
        if (!deletePassword) {
            setDeleteError('Please enter your current password to verify.')
            return
        }
        setDeletingAccount(true)
        try {
            await deleteAccount({
                current_password: deletePassword,
                confirmation: deleteConfirmation.trim(),
            })
            setDeleteModalOpen(false)
            clearSession()
            notify('Your account has been permanently deleted.', 'info')
            navigate('/', { replace: true })
        } catch (err) {
            if (!err.response) {
                setDeleteError('Unable to reach the server. Please try again.')
            } else if (err.response.status === 405) {
                setDeleteError('Account deletion endpoint is unavailable on the running server. Please restart the backend.')
            } else if (err.response.status === 401 && err.response.data?.error !== 'Current password is incorrect.') {
                setDeleteError('Your session has expired. Please sign in again.')
            } else if (err.response.status >= 500) {
                setDeleteError(err.response.data?.error || 'Account deletion could not be completed. Your account has not been deleted.')
            } else {
                setDeleteError(err.response.data?.error || 'Failed to delete account.')
            }
        } finally {
            setDeletingAccount(false)
        }
    }

    const handleThemeChange = async (nextTheme) => {
        setTheme(nextTheme)
        applyTheme(nextTheme)
        try {
            await updateSettings({ appearance: { theme: nextTheme } })
            notify(`Theme set to ${nextTheme}.`, 'success')
        } catch {
            notify('Failed to persist theme setting.', 'error')
        }
    }

    const handleSaveOllama = async (e) => {
        e.preventDefault()
        setSaving(true)
        setEmbeddingWarning('')
        try {
            const res = await updateSettings({
                ollama: { ollama_url: ollamaUrl, generation_model: generationModel, embedding_model: embeddingModel },
            })
            if (res.warning) setEmbeddingWarning(res.warning)
            notify('Ollama settings saved.', 'success')
        } catch (err) {
            notify(err.response?.data?.error || 'Failed to save Ollama settings.', 'error')
        } finally {
            setSaving(false)
        }
    }

    const handleSaveRag = async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
            const res = await updateSettings({
                rag: {
                    chunk_size: Number(chunkSize),
                    chunk_overlap: Number(chunkOverlap),
                    retrieval_top_k: Number(topK),
                    similarity_threshold: Number(similarityThreshold),
                    context_num_ctx: Number(numCtx),
                    max_output_tokens: Number(maxTokens),
                    temperature: Number(temperature),
                },
            })
            setChunkSize(res.rag.chunk_size)
            setChunkOverlap(res.rag.chunk_overlap)
            notify('RAG settings saved.', 'success')
        } catch (err) {
            notify(err.response?.data?.error || 'Failed to save RAG settings.', 'error')
        } finally {
            setSaving(false)
        }
    }

    const formatBytes = (bytes) => {
        if (!bytes) return '0 B'
        const k = 1024, sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    const isGeminiLlm = llmProvider === 'gemini'
    const isGeminiEmbed = embeddingProvider === 'gemini'
    const pulledNames = new Set(models.map(m => m.name))
    const isGenAvailable = isGeminiLlm
        ? (ollamaStatus?.status === 'ok' && (pulledNames.size === 0 || pulledNames.has(generationModel)))
        : (pulledNames.has(generationModel) || pulledNames.has(`${generationModel}:latest`))
    const isEmbedAvailable = isGeminiEmbed
        ? (isGeminiLlm ? (ollamaStatus?.status === 'ok' && (pulledNames.size === 0 || pulledNames.has(embeddingModel))) : true)
        : (pulledNames.has(embeddingModel) || pulledNames.has(`${embeddingModel}:latest`))

    if (loading) {
        return (
            <div className="max-w-5xl mx-auto space-y-4">
                <CardSkeleton lines={4} />
                <CardSkeleton lines={4} />
            </div>
        )
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 motion-cinematic-enter">
            <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
                <p className="text-[var(--text-secondary)] mt-1 text-sm">
                    Manage your account, appearance, local Ollama models, RAG parameters, and application status.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-3 space-y-1">
                    {SECTIONS.map(sec => {
                        const Icon = sec.icon
                        const active = activeSection === sec.id
                        return (
                            <button
                                key={sec.id}
                                onClick={() => setActiveSection(sec.id)}
                                className={`motion-minimal-row w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium border cursor-pointer ${active
                                        ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] border-[var(--accent-primary)]/30'
                                        : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]/70 hover:text-[var(--text-primary)]'
                                    }`}
                            >
                                <Icon size={17} /> {sec.label}
                            </button>
                        )
                    })}
                </div>

                <div className="md:col-span-9 space-y-6">
                    {activeSection === 'account' && (
                        <>
                            <GlassCard className="p-6 space-y-5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-lg font-semibold">Account Information</h2>
                                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                                            View and manage your profile details stored in PostgreSQL.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <StatusBadge tone="ok">{accountStatus}</StatusBadge>
                                        {!editingAccount && (
                                            <Button
                                                type="button"
                                                variant="glass"
                                                size="sm"
                                                onClick={() => setEditingAccount(true)}
                                            >
                                                <Pencil size={13} /> Edit Account
                                            </Button>
                                        )}
                                    </div>
                                </div>

                                {editingAccount ? (
                                    <form onSubmit={handleSaveAccount} className="space-y-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Full Name</label>
                                                <input
                                                    type="text"
                                                    value={fullName}
                                                    onChange={(e) => setFullName(e.target.value)}
                                                    minLength={2}
                                                    required
                                                    className="aurora-input w-full px-3.5 py-2 text-sm"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Email Address</label>
                                                <input
                                                    type="email"
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    required
                                                    className="aurora-input w-full px-3.5 py-2 text-sm"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            <Button type="submit" variant="aurora" disabled={saving}>
                                                <Save size={15} /> {saving ? 'Saving...' : 'Save Changes'}
                                            </Button>
                                            <Button type="button" variant="ghost" onClick={handleCancelEditAccount} disabled={saving}>
                                                Cancel
                                            </Button>
                                        </div>
                                    </form>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                        <div className="p-3.5 rounded-2xl bg-[var(--surface-secondary)]/70 border border-[var(--border-subtle)]">
                                            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Full Name</p>
                                            <p className="font-medium mt-1 text-[var(--text-primary)]">{savedFullName || '—'}</p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-[var(--surface-secondary)]/70 border border-[var(--border-subtle)]">
                                            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Email Address</p>
                                            <p className="font-medium mt-1 text-[var(--text-primary)]">{savedEmail || '—'}</p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-[var(--surface-secondary)]/70 border border-[var(--border-subtle)]">
                                            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Account Created</p>
                                            <p className="font-medium mt-1 text-[var(--text-primary)]">
                                                {accountCreatedAt ? new Date(accountCreatedAt).toLocaleDateString() : 'Unavailable'}
                                            </p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-[var(--surface-secondary)]/70 border border-[var(--border-subtle)]">
                                            <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Password Protection</p>
                                            <p className="font-medium mt-1 text-[var(--text-primary)]">
                                                {hasPassword ? 'Configured' : 'Not set'}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </GlassCard>

                            <GlassCard className="p-6">
                                <form onSubmit={handleChangePassword} className="space-y-4">
                                    <div>
                                        <h2 className="text-lg font-semibold">Change Password</h2>
                                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                                            Verify your current password before setting a new one.
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Current Password</label>
                                            <div className="relative">
                                                <input
                                                    type={showCurrentPw ? 'text' : 'password'}
                                                    value={currentPassword}
                                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                                    required
                                                    className="aurora-input w-full pl-3.5 pr-10 py-2 text-sm"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowCurrentPw((v) => !v)}
                                                    aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                                >
                                                    {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                                                </button>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">New Password (min 6 chars)</label>
                                            <div className="relative">
                                                <input
                                                    type={showNewPw ? 'text' : 'password'}
                                                    value={newPassword}
                                                    onChange={(e) => setNewPassword(e.target.value)}
                                                    minLength={6}
                                                    required
                                                    className="aurora-input w-full pl-3.5 pr-10 py-2 text-sm"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowNewPw((v) => !v)}
                                                    aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                                >
                                                    {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                                                </button>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Confirm New Password</label>
                                            <div className="relative">
                                                <input
                                                    type={showConfirmPw ? 'text' : 'password'}
                                                    value={confirmNewPassword}
                                                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                                                    minLength={6}
                                                    required
                                                    className="aurora-input w-full pl-3.5 pr-10 py-2 text-sm"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowConfirmPw((v) => !v)}
                                                    aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                                >
                                                    {showConfirmPw ? <EyeOff size={15} /> : <Eye size={15} />}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    <Button type="submit" variant="glass" disabled={saving}>Update Password</Button>
                                </form>
                            </GlassCard>

                            <GlassCard className="p-6 border-rose-500/25">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="space-y-1">
                                        <h2 className="text-lg font-semibold text-rose-500 dark:text-rose-400 flex items-center gap-2">
                                            <AlertTriangle size={18} /> Danger Zone
                                        </h2>
                                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-xl">
                                            Permanently delete your account along with all uploaded documents, vector embeddings, collections, conversations, and settings.
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        onClick={handleOpenDeleteModal}
                                        className="shrink-0"
                                    >
                                        <Trash2 size={15} /> Delete Account
                                    </Button>
                                </div>
                            </GlassCard>
                        </>
                    )}

                    {activeSection === 'appearance' && (
                        <GlassCard className="p-6 space-y-4">
                            <div>
                                <h2 className="text-lg font-semibold">Appearance</h2>
                                <p className="text-sm text-[var(--text-secondary)]">Choose how the interface looks. Saved across sessions.</p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                {[
                                    { id: 'light', label: 'Light Mode', icon: Sun },
                                    { id: 'dark', label: 'Dark Mode', icon: Moon },
                                    { id: 'system', label: 'System Theme', icon: Monitor },
                                ].map(opt => {
                                    const Icon = opt.icon
                                    const active = theme === opt.id
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => handleThemeChange(opt.id)}
                                            className={`btn-floating p-4 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${active
                                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                                                    : 'border-[var(--border-subtle)] bg-[var(--surface-secondary)]/50 hover:border-[var(--border-hover)]'
                                                }`}
                                        >
                                            <Icon size={20} />
                                            <span className="font-medium text-sm">{opt.label}</span>
                                        </button>
                                    )
                                })}
                            </div>
                        </GlassCard>
                    )}

                    {activeSection === 'ollama' && (
                        <div className="space-y-6">
                            <GlassCard className="p-6">
                                <form onSubmit={handleSaveOllama} className="space-y-5">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h2 className="text-lg font-semibold">
                                                {isGeminiLlm ? 'Gemini Configuration' : 'Ollama Configuration'}
                                            </h2>
                                            <p className="text-sm text-[var(--text-secondary)]">
                                                {isGeminiLlm
                                                    ? 'Active LLM provider is Gemini. Local Ollama is not required in this environment.'
                                                    : 'Configure local Ollama server URL and active models.'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {isGeminiLlm && (
                                                <StatusBadge tone="ai" dot={false}>
                                                    Ollama: Local-only / Not required
                                                </StatusBadge>
                                            )}
                                            <StatusBadge tone={ollamaStatus?.status === 'ok' ? 'ok' : 'error'}>
                                                {ollamaStatus?.status === 'ok' ? 'Connected' : 'Offline'}
                                            </StatusBadge>
                                        </div>
                                    </div>

                                    {!isGeminiLlm ? (
                                        <div>
                                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Ollama Server URL</label>
                                            <div className="flex gap-2">
                                                <input type="url" value={ollamaUrl} onChange={(e) => setOllamaUrl(e.target.value)} className="aurora-input flex-1 px-3 py-2 text-sm rounded-xl" />
                                                <Button type="button" variant="glass" size="sm" onClick={() => runOllamaTest(ollamaUrl, false)} disabled={testingOllama}>
                                                    <RefreshCw size={14} className={testingOllama ? 'animate-spin' : ''} /> Test & Refresh
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--surface-secondary)] text-xs">
                                            <span className="text-[var(--text-secondary)]">
                                                Cloud provider: <strong className="text-[var(--text-primary)]">Gemini</strong>
                                            </span>
                                            <Button type="button" variant="glass" size="sm" onClick={() => runOllamaTest(ollamaUrl, false)} disabled={testingOllama}>
                                                <RefreshCw size={14} className={testingOllama ? 'animate-spin' : ''} /> Refresh Status
                                            </Button>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <div className="flex items-center justify-between mb-1">
                                                <label className="text-xs font-medium text-[var(--text-secondary)]">
                                                    Generation Model ({isGeminiLlm ? 'Gemini' : 'Ollama'})
                                                </label>
                                                <span className={`text-[11px] ${isGenAvailable ? 'text-emerald-500' : 'text-amber-500'}`}>
                                                    {isGenAvailable ? 'Available' : (isGeminiLlm ? 'Unavailable' : 'Not pulled')}
                                                </span>
                                            </div>
                                            {isGeminiLlm ? (
                                                <div className="aurora-input w-full px-3 py-2 text-sm rounded-xl bg-[var(--surface-secondary)]/60">
                                                    {generationModel}
                                                </div>
                                            ) : (
                                                <select value={generationModel} onChange={(e) => setGenerationModel(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                                                    {!models.some(m => m.name === generationModel) && (
                                                        <option value={generationModel}>{generationModel}</option>
                                                    )}
                                                    {models.filter(m => !m.name.includes('embed')).map(m => (
                                                        <option key={m.name} value={m.name}>{m.name} ({(m.size / 1e9).toFixed(1)} GB)</option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>

                                        <div>
                                            <div className="flex items-center justify-between mb-1">
                                                <label className="text-xs font-medium text-[var(--text-secondary)]">
                                                    Embedding Model ({isGeminiEmbed ? 'Gemini' : 'Ollama'})
                                                </label>
                                                <span className={`text-[11px] ${isEmbedAvailable ? 'text-emerald-500' : 'text-amber-500'}`}>
                                                    {isEmbedAvailable ? 'Available' : (isGeminiEmbed ? 'Unavailable' : 'Not pulled')}
                                                </span>
                                            </div>
                                            {isGeminiEmbed ? (
                                                <div className="aurora-input w-full px-3 py-2 text-sm rounded-xl bg-[var(--surface-secondary)]/60">
                                                    {embeddingModel} (768 dims)
                                                </div>
                                            ) : (
                                                <select value={embeddingModel} onChange={(e) => setEmbeddingModel(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl">
                                                    <option value="nomic-embed-text">nomic-embed-text (768 dims)</option>
                                                    {models.filter(m => m.name.includes('embed') && !m.name.startsWith('nomic-embed-text')).map(m => (
                                                        <option key={m.name} value={m.name}>{m.name}</option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                    </div>

                                    {embeddingWarning && (
                                        <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300">
                                            {embeddingWarning}
                                        </div>
                                    )}

                                    {!isGeminiLlm && (
                                        <Button type="submit" variant="aurora" disabled={saving}>
                                            <Save size={15} /> Save Ollama Settings
                                        </Button>
                                    )}
                                </form>
                            </GlassCard>

                            {!isGeminiLlm && (
                                <GlassCard className="p-6 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="font-semibold text-sm">Available Local Models ({models.length})</h3>
                                        <button onClick={() => runOllamaTest(ollamaUrl, false)} disabled={testingOllama} className="text-xs text-[var(--accent-primary)] hover:underline flex items-center gap-1 cursor-pointer">
                                            <RefreshCw size={12} className={testingOllama ? 'animate-spin' : ''} /> Refresh Model List
                                        </button>
                                    </div>
                                    <div className="space-y-2">
                                        {models.length === 0 ? (
                                            <p className="text-xs text-[var(--text-muted)]">No models detected at {ollamaUrl}.</p>
                                        ) : (
                                            models.map(m => (
                                                <div key={m.name} className="flex justify-between items-center text-xs p-2.5 bg-[var(--surface-secondary)] rounded-xl">
                                                    <span className="font-medium">{m.name}</span>
                                                    <span className="text-[var(--text-muted)]">{(m.size / 1e9).toFixed(2)} GB</span>
                                                </div>
                                            ))
                                        )}
                                    </div>

                                    <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
                                        <h4 className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1.5 uppercase tracking-wide">
                                            <Terminal size={13} /> Model Setup Instructions
                                        </h4>
                                        <pre className="text-xs p-3.5 rounded-2xl bg-[#09090B] text-zinc-100 border border-white/10 overflow-x-auto">
                                            {`ollama serve
ollama pull llama3.2:3b
ollama pull nomic-embed-text`}
                                        </pre>
                                    </div>
                                </GlassCard>
                            )}
                        </div>
                    )}

                    {activeSection === 'rag' && (
                        <GlassCard className="p-6">
                            <form onSubmit={handleSaveRag} className="space-y-5">
                                <div>
                                    <h2 className="text-lg font-semibold">RAG & Retrieval Configuration</h2>
                                    <p className="text-sm text-[var(--text-secondary)]">Tune chunking, pgvector retrieval, and LLM context limits.</p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Chunk Size (words)</label>
                                        <input type="number" min="100" max="2000" value={chunkSize} onChange={(e) => setChunkSize(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Chunk Overlap (words)</label>
                                        <input type="number" min="0" max="500" value={chunkOverlap} onChange={(e) => setChunkOverlap(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Retrieval Top-K</label>
                                        <input type="number" min="1" max="20" value={topK} onChange={(e) => setTopK(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Similarity Threshold (0.0 – 1.0)</label>
                                        <input type="number" step="0.05" min="0" max="1" value={similarityThreshold} onChange={(e) => setSimilarityThreshold(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Context Window (num_ctx)</label>
                                        <input type="number" step="512" min="1024" max="16384" value={numCtx} onChange={(e) => setNumCtx(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Max Output Tokens</label>
                                        <input type="number" min="64" max="2048" value={maxTokens} onChange={(e) => setMaxTokens(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Temperature (0.0 – 1.5)</label>
                                        <input type="number" step="0.1" min="0" max="1.5" value={temperature} onChange={(e) => setTemperature(e.target.value)} className="aurora-input w-full px-3 py-2 text-sm rounded-xl" />
                                    </div>
                                </div>
                                <Button type="submit" variant="aurora" disabled={saving}>
                                    <Save size={15} /> Save RAG Settings
                                </Button>
                            </form>
                        </GlassCard>
                    )}

                    {activeSection === 'application' && appInfo && (
                        <div className="space-y-6">
                            <GlassCard className="p-6 space-y-4">
                                <h2 className="text-lg font-semibold">Application Limits & Formats</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                    <div className="p-4 rounded-xl bg-[var(--surface-secondary)]">
                                        <p className="text-xs text-[var(--text-muted)]">Maximum Upload Size</p>
                                        <p className="font-semibold text-base mt-1">{appInfo.max_upload_mb} MB per file</p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-[var(--surface-secondary)]">
                                        <p className="text-xs text-[var(--text-muted)]">Supported Formats</p>
                                        <div className="flex gap-1.5 mt-1.5">
                                            {appInfo.supported_formats.map(f => (
                                                <StatusBadge key={f} tone="ai" dot={false} className="uppercase">{f}</StatusBadge>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </GlassCard>

                            <GlassCard className="p-6 space-y-4">
                                <h2 className="text-lg font-semibold flex items-center gap-2">
                                    <HardDrive size={18} className="text-[var(--accent-cyan)]" /> Storage Information
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                                    <div className="p-4 rounded-xl bg-[var(--surface-secondary)]">
                                        <p className="text-xs text-[var(--text-muted)]">Uploaded Documents</p>
                                        <p className="font-semibold text-lg mt-1">{appInfo.storage.document_count}</p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-[var(--surface-secondary)]">
                                        <p className="text-xs text-[var(--text-muted)]">Indexed Vector Chunks</p>
                                        <p className="font-semibold text-lg mt-1">{appInfo.storage.chunk_count}</p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-[var(--surface-secondary)]">
                                        <p className="text-xs text-[var(--text-muted)]">Total File Storage</p>
                                        <p className="font-semibold text-lg mt-1">{formatBytes(appInfo.storage.total_file_bytes)}</p>
                                    </div>
                                </div>
                            </GlassCard>

                            <GlassCard className="p-6 space-y-3">
                                <h2 className="text-lg font-semibold">Application Health</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--surface-secondary)]">
                                        <span>Backend API</span>
                                        <StatusBadge tone={backendHealth?.status === 'ok' ? 'ok' : 'error'}>
                                            {backendHealth?.status === 'ok' ? 'Healthy' : 'Error'}
                                        </StatusBadge>
                                    </div>
                                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--surface-secondary)]">
                                        <span>PostgreSQL + pgvector</span>
                                        <StatusBadge tone={dbHealth?.status === 'ok' ? 'ok' : 'error'}>
                                            {dbHealth?.status === 'ok' ? 'Healthy' : 'Error'}
                                        </StatusBadge>
                                    </div>
                                </div>
                            </GlassCard>
                        </div>
                    )}
                </div>
            </div>

            {deleteModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                    <GlassCard variant="elevated" className="w-full max-w-md p-6 space-y-5 border-rose-500/30 motion-cinematic-enter">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 shrink-0">
                                    <AlertTriangle size={20} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">Delete your account?</h3>
                                    <p className="text-xs text-rose-500 dark:text-rose-400 font-medium">Permanent &amp; irreversible action</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDeleteModalOpen(false)}
                                disabled={deletingAccount}
                                aria-label="Close modal"
                                className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)] cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                            Deleting your account may permanently remove your account information, documents, collections, conversations, embeddings and associated personal data. This action may not be reversible.
                        </p>

                        <form onSubmit={handleDeleteAccount} className="space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                                    Type <span className="font-mono font-semibold text-[var(--text-primary)]">DELETE</span> to confirm
                                </label>
                                <input
                                    type="text"
                                    value={deleteConfirmation}
                                    onChange={(e) => setDeleteConfirmation(e.target.value)}
                                    placeholder="DELETE"
                                    required
                                    className="aurora-input w-full px-3.5 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                                    Current Password
                                </label>
                                <div className="relative">
                                    <input
                                        type={showDeletePw ? 'text' : 'password'}
                                        value={deletePassword}
                                        onChange={(e) => setDeletePassword(e.target.value)}
                                        placeholder="Enter your password"
                                        required
                                        className="aurora-input w-full pl-3.5 pr-10 py-2 text-sm"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowDeletePw((v) => !v)}
                                        aria-label={showDeletePw ? 'Hide password' : 'Show password'}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                    >
                                        {showDeletePw ? <EyeOff size={15} /> : <Eye size={15} />}
                                    </button>
                                </div>
                            </div>

                            {deleteError && (
                                <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/25 text-xs text-rose-500 dark:text-rose-300">
                                    {deleteError}
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-2.5 pt-1">
                                <Button
                                    type="button"
                                    variant="glass"
                                    onClick={() => setDeleteModalOpen(false)}
                                    disabled={deletingAccount}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    variant="destructive"
                                    disabled={deletingAccount || deleteConfirmation.trim() !== 'DELETE' || !deletePassword}
                                >
                                    <Trash2 size={14} /> {deletingAccount ? 'Deleting...' : 'Permanently Delete'}
                                </Button>
                            </div>
                        </form>
                    </GlassCard>
                </div>
            )}
        </div>
    )
}
