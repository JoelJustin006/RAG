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
import GlassCard from '../components/ui/GlassCard'
import { Button } from '../components/ui/button'
import EmptyState from '../components/ui/EmptyState'
import { CardSkeleton } from '../components/ui/Skeleton'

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

    const [showCreate, setShowCreate] = useState(false)
    const [newName, setNewName] = useState('')
    const [newDesc, setNewDesc] = useState('')
    const [createError, setCreateError] = useState('')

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

    useEffect(() => { loadCollections(false) }, [])
    useEffect(() => { if (selectedId) loadDetail(selectedId, searchQuery) }, [selectedId, searchQuery])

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
        setSelectedDocIds(prev => prev.includes(docId) ? prev.filter(id => id !== docId) : [...prev, docId])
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
        <div className="max-w-6xl mx-auto space-y-6 motion-cinematic-enter">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Collections</h1>
                    <p className="text-[var(--text-secondary)] mt-1 text-sm">
                        Organize your uploaded documents into separate knowledge spaces.
                    </p>
                </div>
                <Button variant="aurora" onClick={() => { setCreateError(''); setShowCreate(true) }}>
                    <Plus size={16} /> New Collection
                </Button>
            </div>

            {loadingList ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4 space-y-3"><CardSkeleton lines={3} /><CardSkeleton lines={3} /></div>
                    <div className="lg:col-span-8"><CardSkeleton lines={6} /></div>
                </div>
            ) : collections.length === 0 ? (
                <EmptyState
                    icon={FolderOpen}
                    title="No collections yet"
                    description="Create a collection like College Notes, Semester 5, or AI Research to organize your documents and chat within focused spaces."
                    action={
                        <Button variant="aurora" onClick={() => setShowCreate(true)}>
                            <Plus size={15} /> Create your first collection
                        </Button>
                    }
                />
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-4 space-y-3">
                        {collections.map(col => (
                            <GlassCard
                                key={col.id}
                                interactive
                                onClick={() => { setSelectedId(col.id); setSearchQuery('') }}
                                className={`p-4 cursor-pointer ${
                                    selectedId === col.id ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/10' : ''
                                }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <FolderOpen size={18} className="text-[var(--accent-cyan)] shrink-0" />
                                        <h3 className="font-semibold truncate">{col.name}</h3>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                                        <button onClick={() => handleRename(col)} className="p-1 text-[var(--text-muted)] hover:text-[var(--accent-primary)] rounded cursor-pointer" title="Rename">
                                            <Edit2 size={14} />
                                        </button>
                                        <button onClick={() => handleDelete(col)} className="p-1 text-[var(--text-muted)] hover:text-rose-500 rounded cursor-pointer" title="Delete">
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                                {col.description && (
                                    <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{col.description}</p>
                                )}
                                <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] mt-3">
                                    <span>{col.document_count} docs</span>
                                    <span>•</span>
                                    <span>{col.total_chunks} chunks</span>
                                    <span>•</span>
                                    <span>{formatSize(col.total_size)}</span>
                                </div>
                                {col.recent_documents?.length > 0 && (
                                    <div className="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)]">
                                        <p className="text-[11px] font-medium text-[var(--text-muted)] mb-1">Recently added</p>
                                        <div className="flex flex-wrap gap-1">
                                            {col.recent_documents.map(rd => (
                                                <span key={rd.id} className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--surface-secondary)] text-[var(--text-secondary)] truncate max-w-[140px]">
                                                    {rd.original_filename}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </GlassCard>
                        ))}
                    </div>

                    <GlassCard className="lg:col-span-8 p-6 flex flex-col">
                        {selectedDetail ? (
                            <>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
                                    <div>
                                        <h2 className="text-xl font-bold">{selectedDetail.name}</h2>
                                        {selectedDetail.description && (
                                            <p className="text-sm text-[var(--text-secondary)] mt-0.5">{selectedDetail.description}</p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Button variant="outline" size="sm" onClick={openAddDocsModal}>
                                            <Plus size={14} /> Add Documents
                                        </Button>
                                        <Button variant="aurora" size="sm" onClick={handleChatWithCollection} disabled={selectedDetail.indexed_count === 0}>
                                            <MessageSquare size={14} /> Chat with Collection
                                        </Button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5">
                                    <StatBox icon={<FileText size={15} className="text-[var(--accent-primary)]" />} label="Documents" value={selectedDetail.document_count} />
                                    <StatBox icon={<Check size={15} className="text-emerald-500" />} label="Indexed" value={selectedDetail.indexed_count} />
                                    <StatBox icon={<Database size={15} className="text-[var(--accent-cyan)]" />} label="Total Chunks" value={selectedDetail.total_chunks} />
                                    <StatBox icon={<HardDrive size={15} className="text-amber-500" />} label="Total Size" value={formatSize(selectedDetail.total_size)} />
                                </div>

                                <div className="relative mb-4">
                                    <Search size={15} className="absolute left-3 top-2.5 text-[var(--text-muted)]" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search within this collection..."
                                        className="aurora-input w-full pl-9 pr-3 py-2 text-sm rounded-xl"
                                    />
                                </div>

                                {loadingDetail ? (
                                    <div className="py-10 text-center text-[var(--text-muted)] text-sm flex items-center justify-center gap-2">
                                        <Loader2 size={16} className="animate-spin" /> Loading documents...
                                    </div>
                                ) : selectedDetail.documents.length === 0 ? (
                                    <div className="py-12 text-center text-[var(--text-muted)] text-sm border border-dashed border-[var(--border-subtle)] rounded-xl">
                                        {searchQuery ? 'No documents in this collection match your search.' : 'No documents in this collection yet. Click "Add Documents" to assign files.'}
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {selectedDetail.documents.map(doc => (
                                            <div key={doc.id} className="motion-minimal-row flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/55">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <FileText size={17} className="text-[var(--accent-primary)] shrink-0" />
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-medium truncate">{doc.original_filename}</p>
                                                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] mt-0.5">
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
                                                        <Button variant="glass" size="xs" onClick={() => navigate(`/documents/${doc.id}/viewer`)}>
                                                            View
                                                        </Button>
                                                    )}
                                                    <button onClick={() => handleRemoveDoc(doc.id)} className="p-1.5 text-[var(--text-muted)] hover:text-rose-500 rounded-lg cursor-pointer" title="Remove from collection">
                                                        <X size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        ) : null}
                    </GlassCard>
                </div>
            )}

            {showCreate && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <GlassCard variant="elevated" className="max-w-md w-full p-6 space-y-4 motion-cinematic-enter">
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h2 className="text-lg font-semibold">Create Collection</h2>
                                <button type="button" onClick={() => setShowCreate(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">
                                    <X size={18} />
                                </button>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Collection Name</label>
                                <input
                                    type="text"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    placeholder="e.g., Semester 5"
                                    className="aurora-input w-full px-3 py-2 text-sm rounded-xl"
                                    autoFocus
                                />
                                <div className="flex flex-wrap gap-1.5 mt-2">
                                    {SUGGESTED_NAMES.map(s => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() => setNewName(s)}
                                            className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] border border-[var(--border-subtle)] cursor-pointer"
                                        >
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Description (optional)</label>
                                <textarea
                                    value={newDesc}
                                    onChange={(e) => setNewDesc(e.target.value)}
                                    rows={2}
                                    placeholder="What documents belong in this knowledge space?"
                                    className="aurora-input w-full px-3 py-2 text-sm rounded-xl resize-none"
                                />
                            </div>

                            {createError && <p className="text-xs text-rose-500">{createError}</p>}

                            <div className="flex justify-end gap-2 pt-2">
                                <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button>
                                <Button type="submit" variant="aurora">Create</Button>
                            </div>
                        </form>
                    </GlassCard>
                </div>
            )}

            {showAddDocs && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <GlassCard variant="elevated" className="max-w-lg w-full max-h-[80vh] flex flex-col motion-cinematic-enter">
                        <div className="flex items-center justify-between p-5 border-b border-[var(--border-subtle)]">
                            <h2 className="text-lg font-semibold">Add Documents to {selectedDetail?.name}</h2>
                            <button onClick={() => setShowAddDocs(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-5 space-y-2">
                            {availableDocs.length === 0 ? (
                                <p className="text-sm text-[var(--text-muted)] text-center py-8">
                                    All uploaded documents are already in this collection (or no documents uploaded yet).
                                </p>
                            ) : (
                                availableDocs.map(doc => (
                                    <label
                                        key={doc.id}
                                        className="motion-minimal-row flex items-center justify-between p-3 rounded-xl border border-[var(--border-subtle)] cursor-pointer hover:bg-[var(--surface-secondary)]/60"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={selectedDocIds.includes(doc.id)}
                                                onChange={() => toggleDocSelection(doc.id)}
                                                className="rounded accent-[var(--accent-primary)]"
                                            />
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium truncate">{doc.original_filename}</p>
                                                <p className="text-xs text-[var(--text-muted)]">{doc.file_type.toUpperCase()} • {doc.chunk_count} chunks • {doc.status}</p>
                                            </div>
                                        </div>
                                    </label>
                                ))
                            )}
                        </div>
                        <div className="flex justify-end gap-2 p-4 border-t border-[var(--border-subtle)]">
                            <Button variant="ghost" onClick={() => setShowAddDocs(false)}>Cancel</Button>
                            <Button variant="aurora" onClick={handleAddSelectedDocs} disabled={selectedDocIds.length === 0}>
                                Add Selected ({selectedDocIds.length})
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            )}
        </div>
    )
}

function StatBox({ icon, label, value }) {
    return (
        <div className="p-3 rounded-xl bg-[var(--surface-secondary)]/75 border border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] mb-1">
                {icon}
                <span>{label}</span>
            </div>
            <p className="text-base font-semibold">{value}</p>
        </div>
    )
}
