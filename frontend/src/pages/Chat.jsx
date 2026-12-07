import { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import {
    Send, Bot, Plus, MessageSquare, Trash2, Edit2,
    Copy, RotateCw, Square, Check, FileText, ChevronDown, Cpu, FolderOpen, Sparkles
} from 'lucide-react'
import { getDocuments, getCollections, getSettings, renameChat, deleteChat } from '../services/api'
import { useChat } from '../context/ChatContext'
import StatusBadge from '../components/ui/StatusBadge'
import { Button } from '../components/ui/button'

export default function Chat() {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const initialChatId = searchParams.get('id')

    const {
        messages, chatId, isLoading, chats,
        sendMessage, editMessage, stopGeneration, newChat, loadChat, refreshChats
    } = useChat()

    const [documents, setDocuments] = useState([])
    const [selectedDocId, setSelectedDocId] = useState('')
    const [collections, setCollections] = useState([])
    const [selectedCollectionId, setSelectedCollectionId] = useState(searchParams.get('collection') || '')
    const [activeModel, setActiveModel] = useState('llama3.2:3b')
    const [input, setInput] = useState('')
    const [copiedId, setCopiedId] = useState(null)
    const [copyErrorId, setCopyErrorId] = useState(null)
    const [feedback, setFeedback] = useState({})
    const [editingIdx, setEditingIdx] = useState(null)
    const [editingText, setEditingText] = useState('')
    const [editError, setEditError] = useState('')

    const messagesEndRef = useRef(null)
    const textareaRef = useRef(null)
    const editTextareaRef = useRef(null)

    useEffect(() => {
        if (initialChatId) {
            if (parseInt(initialChatId) !== chatId) {
                loadChat(initialChatId)
            }
        } else if (chatId) {
            navigate(`/chat?id=${chatId}`, { replace: true })
        }
    }, [initialChatId, chatId, navigate])

    useEffect(() => {
        getDocuments().then(docsData => {
            setDocuments(docsData.filter(d => d.status === 'Indexed'))
        }).catch(() => {})
        getCollections().then(setCollections).catch(() => {})
        getSettings().then(s => {
            if (s?.ollama?.generation_model) setActiveModel(s.ollama.generation_model)
        }).catch(() => {})
    }, [])

    useEffect(() => {
        const colParam = searchParams.get('collection')
        if (colParam) {
            setSelectedCollectionId(colParam)
            setSelectedDocId('')
        }
        const prefill = searchParams.get('q') || sessionStorage.getItem('rag_pending_question')
        if (prefill) {
            setInput(prefill)
            sessionStorage.removeItem('rag_pending_question')
        }
    }, [searchParams])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }, [messages, isLoading])

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto'
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`
        }
    }, [input])

    useEffect(() => {
        setEditingIdx(null)
        setEditingText('')
        setEditError('')
    }, [chatId])

    useEffect(() => {
        if (editingIdx !== null && editTextareaRef.current) {
            editTextareaRef.current.focus()
            editTextareaRef.current.style.height = 'auto'
            editTextareaRef.current.style.height = `${Math.min(editTextareaRef.current.scrollHeight, 260)}px`
        }
    }, [editingIdx, editingText])

    const handleNewChatClick = () => {
        navigate('/chat')
        newChat()
        setSelectedDocId('')
    }

    const handleRename = async (e, id, currentTitle) => {
        e.preventDefault(); e.stopPropagation();
        const newTitle = prompt("Rename conversation:", currentTitle)
        if (newTitle && newTitle !== currentTitle) {
            await renameChat(id, newTitle)
            refreshChats()
        }
    }

    const handleDelete = async (e, id) => {
        e.preventDefault(); e.stopPropagation();
        if (confirm("Delete this conversation?")) {
            await deleteChat(id)
            if (chatId === id) handleNewChatClick()
            refreshChats()
        }
    }

    const handleSubmit = async (e, isRegenerate = false) => {
        e.preventDefault()
        if ((!input.trim() && !isRegenerate) || isLoading) return

        const userQuery = isRegenerate
            ? [...messages].reverse().find(m => m.role === 'user')?.content
            : input.trim()

        if (!userQuery) return
        if (!isRegenerate) setInput('')

        await sendMessage(
            userQuery,
            selectedDocId ? parseInt(selectedDocId) : null,
            selectedCollectionId ? parseInt(selectedCollectionId) : null
        )

        if (!initialChatId && chatId) {
            navigate(`/chat?id=${chatId}`, { replace: true })
        }
    }

    const copyToClipboard = async (text, id) => {
        const plainText = typeof text === 'string' ? text : String(text ?? '')
        let copied = false

        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(plainText)
                copied = true
            } catch {
                copied = false
            }
        }

        if (!copied) {
            try {
                const helper = document.createElement('textarea')
                helper.value = plainText
                helper.setAttribute('readonly', '')
                helper.style.position = 'fixed'
                helper.style.opacity = '0'
                helper.style.pointerEvents = 'none'
                document.body.appendChild(helper)
                helper.select()
                copied = document.execCommand('copy')
                document.body.removeChild(helper)
            } catch {
                copied = false
            }
        }

        if (copied) {
            setCopyErrorId(null)
            setCopiedId(id)
            setTimeout(() => setCopiedId(prev => (prev === id ? null : prev)), 2000)
        } else {
            setCopyErrorId(id)
            setTimeout(() => setCopyErrorId(prev => (prev === id ? null : prev)), 2500)
        }
    }

    const startEditing = (idx, content) => {
        if (isLoading) return
        setEditingIdx(idx)
        setEditingText(content)
        setEditError('')
    }

    const cancelEditing = () => {
        setEditingIdx(null)
        setEditingText('')
        setEditError('')
    }

    const saveEditing = async (idx) => {
        const trimmed = editingText.trim()
        if (!trimmed || isLoading) return
        setEditingIdx(null)
        setEditingText('')
        setEditError('')
        try {
            await editMessage(
                idx,
                trimmed,
                selectedDocId ? parseInt(selectedDocId) : null,
                selectedCollectionId ? parseInt(selectedCollectionId) : null
            )
            if (!initialChatId && chatId) {
                navigate(`/chat?id=${chatId}`, { replace: true })
            }
        } catch (err) {
            setEditingIdx(idx)
            setEditingText(trimmed)
            setEditError(err?.response?.data?.error || err?.message || 'Failed to update message.')
        }
    }

    return (
        <div className="flex h-[calc(100vh-4rem)] -m-4 sm:-m-6 md:-m-8 overflow-hidden">
            {/* Conversation Sidebar */}
            <div className="w-64 aurora-glass border-y-0 border-l-0 rounded-none hidden md:flex flex-col shrink-0">
                <div className="p-3 border-b border-[var(--border-subtle)]">
                    <Button variant="glass" className="w-full" onClick={handleNewChatClick}>
                        <Plus size={16} /> New Chat
                    </Button>
                </div>
                <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mt-1 mb-2">
                        Recent Chats
                    </p>
                    {chats.map(chat => (
                        <div
                            key={chat.id}
                            onClick={() => navigate(`/chat?id=${chat.id}`)}
                            className={`motion-minimal-row group flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer border ${
                                chatId === chat.id
                                    ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)] border-[var(--accent-primary)]/30'
                                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]/70 hover:text-[var(--text-primary)]'
                            }`}
                        >
                            <div className="flex items-center gap-2 overflow-hidden truncate">
                                <MessageSquare size={14} className="shrink-0 opacity-75" />
                                <span className="truncate">{chat.title}</span>
                            </div>
                            <div className="hidden group-hover:flex items-center gap-1 shrink-0 ml-1">
                                <button onClick={(e) => handleRename(e, chat.id, chat.title)} className="p-1 hover:text-[var(--accent-primary)] cursor-pointer"><Edit2 size={12} /></button>
                                <button onClick={(e) => handleDelete(e, chat.id)} className="p-1 hover:text-rose-500 cursor-pointer"><Trash2 size={12} /></button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col h-full min-w-0">
                <div className="h-14 aurora-glass border-x-0 border-t-0 rounded-none flex items-center px-4 justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <h1 className="font-semibold text-sm sm:text-base hidden sm:block">AI Chat</h1>
                        <StatusBadge tone="ai" pulse={isLoading} dot={isLoading}>
                            <Cpu size={13} /> {activeModel}
                        </StatusBadge>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <FolderOpen size={14} className="text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none" />
                            <select
                                value={selectedCollectionId}
                                onChange={(e) => {
                                    setSelectedCollectionId(e.target.value)
                                    if (e.target.value) setSelectedDocId('')
                                }}
                                className="aurora-input pl-8 pr-7 py-1.5 text-xs rounded-xl appearance-none cursor-pointer max-w-[165px] truncate"
                            >
                                <option value="">All Collections</option>
                                {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            <ChevronDown size={13} className="text-[var(--text-muted)] absolute right-2.5 top-2.5 pointer-events-none" />
                        </div>

                        <div className="relative">
                            <FileText size={14} className="text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none" />
                            <select
                                value={selectedDocId}
                                onChange={(e) => {
                                    setSelectedDocId(e.target.value)
                                    if (e.target.value) setSelectedCollectionId('')
                                }}
                                className="aurora-input pl-8 pr-7 py-1.5 text-xs rounded-xl appearance-none cursor-pointer max-w-[180px] truncate"
                            >
                                <option value="">All Documents</option>
                                {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                            </select>
                            <ChevronDown size={13} className="text-[var(--text-muted)] absolute right-2.5 top-2.5 pointer-events-none" />
                        </div>
                    </div>
                </div>

                {/* Message Feed */}
                <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
                    {messages.length === 0 ? (
                        <div className="text-center mt-24 max-w-md mx-auto motion-cinematic-enter">
                            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#695CE7]/20 via-[#648CFF]/20 to-[#42D6E8]/20 border border-[var(--accent-primary)]/30 flex items-center justify-center text-[var(--accent-primary)] shadow-[0_0_28px_-6px_rgba(139,124,255,0.45)]">
                                <Sparkles size={26} />
                            </div>
                            <h2 className="text-xl font-semibold mb-2">How can I help you today?</h2>
                            <p className="text-sm text-[var(--text-secondary)]">
                                Ask a question across all your indexed documents, or scope to a collection or file above.
                            </p>
                        </div>
                    ) : (
                        messages.map((msg, idx) => (
                            <div key={idx} className={`flex gap-3.5 max-w-4xl mx-auto ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {msg.role === 'assistant' && (
                                    <div className={`w-8 h-8 rounded-xl bg-gradient-to-br from-[#695CE7] via-[#648CFF] to-[#42D6E8] flex items-center justify-center shrink-0 mt-1 shadow-sm ${msg.isStreaming ? 'motion-ai-pulse' : ''}`}>
                                        <Bot className="w-4 h-4 text-white" />
                                    </div>
                                )}

                                <div className={`max-w-[85%] flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                    <div
                                        className={`rounded-2xl px-5 py-3.5 ${
                                            msg.role === 'user'
                                                ? 'bg-gradient-to-r from-[#695CE7] to-[#648CFF] text-white rounded-br-sm shadow-[0_8px_22px_-6px_rgba(105,92,231,0.55)]'
                                                : msg.isError
                                                    ? 'bg-rose-500/12 border border-rose-500/30 text-rose-600 dark:text-rose-300 rounded-bl-sm'
                                                    : 'aurora-glass rounded-bl-sm'
                                        }`}
                                    >
                                        {msg.role === 'user' && editingIdx === idx ? (
                                            <div className="flex flex-col gap-2.5 min-w-[260px] sm:min-w-[380px]">
                                                <textarea
                                                    ref={editTextareaRef}
                                                    value={editingText}
                                                    onChange={(e) => setEditingText(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Escape') {
                                                            e.preventDefault()
                                                            cancelEditing()
                                                        } else if (e.key === 'Enter' && !e.shiftKey) {
                                                            e.preventDefault()
                                                            saveEditing(idx)
                                                        }
                                                    }}
                                                    rows={2}
                                                    aria-label="Edit message"
                                                    className="w-full bg-black/25 text-white placeholder:text-white/60 border border-white/25 rounded-xl px-3 py-2 text-sm leading-relaxed focus:outline-none focus:border-white/60 resize-none"
                                                />
                                                {editError && (
                                                    <p className="text-xs text-rose-200 bg-rose-950/50 border border-rose-300/30 rounded-lg px-2.5 py-1">
                                                        {editError}
                                                    </p>
                                                )}
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={cancelEditing}
                                                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                                                    >
                                                        Cancel
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => saveEditing(idx)}
                                                        disabled={!editingText.trim() || isLoading}
                                                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#121024] hover:bg-white/90 disabled:opacity-50 transition-colors cursor-pointer"
                                                    >
                                                        Save
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className={`prose prose-sm dark:prose-invert max-w-none ${msg.role === 'user' ? 'text-white prose-p:text-white' : ''} prose-pre:bg-[#09090B] prose-pre:text-zinc-100 prose-pre:border prose-pre:border-white/10 prose-pre:p-4 prose-pre:rounded-2xl`}>
                                                <ReactMarkdown>{msg.content}</ReactMarkdown>
                                                {msg.isStreaming && (
                                                    <span className="inline-block w-1.5 h-4 ml-1 bg-[var(--accent-cyan)] animate-pulse align-middle rounded-sm" />
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {msg.role === 'user' && editingIdx !== idx && (
                                        <div className="flex items-center gap-1 mt-1.5">
                                            <button
                                                type="button"
                                                onClick={() => copyToClipboard(msg.content, idx)}
                                                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--surface-secondary)] cursor-pointer transition-colors"
                                                title="Copy"
                                                aria-label={copiedId === idx ? 'Copied!' : 'Copy message'}
                                            >
                                                {copiedId === idx ? (
                                                    <>
                                                        <Check size={13} className="text-emerald-500" />
                                                        <span className="text-emerald-500 font-medium">Copied!</span>
                                                    </>
                                                ) : copyErrorId === idx ? (
                                                    <span className="text-rose-400 font-medium">Copy failed</span>
                                                ) : (
                                                    <>
                                                        <Copy size={13} />
                                                        <span>Copy</span>
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => startEditing(idx, msg.content)}
                                                disabled={isLoading}
                                                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--surface-secondary)] disabled:opacity-40 cursor-pointer transition-colors"
                                                title="Edit message"
                                                aria-label="Edit message"
                                            >
                                                <Edit2 size={13} />
                                                <span>Edit</span>
                                            </button>
                                        </div>
                                    )}

                                    {msg.role === 'assistant' && !msg.isStreaming && !msg.isError && (
                                        <div className="flex items-center gap-1 mt-2">
                                            <button
                                                type="button"
                                                onClick={() => copyToClipboard(msg.content, idx)}
                                                className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--surface-secondary)] cursor-pointer transition-colors"
                                                title="Copy"
                                                aria-label={copiedId === idx ? 'Copied!' : 'Copy response'}
                                            >
                                                {copiedId === idx ? (
                                                    <>
                                                        <Check size={14} className="text-emerald-500" />
                                                        <span className="text-emerald-500 font-medium">Copied!</span>
                                                    </>
                                                ) : copyErrorId === idx ? (
                                                    <span className="text-rose-400 font-medium">Copy failed</span>
                                                ) : (
                                                    <Copy size={14} />
                                                )}
                                            </button>
                                            <button type="button" onClick={(e) => handleSubmit(e, true)} className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--surface-secondary)] cursor-pointer" title="Regenerate">
                                                <RotateCw size={14} />
                                            </button>
                                            <div className="w-px h-3 bg-[var(--border-subtle)] mx-1" />
                                            <button type="button" onClick={() => setFeedback({ ...feedback, [idx]: 'up' })} className={`p-1.5 rounded-lg cursor-pointer ${feedback[idx] === 'up' ? 'text-emerald-500' : 'text-[var(--text-muted)] hover:text-emerald-500'}`}>👍</button>
                                            <button type="button" onClick={() => setFeedback({ ...feedback, [idx]: 'down' })} className={`p-1.5 rounded-lg cursor-pointer ${feedback[idx] === 'down' ? 'text-rose-500' : 'text-[var(--text-muted)] hover:text-rose-500'}`}>👎</button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Floating Glass Chat Composer */}
                <div className="p-4 pt-2">
                    <form
                        onSubmit={handleSubmit}
                        className="max-w-3xl mx-auto aurora-glass-elevated rounded-2xl p-2 flex items-end gap-2 focus-within:border-[var(--border-hover)] transition-colors"
                    >
                        <textarea
                            ref={textareaRef}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); } }}
                            placeholder={selectedDocId ? "Ask about this document..." : "Ask a question about your knowledge..."}
                            disabled={isLoading}
                            rows={1}
                            className="w-full bg-transparent px-3 py-2 text-sm focus:outline-none resize-none overflow-y-auto max-h-32 text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                            style={{ minHeight: '44px' }}
                        />
                        {isLoading ? (
                            <Button type="button" variant="destructive" size="sm" onClick={stopGeneration} className="mb-0.5 mr-0.5 shrink-0">
                                <Square size={12} className="fill-current" /> Stop
                            </Button>
                        ) : (
                            <Button type="submit" variant="aurora" size="icon" disabled={!input.trim()} className="mb-0.5 mr-0.5 shrink-0">
                                <Send size={17} />
                            </Button>
                        )}
                    </form>
                </div>
            </div>
        </div>
    )
}
