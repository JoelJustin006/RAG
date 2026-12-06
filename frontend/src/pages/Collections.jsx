import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    FolderOpen, Plus, Edit2, Trash2, Search, FileText,
    MessageSquare, Database, HardDrive, Clock, X, Check, Loader2
} from 'lucide-react'
import {
    getCollections, createCollection, getCollection, renameCollection,
    deleteCollection, addDocumentsToCollection, removeDocumentFromCollection,
    getDocuments
} from '../services/api'
import { useChat } from '../context/ChatContext'

const SUGGESTED_NAMES = [
    'College Notes',
    'Semester 5',
    'AI Research',
    'Project Documentation',
    'Personal Knowledge',
    'Programming Notes',
]

export default function Collections() {
    const navigate = useNavigate()
    const { newChat } = useChat()

    const [collections, setCollections] = useState([])
    const [selectedId, setSelectedId] = useState(null)
    const [selectedDetail, setSelectedDetail] = useState(null)
    const [loadingList, setLoadingList] = useState(true)
    const [loadingDetail, setLoadingDetail] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')

    // Create collection modal
    const [showCreate, setShowCreate] = useState(false)
    const [newName, setNewName] = useState('')
    const [newDesc, setNewDesc] = useState('')
    const [createError, setCreateError] = useState('')

    // Add documents modal
    const [showAddDocs, setShowAddDocs] = useState(false)
    const [allDocs, setAllDocs] = useState([])
    const [selectedDocIds, setSelectedDocIds] = useState([])

    const loadCollections = async (keepSelection = true) => {
        setLoadingList(true)
        try {
            const data = await getCollections()
            setCollections(data)
            if (data.length > 0 && (!keepSelection || !selectedId || !data.some(c => c.id === selectedId))) {
                setSelectedId(data[0].id)
            } else if (data.length === 0) {
                setSelectedId(null)
                setSelectedDetail(null)
            }
        } catch (err) {
            console.error(err)
        } finally {
            setLoadingList(false)
        }
    }

    const loadDetail = async (id, q = '') => {
        if (!id) return
        setLoadingDetail(true)
        try {
            const data = await getCollection(id, q)
            setSelectedDetail(data)
        } catch (err) {
            console.error(err)
        } finally {
            setLoadingDetail(false)
        }
    }

    useEffect(() => {
        loadCollections(false)
    }, [])

    useEffect(() => {
        if (selectedId) {
            loadDetail(selectedId, searchQuery)
        }
    }, [selectedId, searchQuery])

    const handleCreate = async (e) => {
        e.preventDefault()
        setCreateError('')
        if (!newName.trim()) {
            setCreateError('Please enter a collection name.')
            return
        }
        try {
            const created = await createCollection({ name: newName.trim(), description: newDesc.trim() })
            setNewName('')
            setNewDesc('')
            setShowCreate(false)
            await loadCollections(false)
            setSelectedId(created.id)
        } catch (err) {
            setCreateError(err.response?.data?.error || 'Failed to create collection.')
        }
    }

    const handleRename = async (col) => {
        const updated = prompt('Rename collection:', col.name)
        if (!updated || !updated.trim() || updated.trim() === col.name) return
        try {
            await renameCollection(col.id, updated.trim())
            await loadCollections()
            if (selectedId === col.id) loadDetail(col.id, searchQuery)
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to rename collection.')
        }
    }

    const handleDelete = async (col) => {
        if (!confirm(`Delete collection "${col.name}"? (Your uploaded documents will not be deleted.)`)) return
        await deleteCollection(col.id)
        await loadCollections(false)
    }

    const openAddDocsModal = async () => {
        const docs = await getDocuments()
        setAllDocs(docs)
        setSelectedDocIds([])
        setShowAddDocs(true)
    }

    const availableDocs = useMemo(() => {
        const existingIds = new Set((selectedDetail?.documents || []).map(d => d.id))
        return allDocs.filter(d => !existingIds.has(d.id))
    }, [allDocs, selectedDetail])

    const toggleDocSelection = (docId) => {
        setSelectedDocIds(prev =>
            prev.includes(docId) ? prev.filter(id => id !== docId) : [...prev, docId]
        )
    }

    const handleAddSelectedDocs = async () => {
        if (selectedDocIds.length === 0 || !selectedId) return
        await addDocumentsToCollection(selectedId, selectedDocIds)
        setShowAddDocs(false)
        await loadCollections()
        await loadDetail(selectedId, searchQuery)
    }

    const handleRemoveDoc = async (docId) => {
        if (!selectedId) return
        await removeDocumentFromCollection(selectedId, docId)
        await loadCollections()
        await loadDetail(selectedId, searchQuery)
    }

    const handleChatWithCollection = () => {
        if (!selectedId) return
        newChat()
        navigate(`/chat?collection=${selectedId}`)
    }

    const formatSize = (bytes) => {
        if (!bytes) return '0 B'
        const k = 1024, sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Collections</h1>
                    <p className="text-slate-500 dark:text-zinc-400 mt-1">
                        Organize your uploaded documents into separate knowledge spaces.
                    </p>
                </div>
                <button
                    onClick={() => { setCreateError(''); setShowCreate(true) }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition-colors shadow-sm"
                >
                    <Plus size={16} /> New Collection
                </button>
            </div>

            {loadingList ? (
                <div className="flex items-center justify-center py-20 text-slate-500 gap-2">
                    <Loader2 size={20} className="animate-spin" /> Loading collections...
                </div>
            ) : collections.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-zinc-950 rounded-2xl border border-slate-200 dark:border-zinc-800 px-6">
                    <FolderOpen className="w-12 h-12 mx-auto text-indigo-500 opacity-50 mb-3" />
                    <h2 className="text-lg font-semibold mb-1">No collections yet</h2>
                    <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
                        Create a collection like College Notes, Semester 5, or AI Research to organize your documents and chat within focused knowledge spaces.
                    </p>
                    <button
                        onClick={() => setShowCreate(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg"
                    >
                        <Plus size={16} /> Create your first collection
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* LEFT: Collections List */}
                    <div className="lg:col-span-4 space-y-3">
                        {collections.map(col => (
                            <div
                                key={col.id}
                                onClick={() => { setSelectedId(col.id); setSearchQuery('') }}
                                className={`p-4 rounded-xl border cursor-pointer transition-all ${selectedId === col.id
                                    ? 'bg-indigo-50/70 dark:bg-indigo-500/10 border-indigo-400 dark:border-indigo-500 shadow-sm'
                                    : 'bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 hover:border-indigo-300'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <FolderOpen size={18} className="text-indigo-500 shrink-0" />
                                        <h3 className="font-semibold text-slate-900 dark:text-zinc-100 truncate">{col.name}</h3>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                                        <button onClick={() => handleRename(col)} className="p-1 text-slate-400 hover:text-indigo-600 rounded" title="Rename">
                                            <Edit2 size={14} />
                                        </button>
                                        <button onClick={() => handleDelete(col)} className="p-1 text-slate-400 hover:text-red-500 rounded" title="Delete">
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                                {col.description && (
                                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{col.description}</p>
                                )}
                                <div className="flex items-center gap-3 text-xs text-slate-500 mt-3">
                                    <span>{col.document_count} docs</span>
                                    <span>•</span>
                                    <span>{col.total_chunks} chunks</span>
                                    <span>•</span>
                                    <span>{formatSize(col.total_size)}</span>
                                </div>
                                {col.recent_documents?.length > 0 && (
                                    <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-zinc-800/80">
                                        <p className="text-[11px] font-medium text-slate-400 mb-1">Recently added</p>
                                        <div className="flex flex-wrap gap-1">
                                            {col.recent_documents.map(rd => (
                                                <span key={rd.id} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 truncate max-w-[140px]">
                                                    {rd.original_filename}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* RIGHT: Collection Workspace */}
                    <div className="lg:col-span-8 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 flex flex-col">
                        {selectedDetail ? (
                            <>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-zinc-800">
                                    <div>
                                        <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">{selectedDetail.name}</h2>
                                        {selectedDetail.description && (
                                            <p className="text-sm text-slate-500 mt-0.5">{selectedDetail.description}</p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            onClick={openAddDocsModal}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-900"
                                        >
                                            <Plus size={14} /> Add Documents
                                        </button>
                                        <button
                                            onClick={handleChatWithCollection}
                                            disabled={selectedDetail.indexed_count === 0}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-zinc-800 text-white"
                                        >
                                            <MessageSquare size={14} /> Chat with Collection
                                        </button>
                                    </div>
                                </div>

                                {/* Stats Row */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
                                    <StatBox icon={<FileText size={15} className="text-indigo-500" />} label="Documents" value={selectedDetail.document_count} />
                                    <StatBox icon={<Check size={15} className="text-emerald-500" />} label="Indexed" value={selectedDetail.indexed_count} />
                                    <StatBox icon={<Database size={15} className="text-purple-500" />} label="Total Chunks" value={selectedDetail.total_chunks} />
                                    <StatBox icon={<HardDrive size={15} className="text-amber-500" />} label="Total Size" value={formatSize(selectedDetail.total_size)} />
                                </div>

                                {/* Search within collection */}
                                <div className="relative mb-4">
                                    <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search within this collection..."
                                        className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>

                                {/* Documents List */}
                                {loadingDetail ? (
                                    <div className="py-10 text-center text-slate-500 text-sm">Loading documents...</div>
                                ) : selectedDetail.documents.length === 0 ? (
                                    <div className="py-12 text-center text-slate-500 text-sm border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">
                                        {searchQuery ? 'No documents in this collection match your search.' : 'No documents in this collection yet. Click "Add Documents" to assign files.'}
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {selectedDetail.documents.map(doc => (
                                            <div key={doc.id} className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <FileText size={18} className="text-indigo-500 shrink-0" />
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">{doc.original_filename}</p>
                                                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                                                            <span className="uppercase">{doc.file_type}</span>
                                                            <span>•</span>
                                                            <span>{formatSize(doc.file_size)}</span>
                                                            <span>•</span>
                                                            <span>{doc.chunk_count} chunks</span>
                                                            <span>•</span>
                                                            <span className="inline-flex items-center gap-1"><Clock size={11} /> Added {new Date(doc.added_at).toLocaleDateString()}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0 ml-3">
                                                    {doc.file_type === 'pdf' && doc.status === 'Indexed' && (
                                                        <button
                                                            onClick={() => navigate(`/documents/${doc.id}/viewer`)}
                                                            className="px-2.5 py-1 text-xs font-medium rounded-md bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100"
                                                        >
                                                            View
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => handleRemoveDoc(doc.id)}
                                                        className="p-1.5 text-slate-400 hover:text-red-500 rounded-md"
                                                        title="Remove from collection"
                                                    >
                                                        <X size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        ) : null}
                    </div>
                </div>
            )}

            {/* Create Collection Modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                    <form onSubmit={handleCreate} className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Create Collection</h2>
                            <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                                <X size={18} />
                            </button>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">Collection Name</label>
                            <input
                                type="text"
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                placeholder="e.g., Semester 5"
                                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                autoFocus
                            />
                            <div className="flex flex-wrap gap-1.5 mt-2">
                                {SUGGESTED_NAMES.map(s => (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => setNewName(s)}
                                        className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:bg-indigo-50 hover:text-indigo-600"
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1.5">Description (optional)</label>
                            <textarea
                                value={newDesc}
                                onChange={(e) => setNewDesc(e.target.value)}
                                rows={2}
                                placeholder="What documents belong in this knowledge space?"
                                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                            />
                        </div>

                        {createError && <p className="text-xs text-red-500">{createError}</p>}

                        <div className="flex justify-end gap-2 pt-2">
                            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:hover:bg-zinc-900 rounded-lg">
                                Cancel
                            </button>
                            <button type="submit" className="px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg">
                                Create
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Add Documents Modal */}
            {showAddDocs && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full max-h-[80vh] flex flex-col shadow-xl">
                        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-zinc-800">
                            <h2 className="text-lg font-semibold">Add Documents to {selectedDetail?.name}</h2>
                            <button onClick={() => setShowAddDocs(false)} className="text-slate-400 hover:text-slate-600">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-5 space-y-2">
                            {availableDocs.length === 0 ? (
                                <p className="text-sm text-slate-500 text-center py-8">
                                    All uploaded documents are already in this collection (or no documents uploaded yet).
                                </p>
                            ) : (
                                availableDocs.map(doc => (
                                    <label
                                        key={doc.id}
                                        className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-zinc-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-900"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={selectedDocIds.includes(doc.id)}
                                                onChange={() => toggleDocSelection(doc.id)}
                                                className="rounded text-indigo-600"
                                            />
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium truncate">{doc.original_filename}</p>
                                                <p className="text-xs text-slate-500">{doc.file_type.toUpperCase()} • {doc.chunk_count} chunks • {doc.status}</p>
                                            </div>
                                        </div>
                                    </label>
                                ))
                            )}
                        </div>
                        <div className="flex justify-end gap-2 p-4 border-t border-slate-200 dark:border-zinc-800">
                            <button onClick={() => setShowAddDocs(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:hover:bg-zinc-900 rounded-lg">
                                Cancel
                            </button>
                            <button
                                onClick={handleAddSelectedDocs}
                                disabled={selectedDocIds.length === 0}
                                className="px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-zinc-800 text-white rounded-lg"
                            >
                                Add Selected ({selectedDocIds.length})
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

function StatBox({ icon, label, value }) {
    return (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                {icon}
                <span>{label}</span>
            </div>
            <p className="text-base font-semibold text-slate-900 dark:text-zinc-100">{value}</p>
        </div>
    )
}
