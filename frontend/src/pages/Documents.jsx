import { useState, useEffect, useCallback, useMemo } from 'react'
import { useDropzone } from 'react-dropzone'
import { useNavigate } from 'react-router-dom'
import {
    UploadCloud, FileText, Trash2, RefreshCw, AlertCircle,
    CheckCircle2, Loader2, Database, LayoutGrid, List,
    Search, MessageSquare, Eye, X, RotateCcw
} from 'lucide-react'
import {
    getDocuments, getDocumentChunks, uploadDocument,
    deleteDocument, retryDocument, reprocessDocument
} from '../services/api'
import GlassCard from '../components/ui/GlassCard'
import StatusBadge from '../components/ui/StatusBadge'
import { Button } from '../components/ui/button'
import EmptyState from '../components/ui/EmptyState'

const PROCESSING_STATUSES = ['Uploaded', 'Extracting', 'Chunking', 'Embedding']

export default function Documents() {
    const navigate = useNavigate()
    const [documents, setDocuments] = useState([])
    const [uploadProgress, setUploadProgress] = useState(null)
    const [isPolling, setIsPolling] = useState(false)

    const [viewMode, setViewMode] = useState('list')
    const [searchQuery, setSearchQuery] = useState('')
    const [filterType, setFilterType] = useState('all')
    const [filterStatus, setFilterStatus] = useState('all')
    const [sortBy, setSortBy] = useState('date_desc')

    const [inspectDoc, setInspectDoc] = useState(null)
    const [inspectData, setInspectData] = useState(null)
    const [inspectLoading, setInspectLoading] = useState(false)
    const [inspectTab, setInspectTab] = useState('preview')

    const fetchDocs = async () => {
        try {
            const data = await getDocuments()
            setDocuments(data)
            const processing = data.some(doc => PROCESSING_STATUSES.includes(doc.status))
            setIsPolling(processing)
        } catch (error) { console.error(error) }
    }

    useEffect(() => { fetchDocs() }, [])

    useEffect(() => {
        let interval
        if (isPolling) interval = setInterval(fetchDocs, 3000)
        return () => clearInterval(interval)
    }, [isPolling])

    const onDrop = useCallback(async (acceptedFiles) => {
        for (const file of acceptedFiles) {
            setUploadProgress(0)
            try {
                await uploadDocument(file, (progress) => setUploadProgress(progress))
                setUploadProgress(null)
                fetchDocs()
            } catch {
                setUploadProgress(null)
                alert(`Failed to upload ${file.name}`)
            }
        }
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf'],
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
            'text/plain': ['.txt'],
            'text/markdown': ['.md']
        }
    })

    const handleDelete = async (id) => {
        if (confirm("Delete this document and all its embeddings?")) {
            await deleteDocument(id)
            if (inspectDoc?.id === id) setInspectDoc(null)
            fetchDocs()
        }
    }

    const handleReprocess = async (doc) => {
        if (doc.status === 'Failed') await retryDocument(doc.id)
        else await reprocessDocument(doc.id)
        fetchDocs()
    }

    const openInspector = async (doc) => {
        setInspectDoc(doc)
        setInspectTab('preview')
        setInspectData(null)
        setInspectLoading(true)
        try {
            const data = await getDocumentChunks(doc.id)
            setInspectData(data)
        } catch (err) {
            console.error(err)
        } finally {
            setInspectLoading(false)
        }
    }

    const formatSize = (bytes) => {
        if (bytes === 0) return '0 B'
        const k = 1024, sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    const filteredDocs = useMemo(() => {
        const filtered = documents.filter(doc => {
            const matchesSearch = doc.original_filename.toLowerCase().includes(searchQuery.toLowerCase())
            const matchesType = filterType === 'all' || doc.file_type === filterType
            const matchesStatus =
                filterStatus === 'all'
                    ? true
                    : filterStatus === 'Processing'
                        ? PROCESSING_STATUSES.includes(doc.status)
                        : doc.status === filterStatus
            return matchesSearch && matchesType && matchesStatus
        })

        return [...filtered].sort((a, b) => {
            if (sortBy === 'date_desc') return new Date(b.created_at) - new Date(a.created_at)
            if (sortBy === 'date_asc') return new Date(a.created_at) - new Date(b.created_at)
            if (sortBy === 'name_asc') return a.original_filename.localeCompare(b.original_filename)
            if (sortBy === 'name_desc') return b.original_filename.localeCompare(a.original_filename)
            return 0
        })
    }, [documents, searchQuery, filterType, filterStatus, sortBy])

    return (
        <div className="max-w-6xl mx-auto space-y-6 motion-cinematic-enter">
            <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Documents</h1>
                <p className="text-[var(--text-secondary)] mt-1 text-sm">
                    Manage your knowledge base, inspect chunks, and chat with files.
                </p>
            </div>

            {/* Glass Upload Dropzone */}
            <div
                {...getRootProps()}
                className={`aurora-glass aurora-glass-interactive border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer ${
                    isDragActive ? 'border-[var(--accent-cyan)] bg-[var(--accent-primary)]/10' : 'border-[var(--border-subtle)]'
                }`}
            >
                <input {...getInputProps()} />
                <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 flex items-center justify-center text-[var(--accent-primary)]">
                    <UploadCloud size={24} />
                </div>
                {uploadProgress !== null ? (
                    <div className="w-full max-w-xs mx-auto">
                        <p className="text-sm font-medium mb-2">Uploading... {uploadProgress}%</p>
                        <div className="h-2 bg-[var(--surface-secondary)] rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-[#695CE7] to-[#42D6E8] transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                        </div>
                    </div>
                ) : (
                    <p className="text-sm text-[var(--text-secondary)]">
                        {isDragActive ? "Drop files here to index" : "Click or drag files to upload (PDF, DOCX, TXT, MD)"}
                    </p>
                )}
            </div>

            {/* Glass Toolbar */}
            <GlassCard className="p-3 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div className="relative flex-1 min-w-[200px] md:max-w-xs">
                        <Search size={15} className="absolute left-3 top-2.5 text-[var(--text-muted)]" />
                        <input
                            type="text"
                            placeholder="Search documents..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="aurora-input w-full pl-9 pr-3 py-2 text-sm rounded-xl"
                        />
                    </div>
                    <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="aurora-input text-xs rounded-xl px-3 py-2 cursor-pointer">
                        <option value="all">All Types</option>
                        <option value="pdf">PDF</option>
                        <option value="docx">DOCX</option>
                        <option value="txt">TXT</option>
                        <option value="md">MD</option>
                    </select>
                    <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="aurora-input text-xs rounded-xl px-3 py-2 cursor-pointer">
                        <option value="all">All Statuses</option>
                        <option value="Indexed">Indexed</option>
                        <option value="Failed">Failed</option>
                        <option value="Processing">Processing</option>
                    </select>
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="aurora-input text-xs rounded-xl px-3 py-2 cursor-pointer">
                        <option value="date_desc">Newest First</option>
                        <option value="date_asc">Oldest First</option>
                        <option value="name_asc">Filename (A–Z)</option>
                        <option value="name_desc">Filename (Z–A)</option>
                    </select>
                </div>

                <div className="flex items-center gap-1 bg-[var(--surface-secondary)] p-1 rounded-xl self-end lg:self-auto">
                    <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-lg cursor-pointer ${viewMode === 'list' ? 'bg-[var(--accent-primary)] text-white shadow-sm' : 'text-[var(--text-muted)]'}`} title="List view">
                        <List size={17} />
                    </button>
                    <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-lg cursor-pointer ${viewMode === 'grid' ? 'bg-[var(--accent-primary)] text-white shadow-sm' : 'text-[var(--text-muted)]'}`} title="Grid view">
                        <LayoutGrid size={17} />
                    </button>
                </div>
            </GlassCard>

            {/* Document Library */}
            {filteredDocs.length === 0 ? (
                <EmptyState
                    icon={FileText}
                    title="No documents found"
                    description="Upload a document above or adjust your search and filter criteria."
                />
            ) : viewMode === 'list' ? (
                <div className="grid gap-3">
                    {filteredDocs.map(doc => (
                        <GlassCard key={doc.id} className="motion-minimal-row p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                            <div className="flex items-center gap-4 min-w-0">
                                <div className="p-2.5 bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 rounded-xl text-[var(--accent-primary)] shrink-0">
                                    <FileText className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-medium truncate">{doc.original_filename}</h3>
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] mt-1">
                                        <span className="uppercase font-semibold">{doc.file_type}</span>
                                        <span>•</span>
                                        <span>{formatSize(doc.file_size)}</span>
                                        <span>•</span>
                                        <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                                        <span>•</span>
                                        <span className="flex items-center gap-1 text-[var(--accent-cyan)]"><Database size={12} /> {doc.chunk_count} chunks</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end shrink-0">
                                <StatusBadge
                                    tone={doc.status === 'Indexed' ? 'ok' : doc.status === 'Failed' ? 'error' : 'warning'}
                                    pulse={PROCESSING_STATUSES.includes(doc.status)}
                                >
                                    {doc.status}
                                </StatusBadge>

                                <div className="flex items-center gap-1.5 border-l border-[var(--border-subtle)] pl-3">
                                    {doc.file_type === 'pdf' && doc.status === 'Indexed' && (
                                        <Button variant="glass" size="xs" onClick={() => navigate(`/documents/${doc.id}/viewer`)}>
                                            <MessageSquare size={13} /> Chat & View
                                        </Button>
                                    )}
                                    <button onClick={() => openInspector(doc)} className="p-2 text-[var(--text-muted)] hover:text-[var(--accent-primary)] cursor-pointer" title="Details & Chunks">
                                        <Eye size={17} />
                                    </button>
                                    {doc.status === 'Failed' ? (
                                        <button onClick={() => handleReprocess(doc)} className="p-2 text-[var(--text-muted)] hover:text-amber-500 cursor-pointer" title="Retry processing">
                                            <RefreshCw size={17} />
                                        </button>
                                    ) : doc.status === 'Indexed' && (
                                        <button onClick={() => handleReprocess(doc)} className="p-2 text-[var(--text-muted)] hover:text-[var(--accent-primary)] cursor-pointer" title="Reprocess document">
                                            <RotateCcw size={16} />
                                        </button>
                                    )}
                                    <button onClick={() => handleDelete(doc.id)} className="p-2 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer" title="Delete">
                                        <Trash2 size={17} />
                                    </button>
                                </div>
                            </div>
                        </GlassCard>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredDocs.map(doc => (
                        <GlassCard key={doc.id} interactive className="p-5 flex flex-col justify-between">
                            <div>
                                <div className="flex justify-between items-start mb-4">
                                    <div className="p-3 bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25 rounded-xl text-[var(--accent-primary)]">
                                        <FileText className="w-7 h-7" />
                                    </div>
                                    <StatusBadge
                                        tone={doc.status === 'Indexed' ? 'ok' : doc.status === 'Failed' ? 'error' : 'warning'}
                                        pulse={PROCESSING_STATUSES.includes(doc.status)}
                                    >
                                        {doc.status}
                                    </StatusBadge>
                                </div>
                                <h3 className="font-semibold line-clamp-2 leading-tight mb-2" title={doc.original_filename}>
                                    {doc.original_filename}
                                </h3>
                                <div className="text-xs text-[var(--text-secondary)] space-y-1 mb-4">
                                    <p><span className="text-[var(--text-muted)]">Type:</span> {doc.file_type.toUpperCase()}</p>
                                    <p><span className="text-[var(--text-muted)]">Size:</span> {formatSize(doc.file_size)}</p>
                                    <p><span className="text-[var(--text-muted)]">Uploaded:</span> {new Date(doc.created_at).toLocaleDateString()}</p>
                                    <p><span className="text-[var(--text-muted)]">Chunks:</span> {doc.chunk_count}</p>
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-1.5 pt-4 border-t border-[var(--border-subtle)]">
                                {doc.file_type === 'pdf' && doc.status === 'Indexed' ? (
                                    <Button variant="aurora" size="xs" className="flex-1 mr-1" onClick={() => navigate(`/documents/${doc.id}/viewer`)}>
                                        <MessageSquare size={13} /> Chat & View
                                    </Button>
                                ) : <div className="flex-1 mr-1" />}
                                <button onClick={() => openInspector(doc)} className="p-2 text-[var(--text-muted)] hover:text-[var(--accent-primary)] rounded-lg cursor-pointer" title="Details & Chunks">
                                    <Eye size={16} />
                                </button>
                                {doc.status === 'Failed' ? (
                                    <button onClick={() => handleReprocess(doc)} className="p-2 text-[var(--text-muted)] hover:text-amber-500 rounded-lg cursor-pointer" title="Retry">
                                        <RefreshCw size={16} />
                                    </button>
                                ) : doc.status === 'Indexed' && (
                                    <button onClick={() => handleReprocess(doc)} className="p-2 text-[var(--text-muted)] hover:text-[var(--accent-primary)] rounded-lg cursor-pointer" title="Reprocess">
                                        <RotateCcw size={15} />
                                    </button>
                                )}
                                <button onClick={() => handleDelete(doc.id)} className="p-2 text-[var(--text-muted)] hover:text-rose-500 rounded-lg cursor-pointer" title="Delete">
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </GlassCard>
                    ))}
                </div>
            )}

            {/* Document Details & Chunk Inspector Modal */}
            {inspectDoc && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <GlassCard variant="elevated" className="max-w-3xl w-full max-h-[85vh] flex flex-col motion-cinematic-enter">
                        <div className="flex items-center justify-between p-5 border-b border-[var(--border-subtle)]">
                            <div className="min-w-0">
                                <h2 className="text-lg font-semibold truncate">{inspectDoc.original_filename}</h2>
                                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                    {inspectDoc.file_type.toUpperCase()} • {formatSize(inspectDoc.file_size)} • Uploaded {new Date(inspectDoc.created_at).toLocaleString()} • {inspectDoc.status}
                                </p>
                            </div>
                            <button onClick={() => setInspectDoc(null)} className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg cursor-pointer">
                                <X size={18} />
                            </button>
                        </div>

                        {inspectDoc.error_message && (
                            <div className="mx-5 mt-4 p-3 rounded-xl bg-rose-500/12 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300">
                                Error: {inspectDoc.error_message}
                            </div>
                        )}

                        <div className="flex items-center gap-2 px-5 pt-4 border-b border-[var(--border-subtle)]">
                            <button
                                onClick={() => setInspectTab('preview')}
                                className={`pb-2.5 px-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${inspectTab === 'preview' ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]' : 'border-transparent text-[var(--text-secondary)]'}`}
                            >
                                Extracted Text Preview
                            </button>
                            <button
                                onClick={() => setInspectTab('chunks')}
                                className={`pb-2.5 px-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${inspectTab === 'chunks' ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]' : 'border-transparent text-[var(--text-secondary)]'}`}
                            >
                                Chunks ({inspectData?.chunk_count ?? inspectDoc.chunk_count})
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5">
                            {inspectLoading ? (
                                <div className="flex items-center justify-center py-12 text-[var(--text-secondary)] gap-2 text-sm">
                                    <Loader2 size={18} className="animate-spin text-[var(--accent-primary)]" /> Loading document data...
                                </div>
                            ) : inspectTab === 'preview' ? (
                                <pre className="aurora-surface-readable whitespace-pre-wrap text-xs leading-relaxed p-4 rounded-xl">
                                    {inspectData?.extracted_text_preview || 'No extracted text available yet.'}
                                </pre>
                            ) : (
                                <div className="space-y-3">
                                    {(inspectData?.chunks || []).length === 0 ? (
                                        <p className="text-sm text-[var(--text-muted)]">No chunks indexed for this document.</p>
                                    ) : (
                                        inspectData.chunks.map((chunk, i) => (
                                            <div key={chunk.id} className="aurora-surface-readable p-3.5 rounded-xl">
                                                <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-1.5">
                                                    <span className="font-semibold text-[var(--accent-primary)]">Chunk #{i + 1} (ID {chunk.id})</span>
                                                    <span>Page {chunk.page_number ?? 'N/A'} • {chunk.content.length} chars</span>
                                                </div>
                                                <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{chunk.content}</p>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 p-4 border-t border-[var(--border-subtle)]">
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm" onClick={() => { handleReprocess(inspectDoc); setInspectDoc(null) }}>
                                    <RotateCcw size={14} /> {inspectDoc.status === 'Failed' ? 'Retry Processing' : 'Reprocess Document'}
                                </Button>
                                {inspectDoc.file_type === 'pdf' && inspectDoc.status === 'Indexed' && (
                                    <Button variant="aurora" size="sm" onClick={() => { setInspectDoc(null); navigate(`/documents/${inspectDoc.id}/viewer`) }}>
                                        <MessageSquare size={14} /> Open Split Workspace
                                    </Button>
                                )}
                            </div>
                            <Button variant="destructive" size="sm" onClick={() => handleDelete(inspectDoc.id)}>
                                <Trash2 size={14} /> Delete
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            )}
        </div>
    )
}
