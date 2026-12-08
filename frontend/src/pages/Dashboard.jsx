import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell
} from 'recharts'
import {
    Activity, Database, Bot, Cpu, Layers, FileText, MessageSquare,
    FolderOpen, UploadCloud, Plus, Search, Sparkles, RefreshCw,
    CheckCircle2, AlertCircle, Loader2, HardDrive, ArrowRight
} from 'lucide-react'
import { getDashboardSummary, uploadDocument } from '../services/api'
import { useChat } from '../context/ChatContext'
import { useIsDark } from '../lib/theme'
import GlassCard from '../components/ui/GlassCard'
import StatusBadge from '../components/ui/StatusBadge'
import { Button } from '../components/ui/button'
import { CardSkeleton } from '../components/ui/Skeleton'

const STATUS_COLORS = {
    Indexed: '#10b981',
    Processing: '#f59e0b',
    Failed: '#f43f5e',
}

export default function Dashboard() {
    const navigate = useNavigate()
    const { newChat } = useChat()
    const isDark = useIsDark()

    const [summary, setSummary] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [uploadProgress, setUploadProgress] = useState(null)

    const fetchSummary = useCallback(async (silent = false) => {
        if (!silent) setLoading(true)
        setError('')
        try {
            const data = await getDashboardSummary()
            setSummary(data)
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to load dashboard telemetry.')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchSummary()
    }, [fetchSummary])

    const onDrop = useCallback(async (acceptedFiles) => {
        for (const file of acceptedFiles) {
            setUploadProgress(0)
            try {
                await uploadDocument(file, (p) => setUploadProgress(p))
                setUploadProgress(null)
                fetchSummary(true)
            } catch {
                setUploadProgress(null)
                alert(`Failed to upload ${file.name}`)
            }
        }
    }, [fetchSummary])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
            'text/plain': ['.txt'],
            'text/markdown': ['.md'],
        },
    })

    const handleStartNewChat = () => {
        newChat()
        navigate('/chat')
    }

    const formatSize = (bytes) => {
        if (!bytes) return '0 B'
        const k = 1024, sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    if (loading) {
        return (
            <div className="max-w-7xl mx-auto space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <CardSkeleton lines={2} />
                    <CardSkeleton lines={2} />
                    <CardSkeleton lines={2} />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <CardSkeleton lines={5} />
                    <CardSkeleton lines={5} />
                </div>
            </div>
        )
    }

    if (error && !summary) {
        return (
            <GlassCard className="max-w-4xl mx-auto p-6 border-rose-500/30 flex items-center justify-between">
                <div className="flex items-center gap-3 text-rose-500">
                    <AlertCircle size={20} />
                    <span className="text-sm font-medium">{error}</span>
                </div>
                <Button variant="destructive" size="sm" onClick={() => fetchSummary()}>
                    Retry
                </Button>
            </GlassCard>
        )
    }

    const health = summary.system_health
    const llmProvider = (health.llm_provider || health.ai_provider || 'ollama').toLowerCase()
    const embedProvider = (health.embedding_provider || llmProvider).toLowerCase()
    const llmProviderName = llmProvider === 'gemini' ? 'Gemini' : 'Ollama'
    const embedProviderName = embedProvider === 'gemini' ? 'Gemini' : 'Ollama'
    const llmOk = (health.llm_status || health.ollama) === 'ok'
    const docStats = summary.document_analytics
    const chatStats = summary.chat_analytics
    const axisTickColor = isDark ? '#8490A8' : '#606B80'
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(29,36,51,0.08)'

    return (
        <div className="max-w-7xl mx-auto space-y-6 motion-cinematic-enter">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI Workspace</h1>
                    <p className="text-[var(--text-secondary)] mt-1 text-sm">
                        Live system health, knowledge base analytics, and quick actions.
                    </p>
                </div>
                <div className="flex items-center gap-2.5">
                    <Button variant="glass" size="sm" onClick={() => fetchSummary(true)}>
                        <RefreshCw size={14} /> Refresh
                    </Button>
                    <Button variant="aurora" size="sm" onClick={handleStartNewChat}>
                        <Plus size={15} /> Start New Chat
                    </Button>
                </div>
            </div>

            {/* System Health Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                <HealthCard
                    title="Backend API"
                    icon={<Activity size={15} className="text-sky-500" />}
                    ok={health.backend === 'ok'}
                    label={health.backend === 'ok' ? 'Connected' : 'Error'}
                />
                <HealthCard
                    title="PostgreSQL"
                    icon={<Database size={15} className="text-emerald-500" />}
                    ok={health.postgresql === 'ok'}
                    label={health.postgresql === 'ok' ? 'Connected' : 'Error'}
                />
                <HealthCard
                    title="pgvector"
                    icon={<Layers size={15} className="text-[var(--accent-primary)]" />}
                    ok={health.pgvector === 'ok'}
                    label={health.pgvector === 'ok' ? `v${health.pgvector_version || 'Ready'}` : 'Missing'}
                />
                <HealthCard
                    title={llmProviderName}
                    icon={<Bot size={15} className="text-[var(--accent-cyan)]" />}
                    ok={llmOk}
                    label={llmOk ? 'Connected' : 'Offline'}
                    sub={llmProvider === 'gemini' ? (llmOk ? 'Cloud API' : 'Unavailable') : (llmOk ? 'Local-only' : 'Offline')}
                />
                <HealthCard
                    title={`Selected LLM (${llmProviderName})`}
                    icon={<Cpu size={15} className="text-amber-500" />}
                    ok={health.selected_llm_available}
                    label={health.selected_llm}
                    sub={health.selected_llm_available ? 'Ready' : (llmProvider === 'gemini' ? 'Unavailable' : 'Not pulled')}
                />
                <HealthCard
                    title={`Embedding (${embedProviderName})`}
                    icon={<Sparkles size={15} className="text-pink-500" />}
                    ok={health.embedding_model_available}
                    label={health.embedding_model}
                    sub={health.embedding_model_available ? 'Ready' : (embedProvider === 'gemini' ? 'Unavailable' : 'Not pulled')}
                />
            </div>

            {/* Document & Chat KPI Row */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <KpiCard label="Total Documents" value={docStats.total_documents} icon={<FileText size={16} className="text-[var(--accent-primary)]" />} />
                <KpiCard label="Indexed" value={docStats.indexed_documents} icon={<CheckCircle2 size={16} className="text-emerald-500" />} />
                <KpiCard label="Processing" value={docStats.processing_documents} icon={<Loader2 size={16} className="text-amber-500" />} />
                <KpiCard label="Failed" value={docStats.failed_documents} icon={<AlertCircle size={16} className="text-rose-500" />} />
                <KpiCard label="Total Chunks" value={docStats.total_chunks} sub={formatSize(docStats.storage_bytes)} icon={<HardDrive size={16} className="text-[var(--accent-cyan)]" />} />
                <KpiCard label="Conversations" value={chatStats.total_conversations} icon={<MessageSquare size={16} className="text-sky-500" />} />
            </div>

            {/* Charts + Quick Upload + Suggested Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <GlassCard className="lg:col-span-4 p-5">
                    <h2 className="text-sm font-semibold mb-4">Document Processing Status</h2>
                    {docStats.total_documents === 0 ? (
                        <div className="h-48 flex items-center justify-center text-xs text-[var(--text-muted)]">
                            No documents uploaded yet.
                        </div>
                    ) : (
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={docStats.by_status}>
                                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: axisTickColor }} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: axisTickColor }} />
                                    <Tooltip />
                                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                                        {docStats.by_status.map((entry) => (
                                            <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#8B7CFF'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </GlassCard>

                <GlassCard className="lg:col-span-4 p-5">
                    <h2 className="text-sm font-semibold mb-4">Documents by File Type</h2>
                    {docStats.by_file_type.length === 0 ? (
                        <div className="h-48 flex items-center justify-center text-xs text-[var(--text-muted)]">
                            Upload PDF, DOCX, TXT, or MD files to see distribution.
                        </div>
                    ) : (
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={docStats.by_file_type}>
                                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: axisTickColor }} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: axisTickColor }} />
                                    <Tooltip />
                                    <Bar dataKey="count" fill={isDark ? '#8B7CFF' : '#695CE7'} radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </GlassCard>

                <div className="lg:col-span-4 space-y-4">
                    <div
                        {...getRootProps()}
                        className={`aurora-glass aurora-glass-interactive border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer ${
                            isDragActive ? 'border-[var(--accent-cyan)] bg-[var(--accent-primary)]/10' : 'border-[var(--border-subtle)]'
                        }`}
                    >
                        <input {...getInputProps()} />
                        <UploadCloud className="w-8 h-8 mx-auto text-[var(--accent-primary)] mb-2" />
                        {uploadProgress !== null ? (
                            <p className="text-xs font-medium">Uploading... {uploadProgress}%</p>
                        ) : (
                            <>
                                <p className="text-sm font-semibold">Quick Upload</p>
                                <p className="text-xs text-[var(--text-secondary)] mt-0.5">Drop PDF, DOCX, TXT, or MD here</p>
                            </>
                        )}
                    </div>

                    <GlassCard className="p-4 space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Suggested Actions</h3>
                        <div className="grid grid-cols-2 gap-2">
                            <ActionButton icon={<MessageSquare size={14} />} label="New AI Chat" onClick={handleStartNewChat} />
                            <ActionButton icon={<Search size={14} />} label="Semantic Search" onClick={() => navigate('/search')} />
                            <ActionButton icon={<Sparkles size={14} />} label="AI Study Tools" onClick={() => navigate('/tools')} />
                            <ActionButton icon={<FolderOpen size={14} />} label="Collections" onClick={() => navigate('/collections')} />
                        </div>
                    </GlassCard>
                </div>
            </div>

            {/* Recent Documents, Recent Chats & Questions, Recent Collections */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <GlassCard className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold">Recent Documents</h2>
                        <button onClick={() => navigate('/documents')} className="text-xs text-[var(--accent-primary)] hover:underline flex items-center gap-1 cursor-pointer">
                            View all <ArrowRight size={12} />
                        </button>
                    </div>
                    {summary.recent_documents.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)] py-6 text-center">No documents yet.</p>
                    ) : (
                        <div className="space-y-2">
                            {summary.recent_documents.map(doc => (
                                <div
                                    key={doc.id}
                                    onClick={() => navigate(doc.file_type === 'pdf' && doc.status === 'Indexed' ? `/documents/${doc.id}/viewer` : '/documents')}
                                    className="motion-minimal-row flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-secondary)]/65 border border-transparent cursor-pointer"
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium truncate">{doc.original_filename}</p>
                                        <p className="text-[11px] text-[var(--text-muted)]">{doc.file_type.toUpperCase()} • {formatSize(doc.file_size)}</p>
                                    </div>
                                    <StatusBadge
                                        tone={doc.status === 'Indexed' ? 'ok' : doc.status === 'Failed' ? 'error' : 'warning'}
                                        dot={false}
                                        className="ml-2 shrink-0"
                                    >
                                        {doc.status}
                                    </StatusBadge>
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>

                <GlassCard className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold">Recent Chats & Questions</h2>
                        <button onClick={() => navigate('/history')} className="text-xs text-[var(--accent-primary)] hover:underline flex items-center gap-1 cursor-pointer">
                            History <ArrowRight size={12} />
                        </button>
                    </div>
                    {chatStats.recent_chats.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)] py-6 text-center">No conversations yet.</p>
                    ) : (
                        <>
                            <div className="space-y-1.5">
                                {chatStats.recent_chats.slice(0, 3).map(c => (
                                    <div
                                        key={c.id}
                                        onClick={() => navigate(`/chat?id=${c.id}`)}
                                        className="motion-minimal-row flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-secondary)]/65 border border-transparent cursor-pointer"
                                    >
                                        <span className="text-xs font-medium truncate">{c.title}</span>
                                        <span className="text-[11px] text-[var(--text-muted)] shrink-0 ml-2">{c.message_count} msgs</span>
                                    </div>
                                ))}
                            </div>
                            {chatStats.recent_questions.length > 0 && (
                                <div className="pt-2 border-t border-[var(--border-subtle)]">
                                    <p className="text-[11px] font-semibold text-[var(--text-muted)] uppercase mb-1.5">Recent Questions</p>
                                    <div className="space-y-1">
                                        {chatStats.recent_questions.slice(0, 3).map(q => (
                                            <p
                                                key={q.id}
                                                onClick={() => navigate(`/chat?id=${q.chat_id}`)}
                                                className="text-xs text-[var(--text-secondary)] truncate cursor-pointer hover:text-[var(--accent-primary)]"
                                            >
                                                • {q.content}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </GlassCard>

                <GlassCard className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold">Recent Collections</h2>
                        <button onClick={() => navigate('/collections')} className="text-xs text-[var(--accent-primary)] hover:underline flex items-center gap-1 cursor-pointer">
                            Manage <ArrowRight size={12} />
                        </button>
                    </div>
                    {summary.recent_collections.length === 0 ? (
                        <div className="text-center py-6 space-y-2">
                            <p className="text-xs text-[var(--text-muted)]">No collections created yet.</p>
                            <button onClick={() => navigate('/collections')} className="text-xs text-[var(--accent-primary)] hover:underline cursor-pointer">
                                Create a collection
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {summary.recent_collections.map(col => (
                                <div
                                    key={col.id}
                                    onClick={() => navigate('/collections')}
                                    className="motion-minimal-row flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-secondary)]/65 border border-transparent cursor-pointer"
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <FolderOpen size={15} className="text-[var(--accent-cyan)] shrink-0" />
                                        <span className="text-xs font-medium truncate">{col.name}</span>
                                    </div>
                                    <span className="text-[11px] text-[var(--text-muted)] shrink-0 ml-2">{col.document_count} docs</span>
                                </div>
                            ))}
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    )
}

function HealthCard({ title, icon, ok, label, sub }) {
    return (
        <GlassCard className="p-3.5">
            <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-[var(--text-secondary)]">{title}</span>
                {icon}
            </div>
            <p className="text-xs font-semibold truncate text-[var(--text-primary)]" title={label}>{label}</p>
            <div className="mt-2">
                <StatusBadge tone={ok ? 'ok' : 'error'}>
                    {sub || (ok ? 'Healthy' : 'Unavailable')}
                </StatusBadge>
            </div>
        </GlassCard>
    )
}

function KpiCard({ label, value, sub, icon }) {
    return (
        <GlassCard interactive className="p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
                <span>{label}</span>
                {icon}
            </div>
            <p className="text-2xl font-bold text-[var(--text-primary)]">{value}</p>
            {sub && <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{sub}</p>}
        </GlassCard>
    )
}

function ActionButton({ icon, label, onClick }) {
    return (
        <button
            onClick={onClick}
            className="btn-floating flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl bg-[var(--surface-secondary)]/80 border border-[var(--border-subtle)] hover:border-[var(--border-hover)] hover:text-[var(--accent-primary)] cursor-pointer"
        >
            {icon}
            <span className="truncate">{label}</span>
        </button>
    )
}
