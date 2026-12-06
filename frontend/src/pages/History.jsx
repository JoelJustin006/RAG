import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MessageSquare, Clock, Trash2, Search, Plus } from 'lucide-react'
import { getChats, deleteChat, deleteAllChats } from '../services/api'
import { CardSkeleton } from '../components/ui/Skeleton'
import EmptyState from '../components/ui/EmptyState'
import { useChat } from '../context/ChatContext'

export default function History() {
    const [chats, setChats] = useState([])
    const [isLoading, setIsLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const navigate = useNavigate()
    const { newChat } = useChat()

    const fetchHistory = async () => {
        try {
            const data = await getChats()
            setChats(data)
        } catch (error) {
            console.error("Failed to load chat history", error)
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        fetchHistory()
    }, [])

    const handleDeleteOne = async (e, id) => {
        e.preventDefault()
        e.stopPropagation()
        if (confirm("Delete this conversation?")) {
            await deleteChat(id)
            fetchHistory()
        }
    }

    const handleDeleteAll = async () => {
        if (confirm("Are you sure you want to delete ALL conversations? This cannot be undone.")) {
            await deleteAllChats()
            setChats([])
        }
    }

    const filteredChats = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        if (!q) return chats
        return chats.filter(c => c.title.toLowerCase().includes(q))
    }, [chats, searchQuery])

    return (
        <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Chat History</h1>
                    <p className="text-slate-500 dark:text-zinc-400 mt-1 text-sm">Review and continue your past conversations.</p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => { newChat(); navigate('/chat') }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-xl"
                    >
                        <Plus size={15} /> New Chat
                    </button>
                    {chats.length > 0 && (
                        <button
                            onClick={handleDeleteAll}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium rounded-xl transition-colors"
                        >
                            <Trash2 size={15} /> Delete All
                        </button>
                    )}
                </div>
            </div>

            {chats.length > 0 && (
                <div className="relative">
                    <Search size={16} className="absolute left-3.5 top-2.5 text-slate-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter conversations by title..."
                        className="w-full pl-10 pr-4 py-2 text-sm bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                </div>
            )}

            {isLoading ? (
                <div className="space-y-3">
                    <CardSkeleton lines={2} />
                    <CardSkeleton lines={2} />
                </div>
            ) : filteredChats.length === 0 ? (
                <EmptyState
                    icon={Clock}
                    title={searchQuery ? 'No matching conversations' : 'No past conversations'}
                    description={searchQuery ? 'Try a different search keyword.' : 'Start an AI chat to see your conversation history here.'}
                    action={!searchQuery && (
                        <button onClick={() => { newChat(); navigate('/chat') }} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-xl">
                            Start a Conversation
                        </button>
                    )}
                />
            ) : (
                <div className="grid gap-3">
                    {filteredChats.map(chat => (
                        <Link
                            key={chat.id}
                            to={`/chat?id=${chat.id}`}
                            className="group flex items-center justify-between p-4 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors shadow-sm"
                        >
                            <div className="flex items-center gap-4 min-w-0">
                                <div className="p-2.5 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400 shrink-0">
                                    <MessageSquare className="w-5 h-5" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-medium text-slate-900 dark:text-white truncate">{chat.title}</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {new Date(chat.created_at).toLocaleString()}
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={(e) => handleDeleteOne(e, chat.id)}
                                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 shrink-0 ml-2"
                                title="Delete conversation"
                            >
                                <Trash2 size={17} />
                            </button>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    )
}
