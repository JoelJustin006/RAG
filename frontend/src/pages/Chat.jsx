import { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import {
    Send, Bot, Loader2, Plus, MessageSquare, Trash2, Edit2,
    Copy, RotateCw, Square, Check, FileText, ChevronDown, Cpu, FolderOpen
} from 'lucide-react'
import { getDocuments, getCollections, getSettings, renameChat, deleteChat } from '../services/api'
import { useChat } from '../context/ChatContext'

export default function Chat() {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const initialChatId = searchParams.get('id')

    // Global Chat State
    const {
        messages, chatId, isLoading, chats,
        sendMessage, stopGeneration, newChat, loadChat, refreshChats
    } = useChat()

    // Local UI State
    const [documents, setDocuments] = useState([])
    const [selectedDocId, setSelectedDocId] = useState('')
    const [collections, setCollections] = useState([])
    const [selectedCollectionId, setSelectedCollectionId] = useState(searchParams.get('collection') || '')
    const [activeModel, setActiveModel] = useState('llama3.2:3b')
    const [input, setInput] = useState('')
    const [copiedId, setCopiedId] = useState(null)
    const [feedback, setFeedback] = useState({})

    const messagesEndRef = useRef(null)
    const textareaRef = useRef(null)

    // Sync URL with Global State
    useEffect(() => {
        if (initialChatId) {
            // If URL has an ID, but it doesn't match our context, load it
            if (parseInt(initialChatId) !== chatId) {
                loadChat(initialChatId)
            }
        } else if (chatId) {
            // If URL has NO ID, but we have an active chat in context, update the URL to keep it alive!
            navigate(`/chat?id=${chatId}`, { replace: true })
        }
    }, [initialChatId, chatId, navigate])

    // Load documents and collections for the dropdowns
    useEffect(() => {
        getDocuments().then(docsData => {
            setDocuments(docsData.filter(d => d.status === 'Indexed'))
        })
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

    // Auto-scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }, [messages, isLoading])

    // Auto-resize textarea
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto'
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`
        }
    }, [input])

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

        // If we are regenerating, we need to remove the last AI message first
        if (isRegenerate) {
            // (Simplified: Just start a new message in this basic implementation)
        }

        await sendMessage(
            userQuery,
            selectedDocId ? parseInt(selectedDocId) : null,
            selectedCollectionId ? parseInt(selectedCollectionId) : null
        )

        // If this was a new chat, update the URL to the new ID
        if (!initialChatId && chatId) {
            navigate(`/chat?id=${chatId}`, { replace: true })
        }
    }

    const copyToClipboard = (text, id) => {
        navigator.clipboard.writeText(text)
        setCopiedId(id)
        setTimeout(() => setCopiedId(null), 2000)
    }

    return (
        <div className="flex h-[calc(100vh-4rem)] -m-8 bg-white dark:bg-zinc-950">
            {/* SIDEBAR */}
            <div className="w-64 border-r border-slate-200 dark:border-zinc-800 flex flex-col bg-slate-50 dark:bg-zinc-900/50 hidden md:flex">
                <div className="p-3">
                    <button onClick={handleNewChatClick} className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors shadow-sm">
                        <Plus size={16} /> New Chat
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto px-2 space-y-1">
                    <p className="px-2 text-xs font-semibold text-slate-500 mt-2 mb-2">Recent Chats</p>
                    {chats.map(chat => (
                        <div key={chat.id} onClick={() => navigate(`/chat?id=${chat.id}`)} className={`group flex items-center justify-between px-2 py-2 rounded-md text-sm cursor-pointer transition-colors ${chatId === chat.id ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300' : 'hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300'}`}>
                            <div className="flex items-center gap-2 overflow-hidden truncate">
                                <MessageSquare size={14} className="shrink-0 opacity-70" />
                                <span className="truncate">{chat.title}</span>
                            </div>
                            <div className="hidden group-hover:flex items-center gap-1">
                                <button onClick={(e) => handleRename(e, chat.id, chat.title)} className="p-1 hover:text-indigo-600"><Edit2 size={12} /></button>
                                <button onClick={(e) => handleDelete(e, chat.id)} className="p-1 hover:text-red-500"><Trash2 size={12} /></button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* MAIN CHAT AREA */}
            <div className="flex-1 flex flex-col h-full bg-white dark:bg-zinc-900">
                <div className="h-14 border-b border-slate-200 dark:border-zinc-800 flex items-center px-4 justify-between shrink-0">
                    <div className="flex items-center gap-4">
                        <h1 className="font-semibold text-slate-800 dark:text-slate-200 hidden sm:block">AI Chat</h1>
                        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 rounded-md text-xs font-medium border border-slate-200 dark:border-zinc-700">
                            <Cpu size={14} /> {activeModel}
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-2 relative">
                            <FolderOpen size={15} className="text-slate-400 absolute left-3 pointer-events-none" />
                            <select
                                value={selectedCollectionId}
                                onChange={(e) => {
                                    setSelectedCollectionId(e.target.value)
                                    if (e.target.value) setSelectedDocId('')
                                }}
                                className="pl-9 pr-8 py-1.5 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer text-slate-700 dark:text-zinc-300 max-w-[180px] truncate"
                            >
                                <option value="">All Collections</option>
                                {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            <ChevronDown size={14} className="text-slate-400 absolute right-3 pointer-events-none" />
                        </div>

                        <div className="flex items-center gap-2 relative">
                            <FileText size={16} className="text-slate-400 absolute left-3 pointer-events-none" />
                            <select
                                value={selectedDocId}
                                onChange={(e) => {
                                    setSelectedDocId(e.target.value)
                                    if (e.target.value) setSelectedCollectionId('')
                                }}
                                className="pl-9 pr-8 py-1.5 text-sm bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer text-slate-700 dark:text-zinc-300 max-w-[200px] truncate"
                            >
                                <option value="">All Documents</option>
                                {documents.map(d => <option key={d.id} value={d.id}>{d.original_filename}</option>)}
                            </select>
                            <ChevronDown size={14} className="text-slate-400 absolute right-3 pointer-events-none" />
                        </div>
                    </div>
                </div>

                {/* Message Feed */}
                <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
                    {messages.length === 0 ? (
                        <div className="text-center text-slate-500 mt-32 max-w-md mx-auto">
                            <Bot className="w-12 h-12 mx-auto mb-4 opacity-20" />
                            <h2 className="text-xl font-semibold mb-2 text-slate-800 dark:text-slate-200">How can I help you today?</h2>
                            <p className="text-sm">Ask a question about all your documents, or select a specific file from the top right.</p>
                        </div>
                    ) : (
                        messages.map((msg, idx) => (
                            <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                {msg.role === 'assistant' && (
                                    <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center shrink-0 mt-1 shadow-sm">
                                        <Bot className="w-5 h-5 text-white" />
                                    </div>
                                )}

                                <div className={`max-w-[85%] flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                    <div className={`rounded-2xl px-5 py-3.5 ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-sm' : msg.isError ? 'bg-red-50 dark:bg-red-500/10 text-red-700 rounded-bl-sm' : 'bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-bl-sm shadow-sm'}`}>

                                        <div className={`prose prose-sm dark:prose-invert max-w-none ${msg.role === 'user' ? 'text-white' : ''} prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-pre:p-4 prose-pre:rounded-lg`}>
                                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                                            {msg.isStreaming && <span className="inline-block w-1.5 h-4 ml-1 bg-indigo-500 animate-pulse align-middle"></span>}
                                        </div>
                                    </div>

                                    {msg.role === 'assistant' && !msg.isStreaming && !msg.isError && (
                                        <div className="flex items-center gap-1 mt-2">
                                            <button onClick={() => copyToClipboard(msg.content, idx)} className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 rounded" title="Copy">
                                                {copiedId === idx ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                                            </button>
                                            <button onClick={(e) => handleSubmit(e, true)} className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 rounded" title="Regenerate"><RotateCw size={14} /></button>
                                            <div className="w-px h-3 bg-slate-300 dark:bg-zinc-700 mx-1"></div>
                                            <button onClick={() => setFeedback({ ...feedback, [idx]: 'up' })} className={`p-1.5 rounded ${feedback[idx] === 'up' ? 'text-emerald-500' : 'text-slate-400 hover:text-emerald-500'}`}>👍</button>
                                            <button onClick={() => setFeedback({ ...feedback, [idx]: 'down' })} className={`p-1.5 rounded ${feedback[idx] === 'down' ? 'text-red-500' : 'text-slate-400 hover:text-red-500'}`}>👎</button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="p-4 bg-white dark:bg-zinc-900 border-t border-slate-200 dark:border-zinc-800">
                    <form onSubmit={handleSubmit} className="max-w-3xl mx-auto relative flex items-end bg-slate-50 dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-indigo-500 transition-all shadow-sm">
                        <textarea
                            ref={textareaRef} value={input} onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); } }}
                            placeholder={selectedDocId ? "Ask about this document..." : "Ask a question..."}
                            disabled={isLoading} rows={1}
                            className="w-full bg-transparent px-3 py-2 text-sm focus:outline-none resize-none overflow-y-auto max-h-32 dark:text-zinc-100 placeholder-slate-400"
                            style={{ minHeight: '44px' }}
                        />
                        {isLoading ? (
                            <button type="button" onClick={stopGeneration} className="p-2.5 mb-0.5 mr-0.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl transition-colors shrink-0 flex items-center gap-2 text-sm font-medium px-4">
                                <Square size={14} className="fill-current" /> Stop
                            </button>
                        ) : (
                            <button type="submit" disabled={!input.trim()} className="p-2.5 mb-0.5 mr-0.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-zinc-800 text-white rounded-xl transition-colors shrink-0">
                                <Send size={18} />
                            </button>
                        )}
                    </form>
                </div>
            </div>
        </div>
    )
}