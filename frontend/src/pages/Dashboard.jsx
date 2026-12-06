import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell
} from 'recharts'
import {
    Activity, Database, Bot, Cpu, Layers, FileText, MessageSquare,
    FolderOpen, UploadCloud, Plus, Search, Sparkles, RefreshCw,
    CheckCircle2, AlertCircle, Loader2, HardDrive, Clock, ArrowRight
} from 'lucide-react'
import { getDashboardSummary, uploadDocument } from '../services/api'
import { useChat } from '../context/ChatContext'

const STATUS_COLORS = {
    Indexed: '#10b981',
    Processing: '#f59e0b',
    Failed: '#ef4444',
}

export default function Dashboard() {
    const navigate = useNavigate()
    const { newChat } = useChat()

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
            <div className="max-w-7xl mx-auto flex items-center justify-center py-24 text-slate-500 gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                <span>Loading workspace analytics...</span>
            </div>
        )
    }

    if (error && !summary) {
        return (
            <div className="max-w-4xl mx-auto p-6 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-900 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-3 text-red-700 dark:text-red-400">
                    <AlertCircle size={20} />
                    <span className="text-sm font-medium">{error}</span>
                </div>
                <button onClick={() => fetchSummary()} className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg">
                    Retry
                </button>
            </div>
        )
    }

    const health = summary.system_health
    const docStats = summary.document_analytics
    const chatStats = summary.chat_analytics

    return (
        <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">AI Workspace</h1>
                    <p className="text-slate-500 dark:text-zinc-400 mt-1 text-sm">
                        Live system health, knowledge base analytics, and quick actions.
                    </p>
                </div>
                <div className="flex items-center gap-2.5">
                    <button
                        onClick={() => fetchSummary(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:bg-slate-50 dark:hover:bg-zinc-900"
                    >
                        <RefreshCw size={14} /> Refresh
                    </button>
                    <button
                        onClick={handleStartNewChat}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                    >
                        <Plus size={15} /> Start New Chat
                    </button>
                </div>
            </div>

            {/* System Health Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                <HealthCard
                    title="Backend API"
                    icon={<Activity size={16} className="text-blue-500" />}
                    ok={health.backend === 'ok'}
                    label={health.backend === 'ok' ? 'Connected' : 'Error'}
                />
                <HealthCard
                    title="PostgreSQL"
                    icon={<Database size={16} className="text-emerald-500" />}
                    ok={health.postgresql === 'ok'}
                    label={health.postgresql === 'ok' ? 'Connected' : 'Error'}
                />
                <HealthCard
                    title="pgvector"
                    icon={<Layers size={16} className="text-indigo-500" />}
                    ok={health.pgvector === 'ok'}
                    label={health.pgvector === 'ok' ? `v${health.pgvector_version || 'Ready'}` : 'Missing'}
                />
                <HealthCard
                    title="Ollama"
                    icon={<Bot size={16} className="text-purple-500" />}
                    ok={health.ollama === 'ok'}
                    label={health.ollama === 'ok' ? 'Connected' : 'Offline'}
                />
                <HealthCard
                    title="Selected LLM"
                    icon={<Cpu size={16} className="text-amber-500" />}
                    ok={health.selected_llm_available}
                    label={health.selected_llm}
                    sub={health.selected_llm_available ? 'Ready' : 'Not pulled'}
                />
                <HealthCard
                    title="Embedding Model"
                    icon={<Sparkles size={16} className="text-pink-500" />}
                    ok={health.embedding_model_available}
                    label={health.embedding_model}
                    sub={health.embedding_model_available ? 'Ready' : 'Not pulled'}
                />
            </div>

            {/* Document & Chat KPI Row */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <KpiCard label="Total Documents" value={docStats.total_documents} icon={<FileText size={16} className="text-indigo-500" />} />
                <KpiCard label="Indexed" value={docStats.indexed_documents} icon={<CheckCircle2 size={16} className="text-emerald-500" />} />
                <KpiCard label="Processing" value={docStats.processing_documents} icon={<Loader2 size={16} className="text-amber-500" />} />
                <KpiCard label="Failed" value={docStats.failed_documents} icon={<AlertCircle size={16} className="text-red-500" />} />
                <KpiCard label="Total Chunks" value={docStats.total_chunks} sub={formatSize(docStats.storage_bytes)} icon={<HardDrive size={16} className="text-purple-500" />} />
                <KpiCard label="Conversations" value={chatStats.total_conversations} icon={<MessageSquare size={16} className="text-blue-500" />} />
            </div>

            {/* Charts + Quick Upload + Suggested Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Document Status Chart */}
                <div className="lg:col-span-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5">
                    <h2 className="text-sm font-semibold mb-4">Document Processing Status</h2>
                    {docStats.total_documents === 0 ? (
                        <div className="h-48 flex items-center justify-center text-xs text-slate-400">
                            No documents uploaded yet.
                        </div>
                    ) : (
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={docStats.by_status}>
                                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                                    <Tooltip />
                                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                                        {docStats.by_status.map((entry) => (
                                            <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#6366f1'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                {/* File Types Chart */}
                <div className="lg:col-span-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5">
                    <h2 className="text-sm font-semibold mb-4">Documents by File Type</h2>
                    {docStats.by_file_type.length === 0 ? (
                        <div className="h-48 flex items-center justify-center text-xs text-slate-400">
                            Upload PDF, DOCX, TXT, or MD files to see distribution.
                        </div>
                    ) : (
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={docStats.by_file_type}>
                                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                                    <Tooltip />
                                    <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                {/* Quick Upload & Suggested Actions */}
                <div className="lg:col-span-4 space-y-4">
                    <div
                        {...getRootProps()}
                        className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-colors bg-white dark:bg-zinc-950 ${isDragActive ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/10' : 'border-slate-300 dark:border-zinc-800 hover:border-indigo-400'}`}
                    >
                        <input {...getInputProps()} />
                        <UploadCloud className="w-8 h-8 mx-auto text-indigo-500 mb-2" />
                        {uploadProgress !== null ? (
                            <p className="text-xs font-medium">Uploading... {uploadProgress}%</p>
                        ) : (
                            <>
                                <p className="text-sm font-medium">Quick Upload</p>
                                <p className="text-xs text-slate-500 mt-0.5">Drop PDF, DOCX, TXT, or MD here</p>
                            </>
                        )}
                    </div>

                    <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Suggested Actions</h3>
                        <div className="grid grid-cols-2 gap-2">
                            <ActionButton icon={<MessageSquare size={14} />} label="New AI Chat" onClick={handleStartNewChat} />
                            <ActionButton icon={<Search size={14} />} label="Semantic Search" onClick={() => navigate('/search')} />
                            <ActionButton icon={<Sparkles size={14} />} label="AI Study Tools" onClick={() => navigate('/tools')} />
                            <ActionButton icon={<FolderOpen size={14} />} label="Collections" onClick={() => navigate('/collections')} />
                        </div>
                    </div>
                </div>
            </div>

            {/* Recent Documents, Recent Chats & Questions, Recent Collections */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Recent Documents */}
                <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold">Recent Documents</h2>
                        <button onClick={() => navigate('/documents')} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                            View all <ArrowRight size={12} />
                        </button>
                    </div>
                    {summary.recent_documents.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">No documents yet.</p>
                    ) : (
                        <div className="space-y-2">
                            {summary.recent_documents.map(doc => (
                                <div
                                    key={doc.id}
                                    onClick={() => navigate(doc.file_type === 'pdf' && doc.status === 'Indexed' ? `/documents/${doc.id}/viewer` : '/documents')}
                                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/60 hover:bg-indigo-50/60 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium truncate">{doc.original_filename}</p>
                                        <p className="text-[11px] text-slate-400">{doc.file_type.toUpperCase()} • {formatSize(doc.file_size)}</p>
                                    </div>
                                    <span className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ml-2 ${doc.status === 'Indexed'
                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                                        : doc.status === 'Failed'
                                            ? 'bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400'
                                            : 'bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400'
                                    }`}>
                                        {doc.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Recent Chats & Questions */}
                <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold">Recent Chats & Questions</h2>
                        <button onClick={() => navigate('/history')} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                            History <ArrowRight size={12} />
                        </button>
                    </div>
                    {chatStats.recent_chats.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">No conversations yet.</p>
                    ) : (
                        <>
                            <div className="space-y-1.5">
                                {chatStats.recent_chats.slice(0, 3).map(c => (
                                    <div
                                        key={c.id}
                                        onClick={() => navigate(`/chat?id=${c.id}`)}
                                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/60 hover:bg-indigo-50/60 dark:hover:bg-zinc-900 cursor-pointer"
                                    >
                                        <span className="text-xs font-medium truncate">{c.title}</span>
                                        <span className="text-[11px] text-slate-400 shrink-0 ml-2">{c.message_count} msgs</span>
                                    </div>
                                ))}
                            </div>
                            {chatStats.recent_questions.length > 0 && (
                                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                                    <p className="text-[11px] font-semibold text-slate-400 uppercase mb-1.5">Recent Questions</p>
                                    <div className="space-y-1">
                                        {chatStats.recent_questions.slice(0, 3).map(q => (
                                            <p
                                                key={q.id}
                                                onClick={() => navigate(`/chat?id=${q.chat_id}`)}
                                                className="text-xs text-slate-600 dark:text-zinc-400 truncate cursor-pointer hover:text-indigo-600"
                                            >
                                                • {q.content}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Recent Collections */}
                <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold">Recent Collections</h2>
                        <button onClick={() => navigate('/collections')} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
                            Manage <ArrowRight size={12} />
                        </button>
                    </div>
                    {summary.recent_collections.length === 0 ? (
                        <div className="text-center py-6 space-y-2">
                            <p className="text-xs text-slate-400">No collections created yet.</p>
                            <button onClick={() => navigate('/collections')} className="text-xs text-indigo-600 hover:underline">
                                Create a collection
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {summary.recent_collections.map(col => (
                                <div
                                    key={col.id}
                                    onClick={() => navigate('/collections')}
                                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-900/60 hover:bg-indigo-50/60 dark:hover:bg-zinc-900 cursor-pointer"
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <FolderOpen size={15} className="text-indigo-500 shrink-0" />
                                        <span className="text-xs font-medium truncate">{col.name}</span>
                                    </div>
                                    <span className="text-[11px] text-slate-400 shrink-0 ml-2">{col.document_count} docs</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

function HealthCard({ title, icon, ok, label, sub }) {
    return (
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-3.5 shadow-sm">
            <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-500">{title}</span>
                {icon}
            </div>
            <p className="text-xs font-semibold truncate text-slate-900 dark:text-zinc-100" title={label}>{label}</p>
            <div className="mt-1.5 flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-red-500'}`} />
                <span className={`text-[11px] font-medium ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {sub || (ok ? 'Healthy' : 'Unavailable')}
                </span>
            </div>
        </div>
    )
}

function KpiCard({ label, value, sub, icon }) {
    return (
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>{label}</span>
                {icon}
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100">{value}</p>
            {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
        </div>
    )
}

function ActionButton({ icon, label, onClick }) {
    return (
        <button
            onClick={onClick}
            className="flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl bg-slate-50 dark:bg-zinc-900 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
        >
            {icon}
            <span className="truncate">{label}</span>
        </button>
    )
}
