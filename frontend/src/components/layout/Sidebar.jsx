import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
    LayoutDashboard, MessageSquare, FileText, FolderOpen,
    Search, History, Sparkles, Settings, Menu, X, Circle
} from 'lucide-react'
import api from '../../services/api'

const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'AI Chat', path: '/chat', icon: MessageSquare },
    { label: 'Documents', path: '/documents', icon: FileText },
    { label: 'Collections', path: '/collections', icon: FolderOpen },
    { label: 'Search', path: '/search', icon: Search },
    { label: 'History', path: '/history', icon: History },
    { label: 'AI Tools', path: '/tools', icon: Sparkles },
    { label: 'Settings', path: '/settings', icon: Settings },
]

export default function Sidebar({ mobileOpen = false, onCloseMobile }) {
    const [isCollapsed, setIsCollapsed] = useState(false)
    const [ollamaStatus, setOllamaStatus] = useState('checking')
    const location = useLocation()

    useEffect(() => {
        const checkStatus = async () => {
            try {
                await api.get('/ollama/status')
                setOllamaStatus('ok')
            } catch {
                setOllamaStatus('error')
            }
        }
        checkStatus()
        const interval = setInterval(checkStatus, 15000)
        return () => clearInterval(interval)
    }, [])

    const content = (
        <aside className={`${isCollapsed ? 'w-20' : 'w-64'} bg-white dark:bg-zinc-950 border-r border-slate-200 dark:border-zinc-800 transition-all duration-300 flex flex-col h-full`}>
            <div className="p-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between h-16">
                {!isCollapsed && (
                    <Link to="/dashboard" onClick={onCloseMobile} className="font-bold text-base tracking-tight flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                            <Sparkles size={15} />
                        </div>
                        RAG Assistant
                    </Link>
                )}
                <button
                    onClick={() => (mobileOpen && onCloseMobile ? onCloseMobile() : setIsCollapsed(!isCollapsed))}
                    className="text-slate-500 hover:text-slate-900 dark:hover:text-white p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900"
                    aria-label="Toggle sidebar"
                >
                    {mobileOpen ? <X size={18} /> : isCollapsed ? <Menu size={18} /> : <X size={18} />}
                </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                    const isActive =
                        location.pathname === item.path ||
                        (item.path === '/chat' && location.pathname.startsWith('/chat')) ||
                        (item.path === '/documents' && location.pathname.startsWith('/documents'))
                    const Icon = item.icon
                    return (
                        <Link
                            key={item.path}
                            to={item.path}
                            onClick={onCloseMobile}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${isActive
                                ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400'
                                : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                            } ${isCollapsed ? 'justify-center' : ''}`}
                            title={isCollapsed ? item.label : undefined}
                        >
                            <Icon size={19} className="shrink-0" />
                            {!isCollapsed && <span>{item.label}</span>}
                        </Link>
                    )
                })}
            </nav>

            <div className="p-3 border-t border-slate-200 dark:border-zinc-800">
                <div className={`flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-900 ${isCollapsed ? 'justify-center' : ''}`}>
                    <Circle
                        size={9}
                        className={`shrink-0 ${ollamaStatus === 'ok'
                            ? 'fill-emerald-500 text-emerald-500'
                            : ollamaStatus === 'error'
                                ? 'fill-red-500 text-red-500'
                                : 'fill-amber-500 text-amber-500 animate-pulse'
                        }`}
                    />
                    {!isCollapsed && (
                        <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                            Ollama: {ollamaStatus === 'ok' ? 'Connected' : ollamaStatus === 'error' ? 'Offline' : 'Checking...'}
                        </span>
                    )}
                </div>
            </div>
        </aside>
    )

    return (
        <>
            {/* Desktop Sidebar */}
            <div className="hidden md:block h-screen sticky top-0 shrink-0">{content}</div>

            {/* Mobile Drawer */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 md:hidden flex">
                    <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
                    <div className="relative z-10 h-full">{content}</div>
                </div>
            )}
        </>
    )
}
