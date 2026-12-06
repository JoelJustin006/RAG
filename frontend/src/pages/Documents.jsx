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

const PROCESSING_STATUSES = ['Uploaded', 'Extracting', 'Chunking', 'Embedding']

export default function Documents() {
    const navigate = useNavigate()
    const [documents, setDocuments] = useState([])
    const [uploadProgress, setUploadProgress] = useState(null)
    const [isPolling, setIsPolling] = useState(false)

    // UI State
    const [viewMode, setViewMode] = useState('list') // 'list' | 'grid'
    const [searchQuery, setSearchQuery] = useState('')
    const [filterType, setFilterType] = useState('all')
    const [filterStatus, setFilterStatus] = useState('all')
    const [sortBy, setSortBy] = useState('date_desc')

    // Details & Chunk Inspection Modal State
    const [inspectDoc, setInspectDoc] = useState(null)
    const [inspectData, setInspectData] = useState(null)
    const [inspectLoading, setInspectLoading] = useState(false)
    const [inspectTab, setInspectTab] = useState('preview') // 'preview' | 'chunks'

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
            } catch (error) {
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
        if (doc.status === 'Failed') {
            await retryDocument(doc.id)
        } else {
            await reprocessDocument(doc.id)
        }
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

    // Filter + Sort Logic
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
        <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-300">

            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Documents</h1>
                    <p className="text-slate-500 dark:text-zinc-400 mt-1">Manage your knowledge base, inspect chunks, and chat with files.</p>
                </div>
            </div>

            {/* Upload Zone */}
            <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${isDragActive ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10' : 'border-slate-300 dark:border-zinc-700 hover:border-indigo-400'
                    }`}
            >
                <input {...getInputProps()} />
                <UploadCloud className="w-10 h-10 mx-auto text-slate-400 mb-3" />
                {uploadProgress !== null ? (
                    <div className="w-full max-w-xs mx-auto">
                        <p className="text-sm font-medium mb-2">Uploading... {uploadProgress}%</p>
                        <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                        </div>
                    </div>
                ) : (
                    <p className="text-slate-600 dark:text-zinc-400">
                        {isDragActive ? "Drop files here" : "Click or drag files to upload (PDF, DOCX, TXT, MD)"}
                    </p>
                )}
            </div>

            {/* Toolbar */}
            <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 bg-white dark:bg-zinc-950 p-3 rounded-xl border border-slate-200 dark:border-zinc-800">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div className="relative flex-1 min-w-[200px] md:max-w-xs">
                        <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search documents..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 py-2 outline-none">
                        <option value="all">All Types</option>
                        <option value="pdf">PDF</option>
                        <option value="docx">DOCX</option>
                        <option value="txt">TXT</option>
                        <option value="md">MD</option>
                    </select>
                    <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 py-2 outline-none">
                        <option value="all">All Statuses</option>
                        <option value="Indexed">Indexed</option>
                        <option value="Failed">Failed</option>
                        <option value="Processing">Processing</option>
                    </select>
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 py-2 outline-none">
                        <option value="date_desc">Newest First</option>
                        <option value="date_asc">Oldest First</option>
                        <option value="name_asc">Filename (A–Z)</option>
                        <option value="name_desc">Filename (Z–A)</option>
                    </select>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-900 p-1 rounded-lg self-end lg:self-auto">
                    <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-md ${viewMode === 'list' ? 'bg-white dark:bg-zinc-800 shadow-sm' : 'text-slate-400'}`} title="List view">
                        <List size={18} />
                    </button>
                    <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-white dark:bg-zinc-800 shadow-sm' : 'text-slate-400'}`} title="Grid view">
                        <LayoutGrid size={18} />
                    </button>
                </div>
            </div>

            {/* Document Library */}
            {filteredDocs.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-zinc-950 rounded-xl border border-slate-200 dark:border-zinc-800">
                    <FileText className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                    <p className="text-slate-500">No documents match your criteria.</p>
                </div>
            ) : viewMode === 'list' ? (

                // LIST VIEW
                <div className="grid gap-3">
                    {filteredDocs.map(doc => (
                        <div key={doc.id} className="flex flex-col md:flex-row items-start md:items-center justify-between p-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm hover:border-indigo-300 transition-colors">
                            <div className="flex items-center gap-4">
                                <div className="p-2 bg-indigo-50 dark:bg-indigo-500/10 rounded-lg text-indigo-600 dark:text-indigo-400">
                                    <FileText className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="font-medium text-slate-900 dark:text-zinc-100">{doc.original_filename}</h3>
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                                        <span className="uppercase font-semibold">{doc.file_type}</span>
                                        <span>•</span>
                                        <span>{formatSize(doc.file_size)}</span>
                                        <span>•</span>
                                        <span>{new Date(doc.created_at).toLocaleDateString()}</span>
                                        <span>•</span>
                                        <span className="flex items-center gap-1 text-indigo-500"><Database size={12} /> {doc.chunk_count} chunks</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 mt-4 md:mt-0 w-full md:w-auto justify-between md:justify-end">
                                <div className="flex items-center gap-2 text-xs font-medium">
                                    {doc.status === 'Indexed' && <span className="text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded-md flex items-center gap-1.5"><CheckCircle2 size={14} /> Indexed</span>}
                                    {doc.status === 'Failed' && <span className="text-red-600 bg-red-50 dark:bg-red-500/10 px-2.5 py-1 rounded-md flex items-center gap-1.5" title={doc.error_message}><AlertCircle size={14} /> Failed</span>}
                                    {PROCESSING_STATUSES.includes(doc.status) && (
                                        <span className="text-amber-600 bg-amber-50 dark:bg-amber-500/10 px-2.5 py-1 rounded-md flex items-center gap-1.5"><Loader2 size={14} className="animate-spin" /> {doc.status}</span>
                                    )}
                                </div>

                                <div className="flex items-center gap-1.5 border-l pl-3 dark:border-zinc-800">
                                    {doc.file_type === 'pdf' && doc.status === 'Indexed' && (
                                        <button onClick={() => navigate(`/documents/${doc.id}/viewer`)} className="flex items-center gap-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-medium rounded-lg transition-colors">
                                            <MessageSquare size={14} /> Chat & View
                                        </button>
                                    )}
                                    <button onClick={() => openInspector(doc)} className="p-2 text-slate-400 hover:text-indigo-500 transition-colors" title="Details & Chunks">
                                        <Eye size={18} />
                                    </button>
                                    {doc.status === 'Failed' ? (
                                        <button onClick={() => handleReprocess(doc)} className="p-2 text-slate-400 hover:text-amber-500 transition-colors" title="Retry processing">
                                            <RefreshCw size={18} />
                                        </button>
                                    ) : doc.status === 'Indexed' && (
                                        <button onClick={() => handleReprocess(doc)} className="p-2 text-slate-400 hover:text-indigo-500 transition-colors" title="Reprocess document">
                                            <RotateCcw size={17} />
                                        </button>
                                    )}
                                    <button onClick={() => handleDelete(doc.id)} className="p-2 text-slate-400 hover:text-red-500 transition-colors" title="Delete">
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (

                // GRID VIEW
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredDocs.map(doc => (
                        <div key={doc.id} className="flex flex-col justify-between p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm hover:border-indigo-300 transition-colors">
                            <div>
                                <div className="flex justify-between items-start mb-4">
                                    <div className="p-3 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
                                        <FileText className="w-8 h-8" />
                                    </div>
                                    {doc.status === 'Indexed' && <CheckCircle2 className="text-emerald-500" size={20} />}
                                    {doc.status === 'Failed' && <AlertCircle className="text-red-500" size={20} title={doc.error_message} />}
                                    {PROCESSING_STATUSES.includes(doc.status) && <Loader2 className="text-amber-500 animate-spin" size={20} />}
                                </div>
                                <h3 className="font-semibold text-slate-900 dark:text-zinc-100 line-clamp-2 leading-tight mb-2" title={doc.original_filename}>
                                    {doc.original_filename}
                                </h3>
                                <div className="text-xs text-slate-500 space-y-1 mb-4">
                                    <p><span className="font-medium text-slate-600 dark:text-zinc-400">Type:</span> {doc.file_type.toUpperCase()}</p>
                                    <p><span className="font-medium text-slate-600 dark:text-zinc-400">Size:</span> {formatSize(doc.file_size)}</p>
                                    <p><span className="font-medium text-slate-600 dark:text-zinc-400">Uploaded:</span> {new Date(doc.created_at).toLocaleDateString()}</p>
                                    <p><span className="font-medium text-slate-600 dark:text-zinc-400">Chunks:</span> {doc.chunk_count}</p>
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-1 pt-4 border-t border-slate-100 dark:border-zinc-800">
                                {doc.file_type === 'pdf' && doc.status === 'Indexed' ? (
                                    <button onClick={() => navigate(`/documents/${doc.id}/viewer`)} className="flex-1 mr-1 flex justify-center items-center gap-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition-colors">
                                        <MessageSquare size={14} /> Chat & View
                                    </button>
                                ) : <div className="flex-1 mr-1"></div>}
                                <button onClick={() => openInspector(doc)} className="p-2 text-slate-400 hover:text-indigo-500 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors" title="Details & Chunks">
                                    <Eye size={17} />
                                </button>
                                {doc.status === 'Failed' ? (
                                    <button onClick={() => handleReprocess(doc)} className="p-2 text-slate-400 hover:text-amber-500 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors" title="Retry">
                                        <RefreshCw size={17} />
                                    </button>
                                ) : doc.status === 'Indexed' && (
                                    <button onClick={() => handleReprocess(doc)} className="p-2 text-slate-400 hover:text-indigo-500 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors" title="Reprocess">
                                        <RotateCcw size={16} />
                                    </button>
                                )}
                                <button onClick={() => handleDelete(doc.id)} className="p-2 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors" title="Delete">
                                    <Trash2 size={17} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Document Details & Chunk Inspection Modal */}
            {inspectDoc && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-xl">
                        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-zinc-800">
                            <div className="min-w-0">
                                <h2 className="text-lg font-semibold truncate">{inspectDoc.original_filename}</h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {inspectDoc.file_type.toUpperCase()} • {formatSize(inspectDoc.file_size)} • Uploaded {new Date(inspectDoc.created_at).toLocaleString()} • {inspectDoc.status}
                                </p>
                            </div>
                            <button onClick={() => setInspectDoc(null)} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 rounded-lg">
                                <X size={18} />
                            </button>
                        </div>

                        {inspectDoc.error_message && (
                            <div className="mx-5 mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-400">
                                Error: {inspectDoc.error_message}
                            </div>
                        )}

                        <div className="flex items-center gap-2 px-5 pt-4 border-b border-slate-200 dark:border-zinc-800">
                            <button
                                onClick={() => setInspectTab('preview')}
                                className={`pb-2.5 px-2 text-sm font-medium border-b-2 transition-colors ${inspectTab === 'preview' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                            >
                                Extracted Text Preview
                            </button>
                            <button
                                onClick={() => setInspectTab('chunks')}
                                className={`pb-2.5 px-2 text-sm font-medium border-b-2 transition-colors ${inspectTab === 'chunks' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                            >
                                Chunks ({inspectData?.chunk_count ?? inspectDoc.chunk_count})
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5">
                            {inspectLoading ? (
                                <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
                                    <Loader2 size={18} className="animate-spin" /> Loading document data...
                                </div>
                            ) : inspectTab === 'preview' ? (
                                <pre className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-zinc-300 bg-slate-50 dark:bg-zinc-900 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
                                    {inspectData?.extracted_text_preview || 'No extracted text available yet.'}
                                </pre>
                            ) : (
                                <div className="space-y-3">
                                    {(inspectData?.chunks || []).length === 0 ? (
                                        <p className="text-sm text-slate-500">No chunks indexed for this document.</p>
                                    ) : (
                                        inspectData.chunks.map((chunk, i) => (
                                            <div key={chunk.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
                                                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                                                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">Chunk #{i + 1} (ID {chunk.id})</span>
                                                    <span>Page {chunk.page_number ?? 'N/A'} • {chunk.content.length} chars</span>
                                                </div>
                                                <p className="text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">{chunk.content}</p>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-between p-4 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/50 rounded-b-2xl">
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => { handleReprocess(inspectDoc); setInspectDoc(null) }}
                                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-zinc-700 hover:bg-white dark:hover:bg-zinc-800"
                                >
                                    <RotateCcw size={14} /> {inspectDoc.status === 'Failed' ? 'Retry Processing' : 'Reprocess Document'}
                                </button>
                                {inspectDoc.file_type === 'pdf' && inspectDoc.status === 'Indexed' && (
                                    <button
                                        onClick={() => { setInspectDoc(null); navigate(`/documents/${inspectDoc.id}/viewer`) }}
                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                                    >
                                        <MessageSquare size={14} /> Open Split Workspace
                                    </button>
                                )}
                            </div>
                            <button
                                onClick={() => handleDelete(inspectDoc.id)}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                            >
                                <Trash2 size={14} /> Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
