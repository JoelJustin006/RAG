import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    Search as SearchIcon, Sparkles, FileText, FolderOpen,
    ExternalLink, ChevronLeft, ChevronRight, Loader2, AlertCircle, SlidersHorizontal
} from 'lucide-react'
import { searchKnowledgeBase, getDocuments, getCollections } from '../services/api'

const EXAMPLE_QUERIES = [
    'Explain heuristic search.',
    'Find information about artificial neural networks.',
    'Where is database normalization explained?',
    'Find the section discussing cybersecurity threats.',
]

export default function Search() {
    const navigate = useNavigate()

    const [query, setQuery] = useState('')
    const [submittedQuery, setSubmittedQuery] = useState('')
    const [mode, setMode] = useState('semantic') // 'semantic' | 'keyword'
    const [collectionId, setCollectionId] = useState('')
    const [documentId, setDocumentId] = useState('')
    const [fileType, setFileType] = useState('all')
    const [page, setPage] = useState(1)
    const perPage = 8

    const [documents, setDocuments] = useState([])
    const [collections, setCollections] = useState([])

    const [results, setResults] = useState([])
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(0)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        getDocuments().then(docs => setDocuments(docs.filter(d => d.status === 'Indexed'))).catch(() => {})
        getCollections().then(setCollections).catch(() => {})
    }, [])

    const runSearch = async (targetQuery, targetPage = 1, targetMode = mode) => {
        const clean = (targetQuery || '').trim()
        if (!clean) return

        setIsLoading(true)
        setError('')
        setSubmittedQuery(clean)
        setPage(targetPage)

        try {
            const data = await searchKnowledgeBase({
                query: clean,
                mode: targetMode,
                collection_id: collectionId ? parseInt(collectionId, 10) : null,
                document_id: documentId ? parseInt(documentId, 10) : null,
                file_type: fileType,
                page: targetPage,
                per_page: perPage,
            })
            setResults(data.results || [])
            setTotal(data.total || 0)
            setTotalPages(data.total_pages || 0)
        } catch (err) {
            setError(err.response?.data?.error || err.message || 'Search failed.')
            setResults([])
            setTotal(0)
            setTotalPages(0)
        } finally {
            setIsLoading(false)
        }
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        runSearch(query, 1, mode)
    }

    const handleExampleClick = (example) => {
        setQuery(example)
        runSearch(example, 1, mode)
    }

    const handleModeChange = (nextMode) => {
        setMode(nextMode)
        if (submittedQuery) {
            runSearch(submittedQuery, 1, nextMode)
        }
    }

    const handleOpenDocument = (item) => {
        if (item.file_type === 'pdf') {
            const pageParam = item.page_number ? `?page=${item.page_number}` : ''
            navigate(`/documents/${item.document_id}/viewer${pageParam}`)
        } else {
            navigate('/documents')
        }
    }

    const formatRelevance = (score, currentMode) => {
        if (currentMode === 'semantic') {
            return `${Math.round(Math.min(1, Math.max(0, score)) * 100)}% match`
        }
        return `Score ${score.toFixed(2)}`
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-300">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Semantic Search</h1>
                <p className="text-slate-500 dark:text-zinc-400 mt-1">
                    Search across your uploaded documents by meaning using Ollama embeddings and pgvector.
                </p>
            </div>

            {/* Search Form & Filters */}
            <form onSubmit={handleSubmit} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 space-y-4 shadow-sm">
                <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                        <SearchIcon size={18} className="absolute left-3.5 top-3 text-slate-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Ask a natural language query or search keywords..."
                            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={isLoading || !query.trim()}
                        className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-zinc-800 text-white text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2 shrink-0"
                    >
                        {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                        Search
                    </button>
                </div>

                {/* Mode & Filters */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-900 p-1 rounded-lg">
                        <button
                            type="button"
                            onClick={() => handleModeChange('semantic')}
                            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'semantic' ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                        >
                            Semantic (pgvector)
                        </button>
                        <button
                            type="button"
                            onClick={() => handleModeChange('keyword')}
                            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${mode === 'keyword' ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                        >
                            Keyword
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <SlidersHorizontal size={14} className="text-slate-400" />
                        <select
                            value={collectionId}
                            onChange={(e) => {
                                setCollectionId(e.target.value)
                                if (e.target.value) setDocumentId('')
                            }}
                            className="text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                        >
                            <option value="">All Collections</option>
                            {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>

                        <select
                            value={documentId}
                            onChange={(e) => {
                                setDocumentId(e.target.value)
                                if (e.target.value) setCollectionId('')
                            }}
                            className="text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none max-w-[180px]"
                        >
                            <option value="">All Documents</option>
                            {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                        </select>

                        <select
                            value={fileType}
                            onChange={(e) => setFileType(e.target.value)}
                            className="text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 outline-none"
                        >
                            <option value="all">All Types</option>
                            <option value="pdf">PDF</option>
                            <option value="docx">DOCX</option>
                            <option value="txt">TXT</option>
                            <option value="md">MD</option>
                        </select>
                    </div>
                </div>
            </form>

            {/* Example Queries */}
            {!submittedQuery && (
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400">Try:</span>
                    {EXAMPLE_QUERIES.map(ex => (
                        <button
                            key={ex}
                            onClick={() => handleExampleClick(ex)}
                            className="text-xs px-3 py-1.5 rounded-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-indigo-400 hover:text-indigo-600 transition-colors"
                        >
                            {ex}
                        </button>
                    ))}
                </div>
            )}

            {/* Error State */}
            {error && (
                <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-400">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                </div>
            )}

            {/* Results */}
            {submittedQuery && !isLoading && !error && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>
                            {total} result{total === 1 ? '' : 's'} for <strong className="text-slate-700 dark:text-zinc-300">"{submittedQuery}"</strong> ({mode} mode)
                        </span>
                        {totalPages > 1 && <span>Page {page} of {totalPages}</span>}
                    </div>

                    {results.length === 0 ? (
                        <div className="text-center py-14 bg-white dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800">
                            <FileText className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                            <p className="text-sm text-slate-500">No matching document passages found.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {results.map((item) => (
                                <div
                                    key={item.chunk_id}
                                    className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm hover:border-indigo-300 transition-colors"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <FileText size={16} className="text-indigo-500 shrink-0" />
                                            <span className="font-semibold text-sm text-slate-900 dark:text-zinc-100 truncate">
                                                {item.document_name}
                                            </span>
                                            <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400">
                                                {item.file_type}
                                            </span>
                                            {item.page_number && (
                                                <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-medium">
                                                    Page {item.page_number}
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-3 shrink-0">
                                            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
                                                {formatRelevance(item.relevance_score, mode)}
                                            </span>
                                            <button
                                                onClick={() => handleOpenDocument(item)}
                                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                            >
                                                Open Document <ExternalLink size={13} />
                                            </button>
                                        </div>
                                    </div>

                                    <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line line-clamp-4">
                                        {item.content}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between pt-2">
                            <button
                                onClick={() => runSearch(submittedQuery, page - 1, mode)}
                                disabled={page <= 1 || isLoading}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 disabled:opacity-50"
                            >
                                <ChevronLeft size={14} /> Previous
                            </button>
                            <span className="text-xs text-slate-500">Page {page} of {totalPages}</span>
                            <button
                                onClick={() => runSearch(submittedQuery, page + 1, mode)}
                                disabled={page >= totalPages || isLoading}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 disabled:opacity-50"
                            >
                                Next <ChevronRight size={14} />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
