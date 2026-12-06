import { useState, useEffect } from 'react'
import {
    User, Palette, Cpu, Sliders, Server, Sun, Moon, Monitor,
    RefreshCw, CheckCircle2, AlertTriangle, Loader2, Save, Terminal, HardDrive
} from 'lucide-react'
import {
    getSettings, updateSettings, updateAccount, changePassword,
    testOllamaConnection, getHealth, getDbHealth
} from '../services/api'
import { applyTheme } from '../lib/theme'

const SECTIONS = [
    { id: 'account', label: 'Account', icon: User },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'ollama', label: 'Ollama', icon: Cpu },
    { id: 'rag', label: 'RAG', icon: Sliders },
    { id: 'application', label: 'Application', icon: Server },
]

export default function Settings() {
    const [activeSection, setActiveSection] = useState('account')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [toast, setToast] = useState(null)

    // Account state
    const [username, setUsername] = useState('')
    const [email, setEmail] = useState('')
    const [hasPassword, setHasPassword] = useState(false)
    const [accountCreatedAt, setAccountCreatedAt] = useState(null)
    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')

    // Appearance state
    const [theme, setTheme] = useState('system')

    // Ollama state
    const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434')
    const [generationModel, setGenerationModel] = useState('llama3.2:3b')
    const [embeddingModel, setEmbeddingModel] = useState('nomic-embed-text')
    const [models, setModels] = useState([])
    const [ollamaStatus, setOllamaStatus] = useState(null)
    const [testingOllama, setTestingOllama] = useState(false)
    const [embeddingWarning, setEmbeddingWarning] = useState('')

    // RAG state
    const [chunkSize, setChunkSize] = useState(600)
    const [chunkOverlap, setChunkOverlap] = useState(100)
    const [topK, setTopK] = useState(3)
    const [similarityThreshold, setSimilarityThreshold] = useState(0.45)
    const [numCtx, setNumCtx] = useState(4096)
    const [maxTokens, setMaxTokens] = useState(512)
    const [temperature, setTemperature] = useState(0.3)

    // Application state
    const [appInfo, setAppInfo] = useState(null)
    const [backendHealth, setBackendHealth] = useState(null)
    const [dbHealth, setDbHealth] = useState(null)

    const notify = (type, message) => {
        setToast({ type, message })
        setTimeout(() => setToast(null), 4000)
    }

    const loadAll = async () => {
        setLoading(true)
        try {
            const data = await getSettings()
            setUsername(data.account.username)
            setEmail(data.account.email)
            setHasPassword(data.account.has_password)
            setAccountCreatedAt(data.account.created_at)

            setTheme(data.appearance.theme)
            applyTheme(data.appearance.theme)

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

            // Test Ollama + App health
            runOllamaTest(data.ollama.ollama_url, true)
            getHealth().then(setBackendHealth).catch(() => setBackendHealth({ status: 'error' }))
            getDbHealth().then(setDbHealth).catch(() => setDbHealth({ status: 'error' }))
        } catch (err) {
            notify('error', 'Failed to load settings.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadAll()
    }, [])

    const runOllamaTest = async (urlOverride = ollamaUrl, silent = false) => {
        setTestingOllama(true)
        try {
            const res = await testOllamaConnection(urlOverride)
            setOllamaStatus(res)
            setModels(res.models || [])
            if (!silent) notify('success', res.detail)
        } catch (err) {
            const detail = err.response?.data?.detail || 'Ollama connection failed.'
            setOllamaStatus({ status: 'error', detail })
            setModels([])
            if (!silent) notify('error', detail)
        } finally {
            setTestingOllama(false)
        }
    }

    const handleSaveAccount = async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
            await updateAccount({ username, email })
            notify('success', 'Account details updated.')
        } catch (err) {
            notify('error', err.response?.data?.error || 'Failed to update account.')
        } finally {
            setSaving(false)
        }
    }

    const handleChangePassword = async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
            await changePassword({ current_password: currentPassword, new_password: newPassword })
            setCurrentPassword('')
            setNewPassword('')
            setHasPassword(true)
            notify('success', 'Password updated successfully.')
        } catch (err) {
            notify('error', err.response?.data?.error || 'Failed to update password.')
        } finally {
            setSaving(false)
        }
    }

    const handleThemeChange = async (nextTheme) => {
        setTheme(nextTheme)
        applyTheme(nextTheme)
        try {
            await updateSettings({ appearance: { theme: nextTheme } })
            notify('success', `Theme set to ${nextTheme}.`)
        } catch {
            notify('error', 'Failed to persist theme setting.')
        }
    }

    const handleSaveOllama = async (e) => {
        e.preventDefault()
        setSaving(true)
        setEmbeddingWarning('')
        try {
            const res = await updateSettings({
                ollama: {
                    ollama_url: ollamaUrl,
                    generation_model: generationModel,
                    embedding_model: embeddingModel,
                },
            })
            if (res.warning) setEmbeddingWarning(res.warning)
            notify('success', 'Ollama settings saved.')
        } catch (err) {
            notify('error', err.response?.data?.error || 'Failed to save Ollama settings.')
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
            notify('success', 'RAG settings saved.')
        } catch (err) {
            notify('error', err.response?.data?.error || 'Failed to save RAG settings.')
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

    const pulledNames = new Set(models.map(m => m.name))
    const isGenAvailable = pulledNames.has(generationModel) || pulledNames.has(`${generationModel}:latest`)
    const isEmbedAvailable = pulledNames.has(embeddingModel) || pulledNames.has(`${embeddingModel}:latest`)

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
                <Loader2 size={20} className="animate-spin" /> Loading settings...
            </div>
        )
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-300">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
                <p className="text-slate-500 dark:text-zinc-400 mt-1">
                    Manage your account, appearance, local Ollama models, RAG parameters, and application status.
                </p>
            </div>

            {toast && (
                <div className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${toast.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                    : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                }`}>
                    {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                    <span>{toast.message}</span>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Left Section Navigation */}
                <div className="md:col-span-3 space-y-1">
                    {SECTIONS.map(sec => {
                        const Icon = sec.icon
                        const active = activeSection === sec.id
                        return (
                            <button
                                key={sec.id}
                                onClick={() => setActiveSection(sec.id)}
                                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${active
                                    ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400'
                                    : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
                                }`}
                            >
                                <Icon size={17} /> {sec.label}
                            </button>
                        )
                    })}
                </div>

                {/* Right Section Content */}
                <div className="md:col-span-9 space-y-6">
                    {activeSection === 'account' && (
                        <>
                            <form onSubmit={handleSaveAccount} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
                                <h2 className="text-lg font-semibold">Account Information</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">Username</label>
                                        <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">Email</label>
                                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                    </div>
                                </div>
                                <div className="text-xs text-slate-500 flex flex-wrap gap-4 pt-1">
                                    <span>Account Created: {accountCreatedAt ? new Date(accountCreatedAt).toLocaleDateString() : 'Local'}</span>
                                    <span>•</span>
                                    <span>Password Protection: {hasPassword ? 'Configured' : 'Not set'}</span>
                                </div>
                                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl">
                                    <Save size={15} /> Save Account
                                </button>
                            </form>

                            <form onSubmit={handleChangePassword} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
                                <h2 className="text-lg font-semibold">Change Password</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {hasPassword && (
                                        <div>
                                            <label className="block text-xs font-medium text-slate-500 mb-1">Current Password</label>
                                            <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                        </div>
                                    )}
                                    <div>
                                        <label className="block text-xs font-medium text-slate-500 mb-1">New Password (min 6 chars)</label>
                                        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={6} required className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                    </div>
                                </div>
                                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-sm font-medium rounded-xl">
                                    Update Password
                                </button>
                            </form>
                        </>
                    )}

                    {activeSection === 'appearance' && (
                        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
                            <div>
                                <h2 className="text-lg font-semibold">Appearance</h2>
                                <p className="text-sm text-slate-500">Choose how the interface looks. Saved across sessions.</p>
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
                                            className={`p-4 rounded-xl border text-left transition-all flex items-center gap-3 ${active
                                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                                                : 'border-slate-200 dark:border-zinc-800 hover:border-indigo-300'
                                            }`}
                                        >
                                            <Icon size={20} />
                                            <span className="font-medium text-sm">{opt.label}</span>
                                        </button>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {activeSection === 'ollama' && (
                        <div className="space-y-6">
                            <form onSubmit={handleSaveOllama} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-lg font-semibold">Ollama Configuration</h2>
                                        <p className="text-sm text-slate-500">Configure local Ollama server URL and active models.</p>
                                    </div>
                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${ollamaStatus?.status === 'ok'
                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                                        : 'bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                                    }`}>
                                        {ollamaStatus?.status === 'ok' ? 'Connected' : 'Offline'}
                                    </span>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Ollama Server URL</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="url"
                                            value={ollamaUrl}
                                            onChange={(e) => setOllamaUrl(e.target.value)}
                                            className="flex-1 px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => runOllamaTest(ollamaUrl, false)}
                                            disabled={testingOllama}
                                            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-900 flex items-center gap-1.5"
                                        >
                                            <RefreshCw size={14} className={testingOllama ? 'animate-spin' : ''} /> Test & Refresh
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="text-xs font-medium text-slate-500">Generation Model</label>
                                            <span className={`text-[11px] ${isGenAvailable ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                {isGenAvailable ? 'Available' : 'Not pulled'}
                                            </span>
                                        </div>
                                        <select value={generationModel} onChange={(e) => setGenerationModel(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                                            {!models.some(m => m.name === generationModel) && (
                                                <option value={generationModel}>{generationModel}</option>
                                            )}
                                            {models.filter(m => !m.name.includes('embed')).map(m => (
                                                <option key={m.name} value={m.name}>{m.name} ({(m.size / 1e9).toFixed(1)} GB)</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="text-xs font-medium text-slate-500">Embedding Model</label>
                                            <span className={`text-[11px] ${isEmbedAvailable ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                {isEmbedAvailable ? 'Available' : 'Not pulled'}
                                            </span>
                                        </div>
                                        <select value={embeddingModel} onChange={(e) => setEmbeddingModel(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg">
                                            <option value="nomic-embed-text">nomic-embed-text (768 dims)</option>
                                            {models.filter(m => m.name.includes('embed') && !m.name.startsWith('nomic-embed-text')).map(m => (
                                                <option key={m.name} value={m.name}>{m.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {embeddingWarning && (
                                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
                                        {embeddingWarning}
                                    </div>
                                )}

                                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl">
                                    <Save size={15} /> Save Ollama Settings
                                </button>
                            </form>

                            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-semibold text-sm">Available Local Models ({models.length})</h3>
                                    <button onClick={() => runOllamaTest(ollamaUrl, false)} disabled={testingOllama} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                                        <RefreshCw size={12} className={testingOllama ? 'animate-spin' : ''} /> Refresh Model List
                                    </button>
                                </div>
                                <div className="space-y-2">
                                    {models.length === 0 ? (
                                        <p className="text-xs text-slate-500">No models detected at {ollamaUrl}.</p>
                                    ) : (
                                        models.map(m => (
                                            <div key={m.name} className="flex justify-between items-center text-xs p-2.5 bg-slate-50 dark:bg-zinc-900 rounded-lg">
                                                <span className="font-medium">{m.name}</span>
                                                <span className="text-slate-500">{(m.size / 1e9).toFixed(2)} GB</span>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                                    <h4 className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 uppercase tracking-wide">
                                        <Terminal size={13} /> Model Setup Instructions
                                    </h4>
                                    <pre className="text-xs p-3 rounded-lg bg-slate-900 text-slate-100 overflow-x-auto">
{`ollama serve
ollama pull llama3.2:3b
ollama pull nomic-embed-text`}
                                    </pre>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSection === 'rag' && (
                        <form onSubmit={handleSaveRag} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
                            <div>
                                <h2 className="text-lg font-semibold">RAG & Retrieval Configuration</h2>
                                <p className="text-sm text-slate-500">Tune chunking, pgvector retrieval, and LLM context limits.</p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Chunk Size (tokens)</label>
                                    <input type="number" min="100" max="2000" value={chunkSize} onChange={(e) => setChunkSize(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Chunk Overlap (tokens)</label>
                                    <input type="number" min="0" max="500" value={chunkOverlap} onChange={(e) => setChunkOverlap(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Retrieval Top-K</label>
                                    <input type="number" min="1" max="20" value={topK} onChange={(e) => setTopK(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Similarity Threshold (0.0 – 1.0)</label>
                                    <input type="number" step="0.05" min="0" max="1" value={similarityThreshold} onChange={(e) => setSimilarityThreshold(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Context Window (num_ctx)</label>
                                    <input type="number" step="512" min="1024" max="16384" value={numCtx} onChange={(e) => setNumCtx(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Max Output Tokens</label>
                                    <input type="number" min="64" max="2048" value={maxTokens} onChange={(e) => setMaxTokens(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-500 mb-1">Temperature (0.0 – 1.5)</label>
                                    <input type="number" step="0.1" min="0" max="1.5" value={temperature} onChange={(e) => setTemperature(e.target.value)} className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg" />
                                </div>
                            </div>
                            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl">
                                <Save size={15} /> Save RAG Settings
                            </button>
                        </form>
                    )}

                    {activeSection === 'application' && appInfo && (
                        <div className="space-y-6">
                            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
                                <h2 className="text-lg font-semibold">Application Limits & Formats</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900">
                                        <p className="text-xs text-slate-500">Maximum Upload Size</p>
                                        <p className="font-semibold text-base mt-1">{appInfo.max_upload_mb} MB per file</p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900">
                                        <p className="text-xs text-slate-500">Supported Formats</p>
                                        <div className="flex gap-1.5 mt-1.5">
                                            {appInfo.supported_formats.map(f => (
                                                <span key={f} className="text-xs uppercase px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-medium">
                                                    {f}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
                                <h2 className="text-lg font-semibold flex items-center gap-2"><HardDrive size={18} className="text-indigo-500" /> Storage Information</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900">
                                        <p className="text-xs text-slate-500">Uploaded Documents</p>
                                        <p className="font-semibold text-lg mt-1">{appInfo.storage.document_count}</p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900">
                                        <p className="text-xs text-slate-500">Indexed Vector Chunks</p>
                                        <p className="font-semibold text-lg mt-1">{appInfo.storage.chunk_count}</p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-900">
                                        <p className="text-xs text-slate-500">Total File Storage</p>
                                        <p className="font-semibold text-lg mt-1">{formatBytes(appInfo.storage.total_file_bytes)}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3">
                                <h2 className="text-lg font-semibold">Application Health</h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900">
                                        <span>Backend API</span>
                                        <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${backendHealth?.status === 'ok' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                            {backendHealth?.status === 'ok' ? 'Healthy' : 'Error'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900">
                                        <span>PostgreSQL + pgvector</span>
                                        <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${dbHealth?.status === 'ok' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                            {dbHealth?.status === 'ok' ? 'Healthy' : 'Error'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
